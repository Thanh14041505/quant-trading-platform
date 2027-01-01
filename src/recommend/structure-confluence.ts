import {gapRisk,type Gap} from '../alpha/gap-risk';
import {boardFor,limitsFor,priceTicket} from '../entry-pricing';
import {prepareFrame} from '../research';
import {technicalContext,type TechnicalContext} from '../structure/technical-context';
import {fullBuyGates, makeLongTicket, netRewardRisk, type BuyGate, type Playbook} from '../execution';
import type {Analysis, Settings, Ticket} from '../model';
import {rangeAt} from '../money-flow/range';
import {closedChartFrame} from '../quant/chart-structure';
import {chartZones, type ChartZone} from '../quant/chart-zones';
import {sessionIndex, vnDateFromUnix} from '../quant/dates';
import {activeDivergences, DIVERGENCE_VERSION, type DivergenceKind, type Oscillator} from '../quant/divergence-policy';
import {confirmedPivots} from '../quant/pivots';
import {smcSwingFraction} from '../quant/smc-config';
import type {Candle, Regime} from '../quant/types';
import {boxState, darvasAt} from '../structure/boxes.mjs';
import {channel, formations} from '../structure/engine.mjs';
import {confirmedHighTargets, recentRejection, targetLevel, type TargetLevel} from '../trade-structure';

const STRUCTURE_BARS = 510;
const ZONE_AGE = 20;
const ZONE_REACTION_AGE = 3;
const SUPPORT_VOLUME = 0.8;
const BREAKOUT_CLOSE = 0.6;
export const RETEST_BARS = 5;
const RETEST_VOLUME_LIMIT = 0.90;
const LIMIT = 3;

type FormationStatus = 'FORMING' | 'BREAKOUT_UNCONFIRMED' | 'CONFIRMED';
type ConfluenceStatus = 'READY' | 'WAIT_PRICE' | 'WAIT_CONFIRMATION' | 'WATCH' | 'BLOCKED' | 'EXTENDED';
export interface ConfluenceRetest {
  state: 'WAIT_RETEST'|'RETEST_CONFIRMED'|'RETEST_PASSED';
  breakoutAt: string;
  firstRetestAt: string|null;
  ageBars: number;
  buffer: number;
  rvol: number|null;
  quiet: boolean;
  touched: boolean;
}
export interface ConfluenceFormation {
  id: string;
  kind: 'PATTERN' | 'BOX' | 'CHANNEL';
  name: string;
  status: FormationStatus;
  knownAt: string;
  triggerAt: string | null;
  trigger: number;
  stop: number;
  target: number | null;
  projection: boolean;
  rvol: number | null;
  volumeThreshold: number;
  retest?: ConfluenceRetest;
}
type Anchors={kind?:string;i:number}[];
interface Candidate extends ConfluenceFormation {anchors?:Anchors;startTime:number; closeOk:boolean; retestAtr?:number}
interface PatternResult {
  id:string; name:string; sign:'tăng'|'giảm'; points:number[]; anchors?:Anchors; phase:FormationStatus;
  knownIndex:number; breakoutIndex:number|null; level:number; stop:number; target:number|null;
  rvol:number|null; volumeThreshold:number;
}
export interface ConfluenceDivergence {
  indicator: Oscillator;
  kind: DivergenceKind;
  status: 'FORMING' | 'EARLY' | 'CONFIRMED';
  knownAt: string;
  invalidation: number;
}
export interface ConfluenceZone {kind:'OB'|'FVG'; knownAt:string; reactionAt:string|null; low:number; high:number; role:'TRIGGER'|'STRUCTURE_SUPPORT'}
export interface StructureConfluenceRow {
  technical?:TechnicalContext;
  id:string;
  symbol:string;
  frame:'D';
  asOf:string;
  formation:ConfluenceFormation;
  evidence:{divergence:ConfluenceDivergence|null; zone:ConfluenceZone|null};
  status:ConfluenceStatus;
  trigger:string;
  triggerOk:boolean;
  entry:[number,number]|null;
  stop:number|null;
  target:number|null;
  cap:number|null;
  netRR:number|null;
  ticket:Ticket|null;
  gates:BuyGate[];
  reason:string;
}
export interface StructureConfluenceOptions {clock?:number; marketSession?:string|null; marketRegime?:Regime;ignoreMarketFreeze?:boolean;ignoreMarketGates?:boolean}

