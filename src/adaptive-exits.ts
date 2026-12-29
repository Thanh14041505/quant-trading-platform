import {CLOSE_HOUR_ICT} from './session-clock.mjs';
import {activeDivergences} from './quant/divergence-policy';
import {prepareFrame} from './research';import {closedFrameSeries} from './hold/technical.mjs';import type {Candle} from './quant/types';import type {Settings} from './model';import type {Frame} from './technical';
/** Prefix-causal close decisions, executed at next open. Higher frames use release indices. */
function computeAdaptiveExitReads(daily:Candle[],frame:Frame,s:Settings){
 const data={} as Record<Frame,{pack:ReturnType<typeof prepareFrame>;available:number[];j:number}>;
 for(const tf of ['D','W','M'] as const){const series=tf==='D'?{bars:daily,available:daily.map((_,i)=>i)}:closedFrameSeries(daily,tf);data[tf]={pack:prepareFrame(series.bars,tf,s),available:series.available,j:-1};}
 return daily.map((b,i)=>{for(const tf of ['D','W','M'] as const){const d=data[tf];while(d.j+1<d.available.length&&d.available[d.j+1]<=i)d.j++;}
 const d=data[frame],p=d.pack,j=d.j,m9=p.ma[9][j],m20=p.ma[20][j],prev=p.candles[j-1],cur=p.candles[j];
 const trend=j>=23&&m9!=null&&m20!=null&&m9>=m20&&cur.close>=m20&&m20>=p.ma[20][j-3]!;
 const last6=p.candles.slice(Math.max(0,j-5),j+1),base=j>=23&&m20!=null&&Math.max(...last6.map(b=>b.close))/Math.min(...last6.map(b=>b.close))-1<=.06&&cur.close>=m20*.98&&(p.features.cmf20[j]??-1)>=0;
 const lost9=j>=1&&m9!=null&&p.ma[9][j-1]!=null&&cur.close<m9&&prev.close<p.ma[9][j-1]!;
 const lost20=j>=1&&m20!=null&&p.ma[20][j-1]!=null&&cur.close<m20&&prev.close<p.ma[20][j-1]!;
 const latest=new Map<string,typeof p.divergences[number]>();for(const e of activeDivergences(p.candles,p.divergences,j)){if(e.confirmedAt>j||!cur||e.confirmationTime>cur.time)continue;const old=latest.get(e.indicator);if(!old||e.confirmedAt>old.confirmedAt||e.confirmedAt===old.confirmedAt&&e.kind.startsWith('bear'))latest.set(e.indicator,e);}
 const bear=j>=0&&[...latest.values()].some(e=>e.kind==='bear_reg'&&j-e.confirmedAt<=3&&cur.close<=e.bPrice);
 const levels:{label:string;value:number}[]=[];for(const tf of ['D','W','M'] as const){const q=data[tf];if(q.j<0)continue;for(const [label,v] of [['DG65',q.pack.dg65[q.j]],['DG129',q.pack.dg129[q.j]],...(tf==='D'?[['MA200',q.pack.ma[200][q.j]]]:[])] as [string,number|null][])if(v!=null)levels.push({label:label+' '+tf,value:v});}
 return {frameIndex:j,continueHold:trend||base,reason:lost20?'ADAPTIVE_LOST_MA20':lost9?'ADAPTIVE_LOST_MA9':bear?'ADAPTIVE_BEAR_DIV':null,levels};
 });
}

const readCache=new WeakMap<Candle[],Map<string,ReturnType<typeof computeAdaptiveExitReads>>>();
export function adaptiveExitReads(daily:Candle[],frame:Frame,s:Settings){const clock=new Date(Date.now()+7*3600000),key=JSON.stringify([frame,s.tenkanPeriod,s.kijunPeriod,s.spanBPeriod,s.displacement,clock.toISOString().slice(0,10),clock.getUTCHours()>=CLOSE_HOUR_ICT]);let rows=readCache.get(daily);if(!rows){rows=new Map();readCache.set(daily,rows);}if(!rows.has(key))rows.set(key,computeAdaptiveExitReads(daily,frame,s));return rows.get(key)!;}
