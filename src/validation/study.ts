import {trendMatrix} from '../alpha/trend-matrix';
import {universe} from '../alpha/universe';
import {prepareSignals} from '../recommend/engine';
import {TURN_WEIGHTS,HOLD_RANK,TPLUS_RANK} from '../recommend/config';
import {walkForward} from './walk-forward';
import {capturePair,type Pair} from '../signal-events/rank-study';
import {accountOptions,freezeDecision,runAccounts,scannerDefaults,type ScanDecision,type ScannerOptions} from '../portfolio/scanner';
import type {TplusExecution} from '../recommend/engine';
import {triggered,horizonResult,type RegimeSignal} from './regime';
import {phasePoint,phaseHistory,type PhaseTape} from './phase-history';
import {version} from '../../package.json';
import {analyze,type Analysis,type Feed,type Settings} from '../model';
import {COST_VERSION,tradingCosts} from '../trading-costs';
import {forwardWindow} from '../desk/forward-window';
import {closedDaily} from '../money-flow/pack';
import {flowPersistence} from '../money-flow/flow-persistence';
import {sessionIndex,vnDateFromUnix as day} from '../quant/dates';
import {settingsKey} from '../desk/settings-key';
import {captureForward,scoreForward,type ForwardSignal,type Outcome} from '../signal-events/forward';
import {replayClock} from '../replay/engine';
import {buildRecommendations,type Pick} from '../recommend/engine';
import {TPLUS_WEIGHTS,ACCUMULATE_WEIGHTS,TECH_HOLD_WEIGHTS,REVERSAL_WEIGHTS,RECOMMEND_CONFIG} from '../recommend/config';
import {STRATEGY_VERSION} from '../strategy-lab/rules';
import {feedFingerprint} from '../strategy-lab/backtest';
import {horizons,partition,type Group,type Observation,type Exclusion} from './statistics';

export interface StudyOptions {
 walkForward?:boolean;trainBars?:number;testBars?:number; sessions:number; stride:number; lookback:number; allowUnverified:boolean;scanner?:ScannerOptions;
}
export interface StudyInput {
 feeds:Record<string,Feed>; settings:Settings; options:StudyOptions; sectors:Record<string,string>; exchanges?:Record<string,'HOSE'|'HNX'|'UPCOM'>;
}
export const defaultOptions:StudyOptions={sessions:300,stride:10,lookback:800,allowUnverified:false};
export interface Event {group:Group;symbol:string;score:number|null;equal:number|null;factors?:number[]}

function checkFeed(symbol:string,f:Feed,allow:boolean){
 if(!f||!Array.isArray(f.candles)||!f.candles.length||!Number.isFinite(f.fetchedAt)||
    !/^(?:VNDirect|VPS)$/.test(f.source)||f.frequency&&!/^(?:D1?|1D)$/i.test(f.frequency))
  throw Error(symbol+' · cần giá ngày VNDirect/VPS, không nhận demo.');
 if(symbol!=='VNINDEX'&&f.priceBasis!=='ADJUSTED_OHLC'&&!allow)
  throw Error(symbol+' · chưa xác minh giá điều chỉnh. Quét lại hoặc cho phép khảo sát riêng.');
 if(f.sessionDate!==day(f.candles.at(-1)!.time)||f.sessionDate>day(f.fetchedAt/1000)||
    f.candles.some((b,i)=>![b.time,b.open,b.high,b.low,b.close,b.volume].every(Number.isFinite)||
     !day(b.time)||b.low<=0||b.low>Math.min(b.open,b.close)||b.high<Math.max(b.open,b.close)||b.volume<0||
     i>0&&day(b.time)<=day(f.candles[i-1].time)))throw Error(symbol+' · sai ngày, trùng phiên hoặc OHLCV không hợp lệ.');
}

// Build a new historical feed rather than carrying today's metadata, activity or disclosures into a past decision.
export function historicalFeed(feed:Feed,date:string,lookback:number):Feed|null {
 const bars=closedDaily(feed.candles,feed.fetchedAt),end=sessionIndex(bars,date);
 if(end<249)return null;
 return {source:feed.source,priceBasis:feed.priceBasis,cached:true,frequency:'D1',unit:feed.unit,
  fetchedAt:replayClock(date),sessionDate:date,candles:bars.slice(Math.max(0,end+1-lookback),end+1)};
}

