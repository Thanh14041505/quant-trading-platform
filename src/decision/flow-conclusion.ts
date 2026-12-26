import type {SectorFlow} from '../recommend/engine';
import type {ParticipantHistoryRow} from '../institutional/participant-history';

export const FLOW_SESSIONS=5;
import {actorFacts} from '../money-flow/real-flow';
export const hotSectors=(flows:readonly SectorFlow[]|undefined)=>(flows??[]).filter(s=>s.inflow).slice(0,3);
export type FlowWindow={asOf:string;calendar:readonly string[];scope:readonly string[];clock:number};

export function topBuyers(rows:readonly ParticipantHistoryRow[],w:FlowWindow,marks:ReadonlyMap<string,string[]>,period:5|10|20=FLOW_SESSIONS){
 const dates=w.calendar.filter(d=>d<=w.asOf).slice(-period);
 // Không lùi cửa sổ khi cả rổ thiếu một ngày.
 const valid=Number.isFinite(w.clock)&&dates.length===period&&dates.at(-1)===w.asOf&&
  dates.every((d,i)=>!i||d>dates[i-1]);
 const grouped=new Map([...new Set(w.scope)].map(s=>[s,[] as ParticipantHistoryRow[]] as const));
 for(const row of rows)if(valid&&dates.includes(row.date))grouped.get(row.symbol)?.push(row);
 const all=[...grouped].map(([symbol,sample])=>{
  const f=actorFacts(sample,dates,w.clock,period,'f'),p=actorFacts(sample,dates,w.clock,period,'p');
  const foreign=f.net,prop=p.net;
  return {symbol,foreign,prop,f,p,marks:marks.get(symbol)??[],both:foreign!=null&&prop!=null&&foreign>0&&prop>0,
   total:foreign!=null&&prop!=null?foreign+prop:null};
 });
 const joint=all.filter(b=>b.total!==null).sort((a,b)=>b.total!-a.total!||a.symbol.localeCompare(b.symbol));
 return {dates,valid,all,buyers:joint.filter(b=>b.total!>0),negative:joint.filter(b=>b.total!<0).reverse(),
  flat:joint.filter(b=>b.total===0),partial:all.filter(b=>(b.prop===null)!==(b.foreign===null)),
  missing:all.filter(b=>b.prop===null&&b.foreign===null)};
}
export type Buyer=ReturnType<typeof topBuyers>['all'][number];