const positive = (n: number | null | undefined): n is number => n != null && Number.isFinite(n) && n > 0;
const vnNumber = (n:number) => n.toLocaleString('vi-VN',{maximumFractionDigits:0});
const statusOrder:Record<ConfluenceStatus,number> = {READY:0,WAIT_PRICE:1,WAIT_CONFIRMATION:2,WATCH:3,BLOCKED:4,EXTENDED:5};
const formationOrder:Record<FormationStatus,number> = {CONFIRMED:0,BREAKOUT_UNCONFIRMED:1,FORMING:2};

function volumeRatio(bars:Candle[]):number|null {
  const prior=bars.slice(-11,-1);
  if(prior.length!==10||!prior.every(b=>positive(b.volume))||!positive(bars.at(-1)?.volume))return null;
  return bars.at(-1)!.volume/(prior.reduce((total,b)=>total+b.volume,0)/prior.length);
}

function support(
  bars:Candle[], kind:'BOX'|'CHANNEL', name:string, start:number, known:number, low:number, high:number, atr:number,rvol:number|null,
):Candidate|null {
  const last=bars.at(-1)!,prev=bars.at(-2);
  if(!prev||!bars[start]||!bars[known]||known>=bars.length-1||!positive(low)||!(high>low))return null;
  const buffer=Math.max(low*.003,atr*.25);
  if(last.close<low-buffer||last.close>=high)return null;
  const closeOk=last.low<=low+buffer&&last.close>=low&&last.close>prev.close&&last.close>=last.open;
  const status=closeOk?rvol!=null&&rvol>=SUPPORT_VOLUME?'CONFIRMED':'BREAKOUT_UNCONFIRMED':'FORMING';
  return {
    id:`${kind}:${name}:${bars[start].time}:${bars[known].time}`,
    kind,name,status,knownAt:vnDateFromUnix(bars[known].time),triggerAt:closeOk?vnDateFromUnix(last.time):null,
    startTime:bars[start].time,trigger:low,stop:low-buffer,target:high,
    projection:kind==='CHANNEL',rvol,volumeThreshold:SUPPORT_VOLUME,closeOk,
  };
}

function rangePosition(bar:Candle) {
  return bar.high>bar.low?(bar.close-bar.low)/(bar.high-bar.low):0;
}

function atrAt(bars:Candle[],end:number) {
  const recent=bars.slice(end-14,end+1);
  if(recent.length!==15||!recent.every(hasBody)||!recent.every((b,i)=>i===0||b.time>recent[i-1].time))return null;
  const atr=recent.slice(1).reduce((sum,b,i)=>sum+Math.max(b.high-b.low,Math.abs(b.high-recent[i].close),Math.abs(b.low-recent[i].close)),0)/14;
  return positive(atr)?atr:null;
}

function toPattern(bars:Candle[], pattern:PatternResult, ratio:number|null):Candidate|null {
  const {id,name,knownIndex,breakoutIndex,level,stop,target,rvol,volumeThreshold,phase}=pattern;
  const last=bars.at(-1)!,known=bars[knownIndex],first=bars[pattern.points[0]];
  if(pattern.sign!=='tăng'||!known||!first||!positive(level)||!positive(stop)||stop>=level||last.close<=stop||!phase)return null;
  return {id,kind:'PATTERN',name,anchors:pattern.anchors,status:phase,knownAt:vnDateFromUnix(known.time),
    triggerAt:breakoutIndex!=null&&bars[breakoutIndex]?vnDateFromUnix(bars[breakoutIndex].time):null,
    startTime:first.time,trigger:level,stop,target:positive(target)&&target>level?target:null,
    projection:true,rvol:ratio!=null?rvol??ratio:null,volumeThreshold,closeOk:rangePosition(last)>=BREAKOUT_CLOSE};
}

