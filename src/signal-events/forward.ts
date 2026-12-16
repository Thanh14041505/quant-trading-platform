import {features} from '../research/analog.mjs';
import type {Analysis, Feed, Settings} from '../model';
import type {RecommendReport} from '../recommend/engine';
import {confidenceLabel} from '../recommend/config';
import {settingsKey} from '../desk/settings-key';
import {forwardWindow,usable} from '../desk/forward-window';
import {closedDaily} from '../money-flow/pack';
import {sessionIndex,vnDateFromUnix as day} from '../quant/dates';
import {fillPrice,firstTouch,lockedSide,type Exchange} from '../quant/fills';
import {longTradeEconomics,tradingCosts,type TransactionCosts} from '../trading-costs';
import {liquidity20} from '../liquidity';
import type {Candle} from '../quant/types';

export interface ForwardSignal {
  vector?:number[]; id:string; symbol:string; session:string; observedAt:number; knownAt:number;
  source:'SCANNER'|'STRUCTURE'; status:'READY'|'PROBE'; score:number; regime:string;
  playbook:string; vsa:string; close:number; low:number; high:number; stop:number; target:number;
  costs:TransactionCosts; exchange?:Exchange; minSellSessions:number; provider:string;
}
export const FORWARD_BOOK='tplus-forward-tickets-v1';
export const HORIZONS=[5,10,20] as const;

// One first observation per symbol/session. A new scan, settings change or second tab cannot replace it.
export function captureForward(report:RecommendReport,analyses:Analysis[],feeds:Record<string,Feed>,
  settings:Settings,mode:string,now:number):ForwardSignal[] {
  const bm=feeds.VNINDEX,session=report.asOf;
  if (!Number.isFinite(now)||mode!=='live'||!bm||report.regime==='UNKNOWN'||session!==day(now/1000)) return [];
  const valid=(f:Feed)=>f?.sessionDate===session&&Number.isFinite(f.fetchedAt)&&!!f.candles.length&&usable(f.candles.at(-1)!)&&f.fetchedAt<=now&&f.fetchedAt>=Date.parse(session+'T16:00:00+07:00')
    &&day(f.candles.at(-1)?.time??0)===session&&closedDaily(f.candles,f.fetchedAt).length===f.candles.length
    &&! /demo/i.test(f.source);
  if (!valid(bm)||bm.priceBasis!=='INDEX_RAW') return [];
  const rows=new Map(analyses.map(a=>[a.row.symbol,a])),key=settingsKey(settings);
  const {buyFee,sellFee,sellTax,slippage}=settings;
  return (report.issued??[]).flatMap((p):ForwardSignal[]=>{
    const a=rows.get(p.symbol),f=feeds[p.symbol],x=report.tplusExecution.get(p.symbol);
    if (!a||!valid(f)||a.feed!==f||a.analysisSettingsKey!==key||a.priceBasis?.provisional||
      f.priceBasis!=='ADJUSTED_OHLC'||f.unit!=='VND'||!x?.source||!['READY','PROBE'].includes(x.status)||
      !p.buyZone||p.stop==null||p.price!==f.candles.at(-1)?.close) return [];
    const [low,high]=p.buyZone,target=p.targets[0];
    if (![low,high,target,p.stop,p.score].every(Number.isFinite)||!(p.stop>0&&p.stop<low&&low<=p.price&&p.price<=high&&high<target)) return [];
    const matchedAt=liquidity20(f,f.candles,now).valueBasis==='MATCHED'?f.activity!.fetchedAt:0;
    return [{id:session+'/'+p.symbol,symbol:p.symbol,session,observedAt:now,knownAt:Math.max(f.fetchedAt,bm.fetchedAt,matchedAt),
      vector:f.candles.length>=61&&f.candles.slice(-61).every((b,i)=>day(b.time)===day(bm.candles.at(i-61)?.time??0))?features(f.candles):undefined,
      provider:f.source,source:x.source,status:x.status==='READY'?'READY':'PROBE',
      playbook:x.source==='STRUCTURE'?p.strategy:a.primaryId??p.strategy,score:p.score,
      vsa:a.vsa,regime:report.regime,close:p.price,low,high,stop:p.stop,target,
      minSellSessions:3,costs:{buyFee,sellFee,sellTax,slippage}}];
  });
}

type Barrier='SL'|'TP1'|'TIME';
export type Outcome={state:'MISSING'|'PENDING'|'NO_FILL'|'LOCKED'}
 |{state:'CLOSED';barrier:Barrier;entry:number;exit:number;held:number;netPct:number;deferred:boolean;knownOn?:string;mae?:number;mfe?:number};