function scored(group:Group,p:Pick,penalty=0):Event {
 const factors=p.factors.map(f=>f.normalized!);
 if(!factors.length||!factors.every(Number.isFinite))throw Error('Thiếu thành phần điểm '+group);
 const raw=Math.round(100*factors.reduce((sum,x)=>sum+x,0)/factors.length);
 return {group,symbol:p.symbol,score:p.score,equal:Math.round(Math.max(0,raw-penalty)),factors};
}

export function eventsAt(input:StudyInput,calendar:string[],date:string,onAnalysis?:(a:Analysis,execution?:TplusExecution)=>void,onTickets?:(tickets:ForwardSignal[],pair?:Pair)=>void){
 const {feeds,options,settings}=input,clock=replayClock(date);
 const benchmark=historicalFeed(feeds.VNINDEX,date,options.lookback);
 if(!benchmark)throw Error('VNINDEX cần ít nhất 250 nến tính tới '+date);
 const cut:Record<string,Feed>={VNINDEX:benchmark};
 const analyses:Analysis[]=[],events:Event[]=[],missing:string[]=[];
 for(const [symbol,f] of Object.entries(feeds)){
  if(symbol==='VNINDEX')continue;
  const quote=historicalFeed(f,date,options.lookback);
  if(!quote){missing.push(symbol);continue;}
  cut[symbol]=quote;
  const a=analyze(symbol,quote,benchmark,settings,false,false,clock);
  a.analysisSettingsKey=settingsKey(settings);
  // Ma trận để xem trên màn hình chỉ ảnh hưởng replay khi bật điều tiết tỷ trọng.
  if(settings.alphaExposure)a.trendMatrix=trendMatrix(quote.candles,clock);
  analyses.push(a);
  if(a.row.status!=='OK'||a.scanGates?.length||quote.candles.at(-1)!.volume<=0)continue;
  const add=(group:Group)=>events.push({symbol,group,score:null,equal:null});
  if(a.decision==='BUY_NOW')add('SCANNER');
  if(a.playbooks.some(p=>p.id==='BREAKOUT'&&p.candidate&&p.triggerOk)&&(a.rvol??0)>=1.3)add('BREAK');
  if(a.smartSnapshot?.reads.D.VSA_STOP_TEST_SOS.trigger)add('VSA');
  if(a.smartSnapshot?.reads.D.ACCUM_FVG_OB.trigger)add('SMC');
  if(a.research.frames.D.divergences.some(d=>d.indicator==='RSI'&&d.kind.startsWith('bull')&&day(d.confirmationTime)===date))add('RSI');
  const cycle=a.wyckoffPhase;
  if(cycle?.status==='ACTIVE'&&cycle.bias==='ACCUMULATION'){
   const fresh=(kind:string)=>cycle.events.some(e=>e.kind===kind&&day(e.knownAt)===date);
   if(fresh('TEST')&&cycle.events.some(e=>e.kind==='SPRING'))add('SPRING');
   if(fresh('LPS')&&cycle.events.some(e=>e.kind==='SOS'))add('LPS');
  }
  if(a.accumulation.state==='BASE'&&flowPersistence(quote,calendar.slice(-21),clock).stage==='PERSISTENT')add('FLOW');
 }
 // Không đưa phân ngành, GTGD hay báo cáo tải hôm nay về quá khứ.
 const signals=settings.alphaExposure?prepareSignals(analyses,cut,settings,'live',clock,
   universe(cut,Object.keys(cut).filter(s=>s!=='VNINDEX'),{},[],clock,true)):undefined;
 const report=buildRecommendations(analyses,cut,settings,undefined,'live',{},clock,(pool,execution)=>{
  for(const p of pool.ready.concat(pool.waiting)){
   const state=execution.get(p.symbol)!.status;
   if(state==='BLOCKED')continue;
   events.push(scored(state==='WAIT'?'WATCH':state,p));
  }
  for(const p of pool.bases)events.push(scored('BASE',p));
  for(const p of pool.technical)events.push(scored('TECH',p));
  for(const p of pool.reversals)events.push(scored('REVERSAL',p));
 },signals);
 if(onTickets){
   const issued=captureForward(report,analyses,cut,settings,'live',clock);
   const watchlist=Object.keys(feeds).filter(s=>s!=='VNINDEX').join(',');
   onTickets(issued,capturePair(issued,report,cut,{...settings,watchlist}));
 }
 if(onAnalysis)for(const a of analyses)onAnalysis(a,report.tplusExecution.get(a.row.symbol));
 return {events,missing,regime:report.regime,eligible:report.eligibleCount};
}