function firstRetest(bars:Candle[],candidate:Candidate,breakoutIndex:number,atr:number):Candidate|null {
  const end=bars.length-1,breakout=bars[breakoutIndex],trigger=candidate.trigger,breakoutAt=vnDateFromUnix(breakout.time);
  const buffer=Math.max(trigger*.003,atr*.25),floor=trigger-buffer;
  let firstIndex:number|null=null,touched=false,quiet=false,rvol:number|null=null;
  for(let i=breakoutIndex+1;i<=end;i++){
    const bar=bars[i];
    if(!hasBody(bar)||bar.close<floor||bar.close<=candidate.stop)return null;
    const touches=bar.low>=floor&&bar.low<=trigger+buffer;
    const reaction=touches&&bar.close>=trigger&&bar.close>bar.open&&rangePosition(bar)>=BREAKOUT_CLOSE;
    const ratio=volumeRatio(bars.slice(Math.max(0,i-10),i+1));
    const quietVolume=ratio!==null&&ratio<=RETEST_VOLUME_LIMIT&&bar.volume<breakout.volume;
    if(reaction&&quietVolume&&firstIndex===null)firstIndex=i;
    if(i===end){touched=touches;quiet=quietVolume;rvol=ratio;}
  }
  const firstRetestAt=firstIndex===null?null:vnDateFromUnix(bars[firstIndex].time);
  return {...candidate,triggerAt:firstIndex===end?firstRetestAt:null,retestAtr:atr,
    retest:{state:firstIndex===end?'RETEST_CONFIRMED':firstIndex===null?'WAIT_RETEST':'RETEST_PASSED',
      breakoutAt,firstRetestAt,ageBars:end-breakoutIndex,buffer,rvol,quiet,touched}};
}

function structureCandidates(bars:Candle[],atr:number):Candidate[] {
  const end=bars.length-1,out:Candidate[]=[];
  const ratio=volumeRatio(bars),pivots=confirmedPivots(bars.slice(0,-1));
  const patternRows=new Map<string,Candidate>();
  for(const pattern of formations(bars,pivots) as PatternResult[]){
    const row=toPattern(bars,pattern,ratio);
    if(row)patternRows.set(row.id,row);
  }

  const seen=new Set([...patternRows.values()].filter(row=>row.status==='CONFIRMED').map(row=>row.id));
  for(let age=1;age<=RETEST_BARS;age++){
    const cutoff=end-age,breakout=bars[cutoff],priorRatio=volumeRatio(bars.slice(cutoff-10,cutoff+1));
    if(rangePosition(breakout)<BREAKOUT_CLOSE||priorRatio===null||priorRatio<1)continue;
    const atrOnBreakout=atrAt(bars,cutoff);
    if(atrOnBreakout===null)continue;
    // Every older call uses its own closed prefix. A pivot only enters after its right-hand bars have closed.
    const prefix=bars.slice(0,cutoff+1),knownPivots=pivots.filter(pivot=>pivot.confirmedI<cutoff);
    for(const pattern of formations(prefix,knownPivots) as PatternResult[]){
      if(seen.has(pattern.id)||pattern.phase!=='CONFIRMED'||pattern.breakoutIndex!==cutoff)continue;
      const breakoutRow=toPattern(prefix,pattern,priorRatio);
      if(!breakoutRow||breakoutRow.rvol==null||breakoutRow.rvol<breakoutRow.volumeThreshold)continue;
      seen.add(pattern.id);
      const row=firstRetest(bars,breakoutRow,cutoff,atrOnBreakout);
      if(row)patternRows.set(row.id,row);
      else patternRows.delete(pattern.id);
    }
  }
  out.push(...patternRows.values());

  const darvas=boxState(bars,darvasAt(bars,60));
  const wyckoff=rangeAt(bars,bars.length-1,'SHORT');
  for(const [name,box] of [['Hộp Darvas',darvas],['Biên Wyckoff',wyckoff]] as const){
    if(!box)continue;
    const row=support(bars,'BOX',name,box.startIndex,box.knownAt,box.low,box.high,atr,ratio);
    if(row)out.push(row);
  }
  const rising=channel(bars) as {start:number;knownIndex:number;low:number;high:number;slope:number;state:string}|null;
  if(rising&&rising.slope>0&&rising.state==='Kênh tăng'){
    const row=support(bars,'CHANNEL','Kênh tăng',rising.start,rising.knownIndex,rising.low,rising.high,atr,ratio);
    if(row)out.push(row);
  }
  return out;
}

