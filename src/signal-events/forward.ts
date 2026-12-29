import {sessionClose} from '../session-clock.mjs';
import {freezeFilters,type FilterFacts} from './filter-study';
import {pricePath} from './path';
import {advanceTrail,nextLeg} from '../position-policy';
import {estimate,meetsLimits,type Limits} from '../entry-pricing';
import {features} from '../research/analog.mjs';
import type {Analysis, Feed, Settings} from '../model';
import type {RecommendReport} from '../recommend/engine';
import {confidenceLabel} from '../recommend/config';
import {settingsKey} from '../desk/settings-key';
import {fingerprint} from '../decision/snapshot';
import {forwardWindow,usable} from '../desk/forward-window';
import {closedDaily} from '../money-flow/pack';
import {sessionIndex,vnDateFromUnix as day} from '../quant/dates';
import {fillPrice,firstTouch,lockedSide,type Exchange} from '../quant/fills';
import {longTradeEconomics,tradingCosts,type TransactionCosts} from '../trading-costs';
import {liquidity20} from '../liquidity';
import type {Candle} from '../quant/types';

export interface ForwardSignal {
  filters?:FilterFacts;
  resistance?:number|null;zoneHigh?:number;vector?:number[]; id:string; symbol:string; session:string; observedAt:number; knownAt:number;
  source:'SCANNER'|'STRUCTURE'; status:'READY'|'PROBE'; score:number; regime:string;
  playbook:string; vsa:string; close:number; low:number; high:number; stop:number; target:number;
  shares?:number;target2?:number;limits?:Limits;atr?:number;costs:TransactionCosts; exchange?:Exchange; minSellSessions:number; provider:string;
  decision?:{revision:string;setup:string;signalAt:string|null;confirmedAt:string|null;settingsId:string;validUntil?:string};
}
export const FORWARD_BOOK='tplus-forward-tickets-v1';
export const HORIZONS=[5,10,20] as const;

// One first observation per symbol/session. A new scan, settings change or second tab cannot replace it.
export function captureForward(report:RecommendReport,analyses:Analysis[],feeds:Record<string,Feed>,
  settings:Settings,mode:string,now:number):ForwardSignal[] {
  const bm=feeds.VNINDEX,session=report.asOf;
  if (!Number.isFinite(now)||mode!=='live'||!bm||report.regime==='UNKNOWN'||session!==day(now/1000)) return [];
  const valid=(f:Feed)=>f?.sessionDate===session&&Number.isFinite(f.fetchedAt)&&!!f.candles.length&&usable(f.candles.at(-1)!)&&f.fetchedAt<=now&&f.fetchedAt>=sessionClose(session)
    &&day(f.candles.at(-1)?.time??0)===session&&closedDaily(f.candles,f.fetchedAt).length===f.candles.length
    &&! /demo/i.test(f.source);
  if (!valid(bm)||bm.priceBasis!=='INDEX_RAW') return [];
  const rows=new Map(analyses.map(a=>[a.row.symbol,a])),key=settingsKey(settings);
  const run=report.decisionRun;
  const canonical=run?.snapshot.mode==='live'&&run.snapshot.asOf===session&&run.snapshot.settingsKey===key?
    new Map(run.records.map(r=>[r.symbol,r])):undefined;
  const settingsId=canonical?fingerprint(key):'';
  const {buyFee,sellFee,sellTax,slippage}=settings;
  return (report.issued??[]).flatMap((p):ForwardSignal[]=>{
    const a=rows.get(p.symbol),f=feeds[p.symbol],x=report.tplusExecution.get(p.symbol);
    if (!a||!valid(f)||a.feed!==f||a.analysisSettingsKey!==key||a.priceBasis?.provisional||
      f.priceBasis!=='ADJUSTED_OHLC'||f.unit!=='VND'||!x?.source||!['READY','PROBE'].includes(x.status)||
      !p.buyZone||p.stop==null||p.price!==f.candles.at(-1)?.close) return [];
    const [low,high]=p.buyZone,target=p.targets[0];
    if (![low,high,target,p.stop,p.score].every(Number.isFinite)||!(p.stop>0&&p.stop<low&&low<=p.price&&p.price<=high&&high<target)) return [];
    const ticket=x.sized??(x.source==='STRUCTURE'?x.structure?.ticket:a.ticket);
    const pricing=ticket?.pricing;
    const record=canonical?.get(p.symbol),selected=record?.candidates.find(c=>c.id===record.selectedId);
    const decision=record&&selected&&record.finalStatus===x.status&&record.source===x.source?
      {revision:record.runId,setup:selected.setupId,signalAt:selected.signalAt,confirmedAt:selected.confirmedAt,
       settingsId,
       ...(ticket?.validUntilSession?{validUntil:ticket.validUntilSession}:{})}:undefined;
    const matchedAt=liquidity20(f,f.candles,now).valueBasis==='MATCHED'?f.activity!.fetchedAt:0;
    return [{id:session+'/'+p.symbol,symbol:p.symbol,session,observedAt:now,knownAt:Math.max(f.fetchedAt,bm.fetchedAt,matchedAt),
      vector:f.candles.length>=61&&f.candles.slice(-61).every((b,i)=>day(b.time)===day(bm.candles.at(i-61)?.time??0))?features(f.candles):undefined,
      filters:freezeFilters({foreign:p.flowReal?.actorFacts?.find(fact=>fact.n===10)?.foreign,
        rvol:a.rvol,sector:report.sectorFlow?.find(sector=>sector.name===p.sector?.name)}),
      provider:f.source,source:x.source,status:x.status==='READY'?'READY':'PROBE',
      playbook:x.source==='STRUCTURE'?p.strategy:a.primaryId??p.strategy,score:p.score,
      ...(decision?{decision}:{}),
      vsa:a.vsa,regime:report.regime,close:p.price,low,high,stop:p.stop,target,
      ...(pricing?{resistance:ticket?.tp1Zone?.score,zoneHigh:ticket?.tp1Zone?.high,limits:pricing.rules,exchange:pricing.rules.board,atr:ticket?.minMove,shares:ticket?.shares,
        target2:ticket?.tp2Zone&&!ticket.tp2Projected&&!ticket.tp2Conditional?ticket.tp2Zone.low:undefined}:{}),
      minSellSessions:3,costs:{buyFee,sellFee,sellTax,slippage}}];
  });
}

