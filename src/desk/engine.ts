import {settingsKey} from './settings-key';
export {settingsKey} from './settings-key';
import {freezeSetup, type FrozenSetup} from './next-session';
import {leadFamilies} from '../strategy-profile';
import {smcSwingPercent} from '../quant/smc-config';
import type {Analysis,Feed,Settings} from '../model';
import type {Candle} from '../quant/types';
import type {Trade} from '../backtest';
import {SMART_PRESETS} from '../smart-filters';
import {closedDaily} from '../money-flow/pack';
import {computeFeatures,snapshotAt} from '../quant/indicators';
import {vnDateFromUnix as day} from '../quant/dates';
import {detectRegime,classifyRegime} from '../quant/regime';
export const DESK_VERSION='DESK-11';
export const deskRegime=(c:Candle[])=>c.length<200?'UNKNOWN':detectRegime(c).regime;
export function regimeTimeline(c:Candle[]){const f=computeFeatures(c);return new Map(c.map((b,i)=>[day(b.time),i<199?'UNKNOWN':classifyRegime(snapshotAt(f,i)).regime]));}
export interface Observation {frozen?:FrozenSetup;primaryTrigger?:boolean;selectionSources?:('FOCUS'|'BUY_NOW'|'PROBE')[];focusRank?:number|null;scoreSession?:string|null;scoreAvailable?:boolean;scoreVersion?:string;symbol:string;session:string;source:string;fetchedAt:number;price:number;score:number;action:string;reason:string;setup:string;state:string;rank:number;matches:string[];triggers:string[];signalSession:string|null;entryLow:number|null;entryHigh:number|null;stop:number|null;target:number|null;maxBuy:number|null;eligible?:boolean;ticketState?:string;decision?:string;issue?:string;flowTags?:string[];primaryRule?:string|null;missing?:boolean;baseDays?:number}
export interface LedgerRun {id:string;version:string;observedAt:number;observedDate:string;mode:'live'|'demo';phase:'EARLY'|'CLOSED';settingsKey:string;settings:Settings;scope:string[];partial:boolean;regime:string;rows:Observation[]}
export const vnToday=(now=Date.now())=>new Date(now+7*3600000).toISOString().slice(0,10);