function sameSetupTime(time:number, candidate:Candidate,lastTime:number) {
  return time>=candidate.startTime && time<=lastTime;
}

function hasBody(bar:Candle|undefined) {
  return !!bar&&[bar.open,bar.high,bar.low,bar.close].every(positive)
    &&bar.low<=Math.min(bar.open,bar.close)&&bar.high>=Math.max(bar.open,bar.close);
}

function recentDivergences(a:Analysis,bars:Candle[]) {
  const i=bars.length-1,frame=a.research.frames.D;
  const confirmed=activeDivergences(bars,frame.divergences.filter(d=>d.frame==='D'&&d.qualityVersion===DIVERGENCE_VERSION
    &&bars[d.a]?.time===d.aTime&&bars[d.b]?.time===d.bTime&&bars[d.confirmedAt]?.time===d.confirmationTime),i);
  const early=(frame.earlyDivergences??[]).filter(d=>d.frame==='D'&&(d.status==='EARLY'||d.status==='FORMING')
    &&d.qualityVersion===DIVERGENCE_VERSION&&d.expectedConfirmAt>i&&d.statusAt<=i
    &&bars[d.b]?.time===d.bTime&&bars[d.a]?.time===d.aTime&&bars[d.statusAt]?.time===d.statusTime
    &&bars.slice(d.b+1).every(b=>d.kind.startsWith('bull')?b.low>d.bPrice:b.high<d.bPrice));
  return {confirmed,early};
}

function divergenceEvidence(
  candidate:Candidate, bars:Candle[], atr:number, reads:ReturnType<typeof recentDivergences>,
):ConfluenceDivergence|null {
  const lastTime=bars.at(-1)!.time;
  const supports=(kind:DivergenceKind,time:number,value:number) => kind.startsWith('bull')
    &&sameSetupTime(time,candidate,lastTime)&&value>=candidate.stop-atr*.25&&value<=candidate.trigger+atr*.5;
  const strict=reads.confirmed.filter(d=>supports(d.kind,d.confirmationTime,d.bPrice)).at(-1);
  if(strict)return {indicator:strict.indicator,kind:strict.kind,status:'CONFIRMED',
    knownAt:vnDateFromUnix(strict.confirmationTime),invalidation:strict.bPrice};
  const early=reads.early.filter(d=>supports(d.kind,d.statusTime,d.bPrice))
    .sort((a,b)=>Number(b.status==='EARLY')-Number(a.status==='EARLY')||b.statusAt-a.statusAt)[0];
  return early&&(early.status==='EARLY'||early.status==='FORMING')
    ?{indicator:early.indicator,kind:early.kind,status:early.status,
      knownAt:vnDateFromUnix(early.statusTime),invalidation:early.bPrice}:null;
}