export type Scenario='MANAGED'|'OPEN'|'RETEST'|'SPLIT'|'STRESS';
type Barrier='SL'|'TP1'|'TIME'|'RULE';
export interface ExitExperiment {exitAfterClose:ReadonlySet<string>;disableTakeProfit?:boolean}
export type Outcome={state:'MISSING'|'PENDING'|'LOCKED'}
 |{state:'NO_FILL';revisited?:boolean}
 |{state:'CLOSED';barrier:Barrier;entry:number;exit:number;held:number;netPct:number;deferred:boolean;partial?:{shares:number;price:number;index:number};path?:ReturnType<typeof pricePath>;knownOn?:string;mae?:number;mfe?:number};

// bars[0] is the next market session. The primary book always uses OPEN.
export function settleTicket(t:ForwardSignal,bars:Candle[],horizon:number,scenario:Scenario='OPEN',experiment?:ExitExperiment):Outcome {
  if (!Number.isInteger(horizon)||horizon<1||!Number.isInteger(t.minSellSessions)||t.minSellSessions<0||
      !(t.low<=t.close&&t.close<=t.high&&t.low>t.stop&&t.high<t.target)||
      !longTradeEconomics(t.close,t.stop,t.target,t.costs))return {state:'MISSING'};
  if (bars.length<horizon) return {state:'PENDING'};
  if (!usable(bars[0]))return {state:'MISSING'};
  const costs=scenario==='STRESS'?{...t.costs,slippage:t.costs.slippage*2}:t.costs;
  const {slip,buyFeeRate,sellFeeRate}=tradingCosts(costs);
  const first=bars[0];
  // No fill on a mere touch, an expired target, or an opening gap over 2.5%.
  // A strict cross remains a sensitivity test, never evidence of a real fill.
  const cross=scenario!=='OPEN'&&scenario!=='MANAGED' && !!t.limits && first.open>t.high && first.open<t.target &&
    first.open<=t.close*1.025 && first.low<t.high;
  const quote=cross?t.high:first.open;
  const entry=fillPrice(quote,'BUY',slip,t.exchange);
  // Legacy entries stored a fill ceiling. New entries store a quote ceiling before slippage.
  if (lockedSide(bars[0],t.close,t.exchange,'BUY')||bars[0].open<t.low||
      (t.limits?quote>t.high:entry<t.low||entry>t.high)){
    const b=bars[0];
    if(b.volume>0&&b.open>t.high&&b.low<=t.high)return {state:'NO_FILL',revisited:true};
    return {state:'NO_FILL'};
  }
  if(t.limits&&!meetsLimits(estimate(quote,t.stop,t.target,costs,t.exchange??'HOSE'),
      entry,t.stop,t.atr??0,t.limits))return {state:'NO_FILL'};
  const shares=t.shares??0;
  const split=(scenario==='SPLIT'||scenario==='MANAGED')&&!!t.atr&&t.atr>0&&shares>=200;
  if((scenario==='SPLIT'||scenario==='MANAGED')&&t.limits?.holdBars)horizon=Math.min(horizon,t.limits.holdBars);
  let sold=0,proceeds=0;
  let partial:{shares:number;price:number;index:number}|undefined;
  let trail={stop:t.stop,atr:t.atr??0,peak:0};
  let barrier:Barrier|undefined;
  for (let i=0;i<bars.length;i++) {
    const b=bars[i],prior=i?bars[i-1].close:t.close;
    if (!usable(b)||!Number.isFinite(b.time)||i>0&&b.time<=bars[i-1].time)return {state:'MISSING'};
    const deferred=!!barrier;
    const sellable=i>=t.minSellSessions&&!lockedSide(b,prior,t.exchange,'SELL');
    // A breached stop remains an exit request. An unavailable profit never does.
    const leg=split?nextLeg(shares,sold,t.target,t.target2,t.limits):{target:t.target,quantity:shares};
    const target=!experiment?.disableTakeProfit&&sellable&&leg&&(!sold||prior>=t.target)?leg.target:null;
    let touch=deferred?null:firstTouch(b,trail.stop,target);
    if(barrier==='RULE'&&!sellable&&firstTouch(b,trail.stop,null)?.barrier==='SL')barrier='SL';
    if(leg&&touch?.barrier==='TP1'&&sold+leg.quantity<shares&&i<horizon-1){
      const price=fillPrice(leg.target,'SELL',slip,t.exchange);
      partial??={shares:leg.quantity,price,index:i};
      sold+=leg.quantity;
      proceeds+=price*leg.quantity;
      touch=null;
    }
    if(split){
      const observed=cross&&i===0?{...b,high:Math.max(quote,b.close)}:b;
      trail=advanceTrail(trail,observed,prior,sold>0,t.limits);
    }
    // A close-confirmed exit can only execute from the following session.
    if(!barrier&&!touch&&i<horizon-1&&experiment?.exitAfterClose.has(day(b.time))){
      barrier='RULE';
      continue;
    }
    barrier??=touch?.barrier??(i===horizon-1?'TIME':undefined);
    if (!barrier||!sellable) continue;
    const raw=deferred?b.open:touch?.price??b.close;
    const exit=fillPrice(raw,'SELL',slip,t.exchange);
    const average=partial?(exit*(shares-sold)+proceeds)/shares:exit;
    const netPct=100*(average*(1-sellFeeRate)/(entry*(1+buyFeeRate))-1);
    return {state:'CLOSED',barrier,entry,exit,held:i,netPct,deferred,...(partial?{partial}:{})};
  }
  return {state:'LOCKED'};
}