// bars[0] is the next market session. No retry after a missed entry, no invented fill at the stop.
export function settleTicket(t:ForwardSignal,bars:Candle[],horizon:number):Outcome {
  if (!Number.isInteger(horizon)||horizon<1||!Number.isInteger(t.minSellSessions)||t.minSellSessions<0||
      !(t.low<=t.close&&t.close<=t.high&&t.low>t.stop&&t.high<t.target)||
      !longTradeEconomics(t.close,t.stop,t.target,t.costs))return {state:'MISSING'};
  if (bars.length<horizon) return {state:'PENDING'};
  if (!usable(bars[0]))return {state:'MISSING'};
  const {slip,buyFeeRate,sellFeeRate}=tradingCosts(t.costs);
  const entry=fillPrice(bars[0].open,'BUY',slip,t.exchange);
  if (lockedSide(bars[0],t.close,t.exchange,'BUY')||entry<t.low||entry>t.high||bars[0].open<t.low) return {state:'NO_FILL'};
  let barrier:Barrier|undefined;
  for (let i=0;i<bars.length;i++) {
    const b=bars[i],prior=i?bars[i-1].close:t.close;
    if (!usable(b)||!Number.isFinite(b.time)||i>0&&b.time<=bars[i-1].time)return {state:'MISSING'};
    const deferred=!!barrier;
    const touch=deferred?null:firstTouch(b,t.stop,t.target);
    barrier??=touch?.barrier??(i===horizon-1?'TIME':undefined);
    if (!barrier||i<t.minSellSessions||lockedSide(b,prior,t.exchange,'SELL')) continue;
    const raw=deferred?b.open:touch?.price??b.close;
    const exit=fillPrice(raw,'SELL',slip,t.exchange);
    const netPct=100*(exit*(1-sellFeeRate)/(entry*(1+buyFeeRate))-1);
    return {state:'CLOSED',barrier,entry,exit,held:i,netPct,deferred};
  }
  return {state:'LOCKED'};
}

export function scoreForward(t:ForwardSignal,feeds:Record<string,Feed>,horizon:number,limit=Infinity):Outcome {
  if(!Number.isInteger(horizon)||horizon<1)return {state:'MISSING'};
  const feed=feeds[t.symbol],bm=feeds.VNINDEX;
  if (!feed||!bm||feed.priceBasis!=='ADJUSTED_OHLC'||feed.unit!=='VND'||bm.priceBasis!=='INDEX_RAW'
    ||feed.source!==t.provider||feed.candles[sessionIndex(feed.candles,t.session)]?.close!==t.close) return {state:'MISSING'};
  // Extend only an outstanding sell, one aligned session at a time.
  for (let n=horizon;n<=Math.min(limit,bm.candles.length);n++) {
    const w=forwardWindow(feed,bm,'live',t.session,day(t.observedAt/1000),n,true);
    if (w.state!=='COMPLETE') return {state:w.state==='PENDING'?(n>horizon?'LOCKED':'PENDING'):'MISSING'};
    const result=settleTicket(t,w.bars,horizon);
    if(result.state==='CLOSED'){
      // Exclude exit-day extremes which can occur after the fill.
      const held=w.bars.slice(0,result.held);
      return {...result,knownOn:day(w.bars.at(-1)!.time),
        mae:100*(Math.min(result.entry,result.exit,...held.map(b=>b.low))/result.entry-1),
        mfe:100*(Math.max(result.entry,result.exit,...held.map(b=>b.high))/result.entry-1)};
    }
    if (result.state!=='LOCKED') return result;
  }
  return {state:limit===horizon?'LOCKED':'PENDING'};
}

export const groupTicket={
  score:(t:ForwardSignal)=>t.status+' · '+confidenceLabel(t.score),
  regime:(t:ForwardSignal)=>t.playbook+' · '+t.regime,
  vsa:(t:ForwardSignal)=>t.vsa==='DISTRIBUTION'?'Có cảnh báo phân phối':'Không có cảnh báo phân phối',
};
export function calibration(rows:{ticket:ForwardSignal;result:Outcome}[],by:keyof typeof groupTicket){
  const groups=new Map<string,{issued:number;n:number;wins:number;sum:number;SL:number;TP1:number;TIME:number}>();
  for (const {ticket,result} of rows) {
    const label=groupTicket[by](ticket);
    const g=groups.get(label)??{issued:0,n:0,wins:0,sum:0,SL:0,TP1:0,TIME:0};
    g.issued++;
    if (result.state==='CLOSED') {
      g.n++;g[result.barrier]++;g.sum+=result.netPct;
      if (result.netPct>0) g.wins++;
    }
    groups.set(label,g);
  }
  return [...groups].map(([label,g])=>({label,...g,mean:g.n?g.sum/g.n:null,winRate:g.n>=30?100*g.wins/g.n:null}));
}