function zoneEvidence(candidate:Candidate, bars:Candle[], zones:ChartZone[], atr:number):ConfluenceZone|null {
  const last=bars.at(-1)!, matches:ConfluenceZone[]=[];
  const tolerance=Math.max(candidate.trigger*.003,atr*.25);
  for(const zone of zones){
    if(zone.side!=='tăng'||!sameSetupTime(zone.known,candidate,last.time)||last.close<zone.low)continue;
    const atTrigger=zone.low<=candidate.trigger+tolerance&&zone.high>=candidate.trigger-tolerance;
    const inStructure=candidate.kind==='PATTERN'&&zone.low>=candidate.stop-tolerance&&zone.high<=candidate.trigger
      &&last.low<=zone.high&&last.close<=zone.high+tolerance;
    if(!atTrigger&&!inStructure)continue;
    const known=sessionIndex(bars,vnDateFromUnix(zone.known));
    if(known<0||bars.length-1-known>ZONE_AGE)continue;
    const midpoint=(zone.low+zone.high)/2;
    const reaction=bars.slice(Math.max(known+1,bars.length-1-ZONE_REACTION_AGE)).filter(bar=>
      bar.low<=zone.high&&bar.low>zone.low&&bar.close>=midpoint&&bar.close>=bar.open).at(-1);
    matches.push({kind:zone.kind,knownAt:vnDateFromUnix(zone.known),reactionAt:reaction?vnDateFromUnix(reaction.time):null,
      low:zone.low,high:zone.high,role:atTrigger?'TRIGGER':'STRUCTURE_SUPPORT'});
  }
  return matches.sort((a,b)=>Number(b.role==='TRIGGER')-Number(a.role==='TRIGGER')
    ||Number(!!b.reactionAt)-Number(!!a.reactionAt)||b.knownAt.localeCompare(a.knownAt))[0]??null;
}

function sharedGates(a:Analysis, last:Candle, asOf:string, options:StructureConfluenceOptions, mismatch:boolean):BuyGate[] {
  const gates=(a.scanGates??[]).filter(gate=>['data','liquidity','priceFloor','veto'].includes(gate.id));
  if(mismatch||a.priceBasis?.provisional||a.priceBasis?.needsRefresh||a.priceBasis?.benchmarkNeedsRefresh
    ||!a.hasBenchmark||a.row.status!=='OK'||options.marketSession===null
    ||(options.marketSession??a.priceBasis?.benchmarkSession)!==asOf){
    gates.push({id:'data',detail:'Cần dữ liệu giá D1 và VNINDEX đã chốt, cùng phiên và đủ chuẩn quét.'});
  }
  if(!positive(last.volume))gates.push({id:'volume',detail:'Nến D1 chưa có khối lượng giao dịch hợp lệ.'});
  if(a.decision==='BLOCKED')gates.push({id:'veto',detail:a.reason||'Engine gốc đang chặn mua mới.'});
  const regime=options.marketRegime??a.marketContext?.market;
  if(!regime||regime==='UNKNOWN')gates.push({id:'data',detail:'Thiếu regime VNINDEX cùng phiên.'});
  else if(!options.ignoreMarketGates&&(regime==='BEAR'||regime==='STRONG_BEAR'&&!options.ignoreMarketFreeze))gates.push({id:'policy',ruleId:regime==='STRONG_BEAR'?'MARKET_FREEZE':'WEAK_MARKET_PROBE_ONLY',detail:regime==='STRONG_BEAR'
    ?'VNINDEX giảm mạnh: tạm dừng mở mua mới.':'VNINDEX yếu: hợp lưu chỉ để theo dõi.'});
  const loc=last.high>last.low?(last.close-last.low)/(last.high-last.low):0;
  if(a.vsa!=='DISTRIBUTION'&&(a.rvol??0)>=1.5&&loc<=.3&&last.close<last.open){
    gates.push({id:'veto',detail:'Cung áp đảo, chờ phản ứng mới.'});
  }
  return gates;
}

function observedTargets(bars:Candle[],atr:number,a:Analysis,freshQuote:boolean):TargetLevel[] {
  const levels=confirmedHighTargets(bars,atr);
  if(freshQuote){
    levels.push(...(a.technical?.levels??[]).filter(l=>positive(l.value))
      .map(l=>targetLevel(l)));
  }
  for(const level of levels){
    if(recentRejection(bars,level.value,atr)){
      level.barrier=true;
      level.major=true;
    }
  }
  return levels;
}