function measure(input:StudyInput,symbol:string,date:string,horizon:number){
 const {feeds,settings}=input;
 const w=forwardWindow(feeds[symbol],feeds.VNINDEX,'live',date,date,horizon);
 if(w.state!=='COMPLETE')return w;
 const {buyFactor,sellFactor}=tradingCosts(settings);
 const stress=tradingCosts({...settings,buyFee:settings.buyFee*2,sellFee:settings.sellFee*2},2);
 const raw=w.bars[0].open,last=w.bars.at(-1)!.close;
 const ret=(v:number)=>100*(v*sellFactor/(raw*buyFactor)-1);
 return {state:'COMPLETE' as const,net:ret(last),stress:100*(last*stress.sellFactor/(raw*stress.buyFactor)-1),
  entryDay:day(w.bars[0].time),exitDay:day(w.bars.at(-1)!.time),
  mfe:Math.max(0,ret(Math.max(...w.bars.map(b=>b.high)))),mae:Math.min(0,ret(Math.min(...w.bars.map(b=>b.low)))),
  benchmark:100*(w.benchmark.at(-1)!.close*sellFactor/(w.benchmark[0].open*buyFactor)-1)};
}

export function runStudy(input:StudyInput,progress?:(done:number,total:number,date:string)=>void){
 if(input.exchanges)input={...input,settings:{...input.settings,boardOverrides:[
   ...Object.entries(input.exchanges).map(([code,board])=>code+','+board),input.settings.boardOverrides??''
 ].join('\n')}};
 const {feeds,settings,options,sectors}=input;
 const {sessions,stride,lookback,allowUnverified}=options;
 const symbols=Object.keys(feeds).filter(s=>s!=='VNINDEX').sort();
 if(!feeds.VNINDEX||!symbols.length||symbols.some(s=>s==='VN30'||!/^[A-Z][A-Z0-9]{1,7}$/.test(s)))throw Error('Cần VNINDEX và danh sách cổ phiếu.');
 if(![sessions,stride,lookback].every(Number.isInteger)||sessions<100||sessions>3000||stride<1||stride>20||
    lookback<250||lookback>3000)throw Error('Kiểm tra lại số phiên, bước lấy mẫu và độ dài lịch sử.');
 if(![settings.buyFee,settings.sellFee,settings.sellTax,settings.slippage].every(n=>Number.isFinite(n)&&n>=0&&n<=5))throw Error('Phí không hợp lệ.');
 const sources=Object.entries(feeds).map(([symbol,f])=>{
  checkFeed(symbol,f,allowUnverified);
  return {symbol,source:f.source,basis:f.priceBasis??'UNVERIFIED',session:f.sessionDate,fetchedAt:f.fetchedAt,stamp:feedFingerprint(f)};
 });
 const days=closedDaily(feeds.VNINDEX.candles,feeds.VNINDEX.fetchedAt).map(b=>day(b.time));
 const n=Math.min(days.length-249,sessions);
 if(n<100)throw Error('Cần ít nhất 349 nến VNINDEX đã đóng, gồm 249 phiên khởi tạo.');
 const start=days.length-n;
 const observed:Observation[]=[],excluded:Exclusion[]=[];
 const scans:{day:string;eligible:number;missing:string[];regime:string}[]=[];
 const regimeSignals:RegimeSignal[]=[];
 const rankPairs:Pair[]=[];
 const frozen:ForwardSignal[]=[];
 if(options.walkForward&&(stride!==1||allowUnverified||symbols.length<2))
  throw Error('Walk-forward cần bước 1, ít nhất hai mã và giá đã xác minh.');
 const tickets:{ticket:ForwardSignal;segment:ReturnType<typeof partition>;horizon:number;result:Outcome}[]=[];
 const daily=stride===1&&symbols.length<=400;
 const scanner=options.scanner??scannerDefaults;
 if(daily)accountOptions(settings,scanner);
 const decisions:ScanDecision[]=[];
 const tape:PhaseTape=new Map();
 const signals:{day:string;events:Event[]}[]=[];
 for(let i=0;i<n;i+=stride){
  const date=days[start+i],segment=partition(i,n);
  progress?.(scans.length,Math.ceil(n/stride),date);
  const bySymbol=new Map<string,RegimeSignal>();
  const addRules=(symbol:string,ids:string[])=>{
   if(!ids.length)return;
   if(!bySymbol.has(symbol))bySymbol.set(symbol,{symbol,date,index:i,segment,market:'UNKNOWN',ids:[],results:{}});
   const row=bySymbol.get(symbol)!;
   row.ids=[...new Set([...row.ids,...ids])];
  };
  const {events,...info}=eventsAt(input,days.slice(0,start+i+1),date,(a,execution)=>{
   if(daily)decisions.push(freezeDecision(a,execution,scanner,settings));
   addRules(a.row.symbol,triggered(a));
   if(stride!==1)return;
   const s=a.row.symbol;
   if(!tape.has(s))tape.set(s,new Map());
   if(a.feed.candles.at(-1)!.volume>0)tape.get(s)!.set(i,phasePoint(a));
  },(issued,pair)=>{
   if(pair)rankPairs.push({...pair,id:date});
   for(const t of issued){
    const ticket={...t,exchange:input.exchanges?.[t.symbol]??t.exchange};
    if(options.walkForward)frozen.push(ticket);
    for(const horizon of horizons){
     if(i+horizon>=n||partition(i+horizon,n)!==segment)continue;
     // A sale delayed by T+ or a floor lock can use later sessions in the same partition only.
     let limit=horizon;
     while(i+limit+1<n&&partition(i+limit+1,n)===segment)limit++;
     const result=scoreForward(ticket,feeds,horizon,limit);
     tickets.push({ticket,segment,horizon,result});
    }
   }
  });
  for(const e of events)addRules(e.symbol,[e.group]);
  for(const row of bySymbol.values()){row.market=info.regime;regimeSignals.push(row);}
  scans.push({day:date,...info});
  signals.push({day:date,events});
  for(const horizon of horizons){
   const outcomes=new Map<string,ReturnType<typeof measure>>();
   const read=(symbol:string)=>{
    if(!outcomes.has(symbol))outcomes.set(symbol,measure(input,symbol,date,horizon));
    return outcomes.get(symbol)!;
   };
   for(const row of bySymbol.values())row.results[horizon]=horizonResult(i,n,horizon,()=>read(row.symbol));
   for(const {symbol,group,score,equal} of events){
    const common={day:date,symbol,group,segment,horizon};
    if(i+horizon>=n||partition(i+horizon,n)!==segment){
     excluded.push({...common,reason:i+horizon>=n?'PENDING':'BOUNDARY'});continue;
    }
    const m=read(symbol);
    if(m.state!=='COMPLETE'){excluded.push({...common,reason:m.state});continue;}
    const others=sectors[symbol]?symbols.filter(s=>s!==symbol&&sectors[s]===sectors[symbol]).map(read):[];
    const values=others.flatMap(v=>v.state==='COMPLETE'?[v.net]:[]);
    const peers=values.length>=2&&values.length===others.length?values.reduce((s,x)=>s+x,0)/values.length:null;
    observed.push({...common,index:i,regime:info.regime,score,equal,peers,...m});
   }
  }
 }
 progress?.(scans.length,scans.length,days.at(-1)!);
 const rolling=options.walkForward?walkForward(frozen,feeds,days.slice(start),options.trainBars,options.testBars,sectors):null;
 return {rolling,version,cost:COST_VERSION,engine:STRATEGY_VERSION,protocol:'OOS-1',options,settings,sectors,sources,symbols,
  config:RECOMMEND_CONFIG,weights:{TPLUS_WEIGHTS:settings.alphaFlow||settings.alphaRank?TPLUS_RANK:TPLUS_WEIGHTS,ACCUMULATE_WEIGHTS,
   TECH_HOLD_WEIGHTS:settings.alphaRank?HOLD_RANK:TECH_HOLD_WEIGHTS,REVERSAL_WEIGHTS:settings.alphaTurn?TURN_WEIGHTS:REVERSAL_WEIGHTS},
  dates:{first:days[start],validation:days[start+Math.floor(.6*n)],test:days[start+Math.floor(.8*n)],last:days.at(-1)!,sessions:n},
  portfolio:daily?runAccounts(feeds,days.slice(start),decisions,settings,scanner,sectors,input.exchanges):null,
  phases:stride===1?phaseHistory(tape,days.slice(start),(s,d,h)=>measure(input,s,d,h)):null,
  scans,signals,observed,excluded,regimeSignals,tickets,rankPairs};
}
export type StudyReport=ReturnType<typeof runStudy>;