export function captureRun(analyses:Analysis[],feeds:Record<string,Feed>,s:Settings,scope:string[],mode:'live'|'demo',now=Date.now(),focusSymbols:string[]=[]):LedgerRun|null {
 if(!analyses.length)return null;
 const bmFeed=feeds.VNINDEX;
 const phase=analyses.some(a=>closedDaily(a.feed.candles,a.feed.fetchedAt).length<a.feed.candles.length)||bmFeed&&closedDaily(bmFeed.candles,bmFeed.fetchedAt).length<bmFeed.candles.length?'EARLY':'CLOSED';
 const rows=[...analyses].sort((a,b)=>b.score-a.score||a.row.symbol.localeCompare(b.row.symbol)).map((a,i):Observation=>{
  const reads=a.smartSnapshot?.reads.D;
  const observedDate=vnToday(now);
  const age=(Date.parse(observedDate)-Date.parse(a.feed.sessionDate))/86400000;
  const weekday=new Date(observedDate+'T12:00:00Z').getUTCDay();
  const fridaySnapshot=(weekday===6 && age===1)||(weekday===0 && age===2);
  const sameSession=phase==='CLOSED' && (age===0||fridaySnapshot) && a.feed.fetchedAt<=now &&
    bmFeed?.sessionDate===a.feed.sessionDate && /DEMO/i.test(a.feed.source)===(mode==='demo');
  const frozen=sameSession?freezeSetup(a,observedDate):undefined;
  return {...(frozen?{frozen,primaryTrigger:a.playbooks.find(p=>p.id===a.primaryId)?.triggerOk}:{}),symbol:a.row.symbol,session:a.feed.sessionDate,source:a.feed.source,fetchedAt:a.feed.fetchedAt,price:a.row.price,score:a.score,scoreSession:a.strength?.asOf??(phase==='CLOSED'?a.feed.sessionDate:null),selectionSources:[...(focusSymbols.includes(a.row.symbol)?['FOCUS' as const]:[]),...(a.decision==='BUY_NOW'?['BUY_NOW' as const]:a.decision==='PROBE'?['PROBE' as const]:[])],focusRank:focusSymbols.includes(a.row.symbol)?focusSymbols.indexOf(a.row.symbol)+1:null,scoreAvailable:a.strength?.score!==null,scoreVersion:a.strength?.version,action:a.action,reason:a.reason,setup:a.setup,state:a.accumulation.state,baseDays:a.accumulation.days,rank:i+1,matches:SMART_PRESETS.filter(p=>reads?.[p.id]?.buy).map(p=>p.id),triggers:SMART_PRESETS.filter(p=>reads?.[p.id]?.trigger).map(p=>p.id),signalSession:reads?.MA_FAST?.knownAt??null,entryLow:a.ticket?.low??null,entryHigh:a.ticket?.high??null,stop:a.ticket?.sl??null,target:a.ticket?.tp1??null,maxBuy:a.ticket?.maxBuyPrice??null,eligible:(a.row.status==null||a.row.status==='OK')&&a.strength?.score!==null,ticketState:a.ticket?.state??'NO_PLAN',decision:a.decision,issue:a.row.sessionLagDays>3||!a.hasBenchmark&&a.hasBenchmark!=null||a.row.status==='ERROR'||/INSUFFICIENT_HISTORY/.test(a.row.filterReason??'')?'DATA':/LOW_PRICE/.test(a.row.filterReason??'')?'PRICE':/LOW_LIQUIDITY|LOW_AVG_VOLUME/.test(a.row.filterReason??'')?'LIQUIDITY':['WAIT_PRICE','EXTENDED','LOW_RR','LOW_REWARD'].includes(a.decision)?'PRICE':'STRUCTURE',flowTags:a.moneyFlow?.reads.D20.tags??[],primaryRule:a.playbooks?.find(p=>p.id===a.primaryId)?.ruleId??a.primaryId};
 });
 const key=settingsKey(s),observedDate=vnToday(now),sessions=[...new Set(rows.map(r=>r.session))].sort();
 // First observation per date/session/phase/settings/exact cohort is immutable. Re-scans never revise it.
 const id=JSON.stringify([DESK_VERSION,mode,observedDate,sessions,phase,key,rows.map(r=>r.symbol).sort()]);
 const bm=feeds.VNINDEX,regime=deskRegime(bm?closedDaily(bm.candles,bm.fetchedAt):[]);
 return {id,version:DESK_VERSION,observedAt:now,observedDate,mode,phase,settingsKey:key,settings:{...s},scope:[...scope].sort(),partial:scope.some(x=>!rows.some(r=>r.symbol===x)),regime,rows};
}
export interface ForwardResult {returnPct:number;mfe:number;mae:number;excess:number|null;entryDate:string;exitDate:string}
/** Prospective only: enter next available session after RECORD date, never backfill from stale signal date. */
export function forwardOutcome(run:LedgerRun,row:Observation,feed:Feed|undefined,bm:Feed|undefined,horizon:number):ForwardResult|null {
 if(!feed||/DEMO/i.test(feed.source)!==(run.mode==='demo')||!Number.isInteger(horizon)||horizon<1)return null;
 const c=closedDaily(feed.candles,feed.fetchedAt),i=c.findIndex(b=>day(b.time)>run.observedDate);if(i<0||i+horizon-1>=c.length)return null;
 // A replaced/truncated history cannot prove which session was next. Require recorded session still present.
 if(!c.some(b=>day(b.time)===row.session))return null;
 const w=c.slice(i,i+horizon),entry=w[0].open*(1+run.settings.slippage/100),cost=entry*(1+run.settings.buyFee/100),exit=w.at(-1)!.close*(1-run.settings.slippage/100)*(1-(run.settings.sellFee+run.settings.sellTax)/100);
 const benchmark=closedDaily(bm?.candles??[],bm?.fetchedAt),b0=benchmark.find(b=>day(b.time)===day(w[0].time)),b1=benchmark.find(b=>day(b.time)===day(w.at(-1)!.time));
 const ret=(exit/cost-1)*100;
 const bret=b0&&b1?(b1.close*(1-run.settings.slippage/100)*(1-(run.settings.sellFee+run.settings.sellTax)/100)/(b0.open*(1+run.settings.slippage/100)*(1+run.settings.buyFee/100))-1)*100:null;
 return {returnPct:ret,mfe:Math.max(0,(Math.max(...w.map(b=>b.high))/entry-1)*100),mae:Math.min(0,(Math.min(...w.map(b=>b.low))/entry-1)*100),excess:bret==null?null:ret-bret,entryDate:day(w[0].time),exitDate:day(w.at(-1)!.time)};
}
export function transitions(runs:LedgerRun[],mode:string){
 const latest=new Map<string,{row:Observation;run:LedgerRun}>(),events:{id:string;symbol:string;at:number;from:string;to:string;kind:string;reason:string;before:Observation;after:Observation;expiresAt:number}[]=[];
 const signature=(r:Observation)=>[r.state,r.state==='BASE'&&r.baseDays===6?'NEW_BASE':'',r.action,[...r.matches].sort().join(','),[...r.triggers].sort().join(','),r.ticketState??'',r.issue??'',(r.flowTags??[]).slice().sort().join(',')].join(' · ');
 for(const run of [...runs].filter(r=>r.mode===mode).sort((a,b)=>a.observedAt-b.observedAt)){
  const present=new Set(run.rows.map(r=>r.symbol));
  const missing=run.scope.filter(symbol=>!present.has(symbol)&&latest.has(symbol)).map(symbol=>({...latest.get(symbol)!.row,missing:true,eligible:false,issue:'DATA',action:'THIẾU KẾT QUẢ LƯỢT QUÉT',ticketState:'UNAVAILABLE',triggers:[],matches:[],reason:'Mã nằm trong scope nhưng lượt này không có phân tích hoàn tất. Không suy ra giá mất setup; kiểm tra tải/phân tích hoặc lượt quét bị dừng.'} as Observation));
  for(const row of [...run.rows,...missing]){
  const previous=latest.get(row.symbol);
  if(previous&&previous.run.version===run.version&&previous.run.settingsKey===run.settingsKey&&signature(previous.row)!==signature(row)){
   const old=previous.row,kinds:string[]=[];
   if(row.issue==='DATA'&&old.issue!=='DATA')kinds.push('Mất điều kiện vì dữ liệu / thanh khoản cơ bản');
   else if(row.issue==='LIQUIDITY'&&old.issue!=='LIQUIDITY')kinds.push('Thanh khoản dưới ngưỡng cơ bản');
   else if(old.issue==='DATA'&&row.issue!=='DATA')kinds.push('Đã có lại kết quả phân tích');
   else if(row.issue==='PRICE'&&old.issue!=='PRICE')kinds.push('Điều kiện giá / dư địa thay đổi');
   if(row.state==='BASE'&&old.state!=='BASE')kinds.push('Mới vào nền');else if(row.state==='BASE'&&old.state==='BASE')kinds.push('Tiếp tục giữ nền');
   if(row.triggers.some(x=>!old.triggers.includes(x)))kinds.push(row.triggers.includes('BREAK_RETEST')?'Retest giữ được theo quy tắc':'Vừa có trigger mới');
   if(row.issue!=='DATA'&&old.triggers.some(x=>!row.triggers.includes(x)))kinds.push('Trigger trước không còn đúng');
   if(old.flowTags?.includes('LEADING')&&row.flowTags?.includes('WEAKENING'))kinds.push('Leading chuyển suy yếu');
   if(['INVALIDATED','TARGET_PASSED'].includes(row.ticketState??'')||old.ticketState!=='NO_PLAN'&&row.ticketState==='NO_PLAN'&&row.decision==='EXTENDED')kinds.push('Ticket hết hiệu lực');
   events.push({id:JSON.stringify([row.symbol,previous.run.id,run.id]),symbol:row.symbol,at:run.observedAt,from:signature(old),to:signature(row),kind:kinds.join(' · ')||'Điều kiện theo dõi thay đổi',reason:row.reason,before:old,after:row,expiresAt:Date.parse(run.observedDate+'T23:59:59+07:00')});
  }latest.set(row.symbol,{row,run});
 }}return [...new Map(events.map(e=>[e.id,e])).values()].reverse();
}
export function signalChangeSummary(runs:LedgerRun[],mode:string,key:string,version=DESK_VERSION){
 const pair=runs.filter(r=>r.mode===mode&&r.version===version&&r.settingsKey===key).slice().sort((a,b)=>a.observedAt-b.observedAt).slice(-2);if(pair.length<2)return null;
 const [before,after]=pair,prior=new Map(before.rows.map(r=>[r.symbol,r]));let newSignals=0,cancelled=0,persisting=0,dataLoss=0,liquidityLoss=0,priceLoss=0,baseNew=0,baseHolding=0,common=0;
 for(const row of after.rows){const old=prior.get(row.symbol);if(!old)continue;common++;if(row.eligible===false&&old.eligible!==false){if(row.issue==='PRICE')priceLoss++;else if(row.issue==='LIQUIDITY')liquidityLoss++;else dataLoss++;continue;}if(row.state==='BASE'&&old.state!=='BASE')baseNew++;if(row.state==='BASE'&&old.state==='BASE')baseHolding++;if(row.triggers.some(id=>!old.triggers.includes(id)))newSignals++;if(old.triggers.some(id=>!row.triggers.includes(id)))cancelled++;if(row.triggers.some(id=>old.triggers.includes(id)))persisting++;}
 const afterSymbols=new Set(after.rows.map(r=>r.symbol));for(const symbol of after.scope)if(!afterSymbols.has(symbol)&&prior.has(symbol))dataLoss++;
 return {from:before.observedDate,to:after.observedDate,newSignals,cancelled,persisting,dataLoss,liquidityLoss,priceLoss,baseNew,baseHolding,common};
}
export function health(feeds:Record<string,Feed>,scope:string[]){
 const bm=feeds.VNINDEX,b=closedDaily(bm?.candles??[],bm?.fetchedAt),session=b.length?day(b.at(-1)!.time):null;
 const eligible=scope.map(symbol=>({symbol,c:closedDaily(feeds[symbol]?.candles??[],feeds[symbol]?.fetchedAt)})).filter(x=>x.c.length>=50&&day(x.c.at(-1)!.time)===session);
 const above=(c:Candle[],n:number)=>c.at(-1)!.close>c.slice(-n).reduce((s,x)=>s+x.close,0)/n;
 const n=eligible.length,up=eligible.filter(x=>x.c.at(-1)!.close>x.c.at(-2)!.close).length,down=eligible.filter(x=>x.c.at(-1)!.close<x.c.at(-2)!.close).length;
 const ma20=n?eligible.filter(x=>above(x.c,20)).length/n*100:null,ma50=n?eligible.filter(x=>above(x.c,50)).length/n*100:null,regime=deskRegime(b);
 return {session,n,scope:scope.length,coverage:scope.length?n/scope.length*100:0,ma20,ma50,up,down,regime,stance:ma50==null||regime==='UNKNOWN'||(scope.length>0&&n/scope.length<.7)?'Thiếu mẫu cùng phiên':/BEAR/.test(regime)?'Phòng thủ · đảo chiều chỉ là ứng viên chờ xác nhận':ma50>=60&&/BULL/.test(regime)?'Xu hướng thuận · theo dõi nền / retest':ma20!=null&&ma20<40?'Độ rộng yếu · hạn chế đuổi giá':'Chọn lọc · chờ xác nhận từng mã'};
}
export function rankAudit(runs:LedgerRun[],feeds:Record<string,Feed>,horizon:number,mode:string,key:string,version=DESK_VERSION,grouping:'RANK'|'SCORE'='RANK'){
 const buckets=Array.from({length:5},(_,i)=>({bucket:i+1,values:[] as number[],excess:[] as number[],mae:[] as number[],failure:[] as number[],cohorts:0,stocks:0}));
 for(const run of runs.filter(r=>r.version===version&&r.mode===mode&&r.phase==='CLOSED'&&r.settingsKey===key&&!r.partial&&r.rows.length>=10&&r.rows.every(x=>x.session===r.observedDate))){
  const eligible=run.rows.filter(row=>row.eligible!==false).sort((a,b)=>b.score-a.score||a.symbol.localeCompare(b.symbol));if(eligible.length<10)continue;
  const outcomes=eligible.map((row,rank)=>({row:{...row,rank:rank+1},out:forwardOutcome(run,row,feeds[row.symbol],feeds.VNINDEX,horizon)}));

  // Full maturity of exact frozen cohort. Missing losers must not disappear from averages.
  if(outcomes.some(x=>!x.out))continue;
  for(const bucket of buckets){const group=outcomes.filter(x=>(grouping==='SCORE'?x.row.score>=80?0:x.row.score>=60?1:x.row.score>=40?2:x.row.score>=20?3:4:Math.min(4,Math.floor((x.row.rank-1)*5/eligible.length)))===bucket.bucket-1);if(!group.length)continue;bucket.values.push(group.reduce((s,x)=>s+x.out!.returnPct,0)/group.length);if(group.every(x=>x.out!.excess!=null))bucket.excess.push(group.reduce((s,x)=>s+x.out!.excess!,0)/group.length);bucket.mae.push(group.reduce((s,x)=>s+x.out!.mae,0)/group.length);bucket.failure.push(group.filter(x=>x.out!.returnPct<=0).length/group.length*100);bucket.cohorts++;bucket.stocks+=group.length;}
 }return buckets.map(b=>({...b,mean:b.values.length?b.values.reduce((a,x)=>a+x,0)/b.values.length:null,meanMAE:b.mae.length?b.mae.reduce((a,x)=>a+x,0)/b.mae.length:null,failurePct:b.failure.length?b.failure.reduce((a,x)=>a+x,0)/b.failure.length:null,meanExcess:b.excess.length?b.excess.reduce((a,x)=>a+x,0)/b.excess.length:null}));
}
export interface PositionPlan {symbol:string;sector:string;entry:number;stop:number;shares:number}
export function portfolioRisk(plans:PositionPlan[],capital:number,s:Pick<Settings,'buyFee'|'sellFee'|'sellTax'|'slippage'>){
 if(!Number.isFinite(capital)||capital<=0)throw Error('Vốn phải dương.');
 const seen=new Set<string>();
 const positions=plans.map(p=>{if(seen.has(p.symbol)||!p.symbol||![p.entry,p.stop,p.shares].every(Number.isFinite)||p.entry<=0||p.stop<=0||p.stop>=p.entry||p.shares<=0||p.shares%100!==0)throw Error('Mỗi mã một kế hoạch long: 0 < SL < entry, khối lượng là bội100.');seen.add(p.symbol);
  const cost=p.entry*(1+s.slippage/100)*p.shares*(1+s.buyFee/100),proceeds=p.stop*(1-s.slippage/100)*p.shares*(1-(s.sellFee+s.sellTax)/100);return {...p,cost,risk:Math.max(0,cost-proceeds),weight:cost/capital*100};});
 const used=positions.reduce((a,p)=>a+p.cost,0),risk=positions.reduce((a,p)=>a+p.risk,0),sectors=Object.entries(positions.reduce((a,p)=>({...a,[p.sector||'Chưa phân ngành']:(a[p.sector||'Chưa phân ngành']??0)+p.cost}),{} as Record<string,number>)).map(([sector,value])=>({sector,weight:value/capital*100}));
 return {positions,used,cash:capital-used,risk,riskPct:risk/capital*100,sectors,overBudget:used>capital};
}
export function dissect(trades:Trade[]){
 const avg=(x:number[])=>x.length?x.reduce((a,v)=>a+v,0)/x.length:null;
 return {n:trades.length,mfe:avg(trades.map(t=>t.mfePct)),mae:avg(trades.map(t=>t.maePct)),returnPct:avg(trades.map(t=>t.returnPct)),gaveBack:trades.filter(t=>t.mfePct>0&&t.returnPct<=0).length,exitGroups:[...new Set(trades.map(t=>t.reason))].map(reason=>{const g=trades.filter(t=>t.reason===reason);return {reason,n:g.length,returnPct:avg(g.map(t=>t.returnPct)),mfe:avg(g.map(t=>t.mfePct)),mae:avg(g.map(t=>t.maePct))};})};
}
/** Backups are user supplied, not a source of market history. Validate fully before any write. */
export function validateLedgerBackup(value:unknown,now=Date.now()):LedgerRun[]{
 const fail=()=>{throw Error('Bản sao nhật ký không hợp lệ / khác phiên bản.');};
 const data=value as {schema:number;runs:LedgerRun[]};if(!data||data.schema!==1||!Array.isArray(data.runs)||data.runs.length>2000)fail();
 const string=(v:unknown,max=20000)=>typeof v==='string'&&v.length<=max;
 const date=(v:unknown)=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'));
 const positiveOrNull=(v:unknown)=>v===null||typeof v==='number'&&Number.isFinite(v)&&v>0;
 const finite=(v:unknown)=>typeof v==='number'&&Number.isFinite(v);
 const symbols=(v:unknown)=>Array.isArray(v)&&v.length<=500&&v.every(s=>typeof s==='string'&&/^[A-Z][A-Z0-9]{1,7}$/.test(s))&&new Set(v).size===v.length;
 for(const r of data.runs){
  if(!r||!['DESK-1','DESK-2','DESK-3','DESK-4','DESK-5','DESK-6','DESK-7','DESK-8','DESK-9','DESK-10',DESK_VERSION].includes(r.version)||!string(r.id,50000)||!finite(r.observedAt)||r.observedAt>now||r.observedAt<Date.parse('2000-01-01')||!date(r.observedDate)||r.observedDate!==vnToday(r.observedAt)||(r as LedgerRun&{origin?:string}).origin==='RECONSTRUCTED'||!['live','demo'].includes(r.mode)||!['EARLY','CLOSED'].includes(r.phase)||typeof r.partial!=='boolean'||!string(r.regime,30)||!symbols(r.scope)||!Array.isArray(r.rows)||!r.rows.length||r.rows.length>500||!r.settings||!string(r.settings.watchlist)||!string(r.settingsKey)||r.settingsKey!==settingsKey(r.settings))fail();
  try{leadFamilies(r.settings);}catch{fail();}
  if(r.settings.smcSwingPct!==undefined){try{smcSwingPercent(r.settings);}catch{fail();}}
  for(const v of Object.values(r.settings))if(typeof v==='number'&&!Number.isFinite(v))fail();
  for(const k of ['capital','buyFee','sellFee','sellTax','slippage'] as const)if(!finite(r.settings[k])||r.settings[k]<0||k!=='capital'&&r.settings[k]>5)fail();
  if(!symbols(r.rows.map(row=>row?.symbol)))fail();
  for(const row of r.rows){
   if(row.frozen!==undefined){
    const f=row.frozen;
    if(!f||r.phase!=='CLOSED'||r.observedDate!==f.recordedDate||![f.key,f.name,f.trigger,f.invalidation].every(x=>string(x))||
      !(f.remaining===null||Number.isSafeInteger(f.remaining)&&f.remaining>=0)||typeof row.primaryTrigger!=='boolean')fail();
   }
   if(row.selectionSources!==undefined&&(!Array.isArray(row.selectionSources)||row.selectionSources.length>3||new Set(row.selectionSources).size!==row.selectionSources.length||row.selectionSources.some(v=>!['FOCUS','BUY_NOW','PROBE'].includes(v))))fail();
   if(row.focusRank!=null&&(!Number.isInteger(row.focusRank)||row.focusRank<1||row.focusRank>500))fail();
   if(row.scoreSession!=null&&(!date(row.scoreSession)||row.scoreSession>r.observedDate||row.scoreSession>row.session))fail();
   if(row.scoreAvailable!==undefined&&typeof row.scoreAvailable!=='boolean')fail();
   if(!date(row.session)||row.session>r.observedDate||!string(row.source,100)||!finite(row.fetchedAt)||row.fetchedAt>r.observedAt||!finite(row.price)||row.price<=0||!finite(row.score)||row.score<0||row.score>100||!Number.isInteger(row.rank)||row.rank<1||row.rank>r.rows.length||![row.action,row.reason,row.setup,row.state].every(x=>string(x))||![row.entryLow,row.entryHigh,row.stop,row.target,row.maxBuy].every(positiveOrNull)||!(row.signalSession===null||date(row.signalSession))||![row.matches,row.triggers].every(ids=>Array.isArray(ids)&&ids.length<=SMART_PRESETS.length&&ids.every(id=>SMART_PRESETS.some(p=>p.id===id))))fail();
  }
  if(new Set(r.rows.map(row=>row.rank)).size!==r.rows.length)fail();
  const expected=JSON.stringify([r.version,r.mode,r.observedDate,[...new Set(r.rows.map(row=>row.session))].sort(),r.phase,r.settingsKey,r.rows.map(row=>row.symbol).sort()]);if(r.id!==expected)fail();
 }return data.runs;
}
export function shouldPoll(now:number,visible:boolean){const d=new Date(now+7*3600000),minutes=d.getUTCHours()*60+d.getUTCMinutes(),weekday=d.getUTCDay();return visible&&weekday>=1&&weekday<=5&&minutes>=540&&minutes<=905&&!(minutes>=690&&minutes<780);}
export function watchZone(p:number,t:Analysis['ticket']){return !t?'Chưa có ticket':t.state==='INVALIDATED'||t.state==='TARGET_PASSED'?'Ticket đã hết hiệu lực':p<=t.sl?'Giá tại/dưới mốc phủ định':p>t.maxBuyPrice?'Vượt mức mua tối đa':p>=t.low&&p<=t.high?'Giá trong vùng theo dõi':'Ngoài vùng theo dõi';}