function planFor(candidate:Candidate, catalog:TargetLevel[], last:Candle, atr:number, s:Settings,symbol:string,gapSample?:Gap) {
  const {name,trigger,projection,target}=candidate,setupAtr=candidate.retestAtr??atr;
  const buffer=Math.max(trigger*.003,setupAtr*.25),low=trigger,high=trigger+Math.max(buffer,setupAtr*.4);
  const stop=candidate.kind==='PATTERN'?candidate.stop-buffer:candidate.stop;
  const levels=catalog.filter(l=>l.value>trigger+1e-8);
  if(target&&!projection)levels.push({value:target,label:`Biên trên ${name}`,kind:'RANGE',frame:'D',major:true});
  const raw=makeLongTicket({low,high,sl:stop,entrySource:`${name} D1 · mốc xác nhận cấu trúc`,targets:[],
    targetSource:'Cản xác nhận phía trên cấu trúc D1',
    ...(projection&&target?{projectedTarget:target,projectedTargetSource:`${name} · mục tiêu dự phóng`}:{}),
    structure:{levels,entryAnchor:trigger,atr,minProfitPct:s.minProfitPct,stopSource:`Dưới mốc vô hiệu ${name}, có đệm giá.`}},
  last.close,s);
  const ticket=raw&&s.planMode!=='CLASSIC'
    ?priceTicket({...raw,gapSample},last.close,s,limitsFor(candidate.kind==='PATTERN'?'BREAKOUT':'PULLBACK',s,boardFor(s,symbol,vnDateFromUnix(last.time)))):raw;
  return {ticket,stop:ticket?.sl??stop,hasObservedTarget:!!ticket?.tp1Zone};
}

function checksFor(candidate:Candidate, divergence:ConfluenceDivergence|null, zone:ConfluenceZone|null) {
  const breakout=candidate.kind==='PATTERN',retest=candidate.retest;
  const quietLimit=RETEST_VOLUME_LIMIT.toLocaleString('vi-VN',{minimumFractionDigits:2});
  const trigger=retest?`Kiểm thử lại mốc ${vnNumber(candidate.trigger)} đ trong biên ±${vnNumber(retest.buffer)} đ, đóng giữ mốc và RVOL10 ≤${quietLimit}×.`:breakout
    ?`Đóng vượt ${vnNumber(candidate.trigger)} đ, RVOL ≥${candidate.volumeThreshold}× và đóng ở ≥60% biên nến.`
    :`Kiểm thử và đóng giữ ${vnNumber(candidate.trigger)} đ, cao hơn phiên trước, RVOL ≥${candidate.volumeThreshold}×.`;
  const supportConfirmed=divergence?.status==='CONFIRMED'||zone?.role==='TRIGGER'&&!!zone.reactionAt;
  const triggerChecks:NonNullable<Playbook['triggerChecks']>=[
    {id:'price',ok:retest?retest.touched:!!candidate.triggerAt,detail:trigger},
    {id:'volume',ok:retest?retest.quiet:candidate.rvol!==null&&candidate.rvol>=candidate.volumeThreshold,
      detail:retest?retest.rvol===null?'Cần 10 phiên trước có khối lượng dương để xét lượt kiểm thử.'
        :`RVOL10 phiên này ${retest.rvol.toFixed(2)}× cần ≤${quietLimit}× và khối lượng thấp hơn phiên phá mốc.`
        :candidate.rvol===null?'Cần 10 phiên trước có khối lượng dương để kiểm tra RVOL.'
          :`RVOL ${candidate.rvol.toFixed(2)}× cần ≥${candidate.volumeThreshold}×.`},
    {id:'confirmation',ok:retest?retest.state==='RETEST_CONFIRMED':candidate.closeOk,detail:retest
      ?retest.state==='RETEST_PASSED'?'Lượt kiểm thử đạt điều kiện đầu tiên đã qua. Chờ cấu trúc mới.':'Chờ nến kiểm thử tăng, đóng giữ mốc ở ít nhất 60% biên nến.'
      :breakout
      ?'Chờ nến đóng ở ít nhất 60% biên nến.':'Chờ nến kiểm thử đóng giữ biên và cải thiện so với phiên trước.'},
    {id:'confirmation',ok:supportConfirmed,detail:divergence
      ?'Phân kỳ đang theo dõi. Chờ xác nhận đủ pivot hoặc phản ứng giữ vùng FVG/OB tăng.'
      :zone?.role==='STRUCTURE_SUPPORT'?'Vùng đỡ nằm bên trong mẫu. Chờ giá xác nhận qua biên mẫu và phân kỳ xác nhận hoặc vùng hỗ trợ ở điểm vào.'
      :'Chờ nến đã đóng phản ứng giữ vùng FVG/OB tăng sau ngày vùng hình thành.'},
  ];
  return {trigger,triggerChecks,triggerOk:triggerChecks.every(check=>check.ok)};
}