export function scoreForward(t:ForwardSignal,feeds:Record<string,Feed>,horizon:number,limit=Infinity,scenario:Scenario='OPEN',experiment?:ExitExperiment):Outcome {
  if(!Number.isInteger(horizon)||horizon<1)return {state:'MISSING'};
  const feed=feeds[t.symbol],bm=feeds.VNINDEX;
  if (!feed||!bm||feed.priceBasis!=='ADJUSTED_OHLC'||feed.unit!=='VND'||bm.priceBasis!=='INDEX_RAW'
    ||feed.source!==t.provider||feed.candles[sessionIndex(feed.candles,t.session)]?.close!==t.close) return {state:'MISSING'};
  // Extend only an outstanding sell, one aligned session at a time.
  for (let n=horizon;n<=Math.min(limit,bm.candles.length);n++) {
    const w=forwardWindow(feed,bm,'live',t.session,day(t.observedAt/1000),n,true);
    if (w.state!=='COMPLETE') return {state:w.state==='PENDING'?(n>horizon?'LOCKED':'PENDING'):'MISSING'};
    const result=settleTicket(t,w.bars,horizon,scenario,experiment);
    if(result.state==='CLOSED'){
      // Exclude exit-day extremes which can occur after the fill.
      // In a retest simulation the first high may have occurred before the entry.
      const held=w.bars.slice(0,result.held);
      const highs=scenario!=='OPEN'&&scenario!=='MANAGED'&&w.bars[0].open>t.high?held.slice(1):held;
      return {...result,...(scenario==='OPEN'?{path:pricePath(t,result.entry,w.bars.slice(0,horizon))}:{}),knownOn:day(w.bars.at(-1)!.time),
        mae:100*(Math.min(result.entry,result.exit,...held.map(b=>b.low))/result.entry-1),
        mfe:100*(Math.max(result.entry,result.exit,...highs.map(b=>b.high))/result.entry-1)};
    }
    if (result.state!=='LOCKED') return result;
  }
  return {state:limit===horizon?'LOCKED':'PENDING'};
}