function classify(
  ticket:Ticket|null, last:Candle, gates:BuyGate[], blockers:BuyGate[], triggerOk:boolean, hasObservedTarget:boolean,
):ConfluenceStatus {
  if(blockers.length)return 'BLOCKED';
  if(!ticket)return 'WATCH';
  if(ticket.state==='TARGET_PASSED'||last.close>ticket.high*1.025)return 'EXTENDED';
  if(ticket.state==='INVALIDATED'||ticket.maxBuyPrice<ticket.low||!hasObservedTarget
    ||gates.some(g=>['budget','plan','veto'].includes(g.id)))return 'WATCH';
  if(!triggerOk||gates.some(g=>['confirmation','volume'].includes(g.id)))return 'WAIT_CONFIRMATION';
  if(last.close<(ticket.pricing?.floor??ticket.low)||last.close>Math.min(ticket.high,ticket.maxBuyPrice))return 'WAIT_PRICE';
  return gates.length?'WATCH':'READY';
}

export function structureConfluence(a:Analysis,s:Settings,options:StructureConfluenceOptions={}):StructureConfluenceRow[] {
  const clock=Math.min(a.feed.fetchedAt,options.clock??a.feed.fetchedAt);
  if(!Number.isFinite(clock)||a.feed.frequency&&!/^(?:D1?|1D)$/i.test(a.feed.frequency))return [];
  const {bars:daily,pending}=closedChartFrame(a.feed.candles,'D',clock);
  const bars=daily.slice(-STRUCTURE_BARS),last=bars.at(-1);
  if(bars.length<22||!last||!hasBody(last))return [];
  const asOf=vnDateFromUnix(last.time),atr=atrAt(bars,bars.length-1);
  if(atr===null)return [];
  const divergences=recentDivergences(a,daily);
  const zones=chartZones(daily,'D',clock,smcSwingFraction(s));
  if(!divergences.confirmed.some(read=>read.kind.startsWith('bull'))&&!divergences.early.some(read=>read.kind.startsWith('bull'))
    &&!zones.some(zone=>zone.side==='tăng'))return [];
  const candidates=structureCandidates(bars,atr);
  if(!candidates.length)return [];
  const freshQuote=!pending&&a.feed.sessionDate===asOf&&a.row.price===last.close;
  const blockers=sharedGates(a,last,asOf,options,!freshQuote);
  if(divergences.confirmed.some(read=>read.kind.startsWith('bear'))&&((a.cmf??0)<0||a.technical?.bands?.D?.maLoss)){
    blockers.push({id:'veto',detail:'Phân kỳ âm xác nhận xung đột với mua mới khi CMF âm hoặc mất MA9.'});
  }
  const gap=s.alphaGap?gapRisk(daily,boardFor(s,a.row.symbol,asOf),clock):null;
  const rows:StructureConfluenceRow[]=[];
  let catalog:TargetLevel[]|undefined;
  let indicators:ReturnType<typeof prepareFrame>|undefined;
  for(const candidate of candidates){
    const divergence=divergenceEvidence(candidate,daily,atr,divergences);
    const zone=zoneEvidence(candidate,daily,zones,atr);
    if(!divergence&&!zone)continue;
    const {trigger,triggerChecks,triggerOk}=checksFor(candidate,divergence,zone);
    catalog??=observedTargets(bars,atr,a,freshQuote);
    const {ticket,stop,hasObservedTarget}=planFor(candidate,catalog,last,atr,s,a.row.symbol,gap??undefined);
    const playbook:Playbook={id:'RULE_TRIGGER:STRUCTURE_CONFLUENCE',ruleId:'STRUCTURE_CONFLUENCE',
      setup:candidate.kind==='PATTERN'?'UPTREND_BREAKOUT_CONTINUATION':'PULLBACK_UPTREND',
      name:candidate.name,sources:['Cấu trúc và OHLCV D1'],thesis:candidate.name,trigger,triggerOk,triggerChecks,
      candidate:true,countertrend:false,evidence:[],score:0,ticket,blockers:[],decision:'WAIT_SETUP',reason:''};
    const policy=fullBuyGates(playbook,last.close,s);
    const gates=[...blockers,...policy.gates];
    if(ticket&&!ticket.pricing&&!hasObservedTarget)gates.push({id:'plan',detail:'Mục tiêu dự phóng. Chờ kháng cự đã quan sát trước khi cấp ticket.'});
    if(ticket&&!ticket.pricing&&ticket.maxBuyPrice<ticket.low)gates.push({id:'rr',detail:'Giá mua tối đa sau phí thấp hơn đáy vùng vào.'});
    if(ticket&&!ticket.pricing&&ticket.maxBuyPrice>=ticket.low&&last.close>ticket.maxBuyPrice&&last.close<=ticket.high){
      gates.push({id:'price',detail:`Chờ giá ≤${vnNumber(ticket.maxBuyPrice)} đ trong vùng vào và xác nhận lại.`});
    }
    const status=classify(ticket,last,gates,blockers,triggerOk,hasObservedTarget);
    const id=`CONFLUENCE-1:${a.row.symbol}:${candidate.id}`;
    const executable=status==='READY'&&ticket?{...ticket,planId:id,planSession:asOf,validForBars:1,ageBars:0}:null;
    const {startTime:_start,closeOk:_close,retestAtr:_retestAtr,anchors,...formation}=candidate;
    indicators??=prepareFrame(bars,'D',s);
    const technical=technicalContext(indicators,bars.length-1,{sign:'tăng',anchors});
    const maxBuy=ticket?.pricing?ticket.pricing.zone?.high??null:ticket?Math.min(ticket.high,ticket.maxBuyPrice):null;
    rows.push({id,technical,symbol:a.row.symbol,frame:'D',asOf,formation,evidence:{divergence,zone},status,trigger,triggerOk,
      entry:ticket&&maxBuy!==null&&maxBuy>=ticket.low?[ticket.pricing?.zone?.low??ticket.low,maxBuy]:null,
      stop:ticket?.sl??stop,target:ticket?.tp1??candidate.target,cap:maxBuy,netRR:ticket?.pricing?ticket.pricing.atCap?.netRR??null:ticket
        ?netRewardRisk(last.close>=ticket.low&&last.close<=ticket.high?last.close:ticket.low,ticket.sl,ticket.tp1,s):null,
      ticket:executable,gates,reason:status==='READY'
        ?'Cấu trúc và tín hiệu cùng nhịp đã xác nhận. Giá đóng còn trong vùng, đạt R:R sau phí và đủ một lô.'
        :status==='EXTENDED'?'Giá đã chạy xa hoặc chạm mục tiêu. Chờ cấu trúc mới, tránh mua đuổi.'
        :candidate.retest?.state==='RETEST_PASSED'&&status!=='BLOCKED'?'Lượt kiểm thử đạt điều kiện đầu tiên đã qua. Chờ cấu trúc mới.'
        :gates[0]?.detail??trigger});
  }
  return rows.sort((a,b)=>statusOrder[a.status]-statusOrder[b.status]
    ||formationOrder[a.formation.status]-formationOrder[b.formation.status]
    ||b.formation.knownAt.localeCompare(a.formation.knownAt)||a.formation.name.localeCompare(b.formation.name,'vi')).slice(0,LIMIT);
}