export function compareScenarios(records:ForwardSignal[],feeds:Record<string,Feed>,horizon:number){
  const signals=records.filter(t=>t.limits);
  return (['OPEN','MANAGED','RETEST','SPLIT','STRESS'] as const).map(scenario=>{
    let n=0,partial=0,missed=0,sum=0,totalR=0;
    for(const t of signals){
      const result=scoreForward(t,feeds,horizon,Infinity,scenario);
      if(result.state==='NO_FILL')missed++;
      if(result.state!=='CLOSED')continue;
      const {slip,buyFeeRate,sellFeeRate}=tradingCosts(t.costs,scenario==='STRESS'?2:1);
      const plannedRisk=100*(1-fillPrice(t.stop,'SELL',slip,t.exchange)*(1-sellFeeRate)/(result.entry*(1+buyFeeRate)));
      n++;sum+=result.netPct;totalR+=result.netPct/plannedRisk;
      if(result.partial)partial++;
    }
    return {scenario,n,missed,partial,pending:signals.length-n-missed,
      mean:n?sum/n:null,meanR:n?totalR/n:null};
  });
}

export const groupTicket={
  setup:(t:ForwardSignal)=>t.limits?t.limits.kind+' · '+t.limits.rr+'R · '+t.limits.minNet+'%':'v1.113',
  score:(t:ForwardSignal)=>t.status+' · '+confidenceLabel(t.score),
  regime:(t:ForwardSignal)=>t.playbook+' · '+t.regime,
  vsa:(t:ForwardSignal)=>t.vsa==='DISTRIBUTION'?'Có cảnh báo phân phối':'Không có cảnh báo phân phối',
};
export function calibration(rows:{ticket:ForwardSignal;result:Outcome}[],by:keyof typeof groupTicket){
  const groups=new Map<string,{r:number;rn:number;missed:number;revisited:number;mae:number;mfe:number;paths:number;earlyStops:number;issued:number;n:number;wins:number;sum:number;SL:number;TP1:number;TIME:number;RULE?:number}>();
  for (const {ticket,result} of rows) {
    const label=groupTicket[by](ticket);
    const g=groups.get(label)??{r:0,rn:0,missed:0,revisited:0,mae:0,mfe:0,paths:0,earlyStops:0,issued:0,n:0,wins:0,sum:0,SL:0,TP1:0,TIME:0};
    g.issued++;
    if(result.state==='NO_FILL'){g.missed++;if(result.revisited)g.revisited++;}
    if (result.state==='CLOSED') {
      g.n++;g[result.barrier]=(g[result.barrier]??0)+1;g.sum+=result.netPct;
      if (result.netPct>0) g.wins++;
      if(result.barrier==='SL'&&result.deferred)g.earlyStops++;
      if(result.mae!=null&&result.mfe!=null){g.mae+=result.mae;g.mfe+=result.mfe;g.paths++;}
      const {slip,buyFeeRate,sellFeeRate}=tradingCosts(ticket.costs);
      const proceeds=fillPrice(ticket.stop,'SELL',slip,ticket.exchange)*(1-sellFeeRate);
      const plannedLoss=100*(1-proceeds/(result.entry*(1+buyFeeRate)));
      if(plannedLoss>0){g.r+=result.netPct/plannedLoss;g.rn++;}
    }
    groups.set(label,g);
  }
  return [...groups].map(([label,g])=>({label,...g,
    meanR:g.rn?g.r/g.rn:null,meanMae:g.paths?g.mae/g.paths:null,meanMfe:g.paths?g.mfe/g.paths:null,
    mean:g.n?g.sum/g.n:null,winRate:g.n>=30?100*g.wins/g.n:null}));
}
