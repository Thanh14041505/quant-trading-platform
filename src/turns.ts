import {smcSwingFraction,smcSwingPercent} from './quant/smc-config';
import type {SmcSwingConfig} from './quant/smc-config';
import type {Candle} from './quant/types';
import {significantZigZag} from './quant/smc';
import {confirmedPivots} from './quant/pivots';
import {closedDaily} from './money-flow/pack';
import {vnDateFromUnix as day} from './quant/dates';
export const TURN_VERSION='TURN-2';
export type TurnScale='MAJOR'|'LOCAL';
export const TURN_NAMES:Record<TurnScale,string>={MAJOR:'Swing lớn · ngưỡng SMC chung',LOCAL:'Pivot ngắn ·3 trái/3 phải'};
export interface TurnEvent {kind:'H'|'L';scale:TurnScale;pivotI:number;confirmedI:number;pivotDate:string;confirmedDate:string;price:number;confirmationClose:number;age:number;lag:number;state:'HELD'|'BROKEN';brokenDate:string|null;priceChangePct:number;distancePct:number}
export interface TurnPack {version:string;smcSwingPct?:number;session:string;price:number|null;provisional:boolean;reads:Record<TurnScale,{high:TurnEvent|null;low:TurnEvent|null}>}
/** No provisional endpoint, backdated alert, or change to existing Scanner decisions. */
export function buildTurns(raw:Candle[],fetchedAt:number,config?:SmcSwingConfig):TurnPack{
 const c=closedDaily(raw,fetchedAt),last=c.at(-1),reads={} as TurnPack['reads'];
 for(const scale of ['MAJOR','LOCAL'] as const){
  const points=scale==='MAJOR'?significantZigZag(c,smcSwingFraction(config)):confirmedPivots(c);
  const usable=points.filter(p=>p.i<p.confirmedI&&p.confirmedI<c.length&&c[p.i].volume>0&&c[p.confirmedI].volume>0);
  const latest=[usable.filter(p=>p.kind==='H').at(-1),usable.filter(p=>p.kind==='L').at(-1)].filter((p):p is NonNullable<typeof p>=>!!p);
  const events:TurnEvent[]=latest.map(p=>{
   // significantZigZag first becomes available after its eight-bar startup.
   const known=scale==='MAJOR'?Math.max(7,p.confirmedI):p.confirmedI;
   const broken=c.slice(known+1).find(b=>p.kind==='H'?b.close>p.price:b.close<p.price);
   return {kind:p.kind,scale,pivotI:p.i,confirmedI:known,pivotDate:day(p.time),confirmedDate:day(c[known].time),price:p.price,confirmationClose:c[known].close,age:c.length-1-known,lag:known-p.i,state:broken?'BROKEN':'HELD',brokenDate:broken?day(broken.time):null,priceChangePct:(last!.close/c[known].close-1)*100,distancePct:(last!.close/p.price-1)*100};
  });
  // Only latest of each side; do not revive older points after newer evidence breaks.
  reads[scale]={high:events.filter(e=>e.kind==='H').at(-1)??null,low:events.filter(e=>e.kind==='L').at(-1)??null};
 }
 return {version:TURN_VERSION,smcSwingPct:smcSwingPercent(config),session:last?day(last.time):'N/A',price:last?.close??null,provisional:c.length<raw.length,reads};
}
export function recentTurns(pack:TurnPack|undefined,scale:TurnScale='MAJOR',maxAge=10,includeBroken=false){
 if(!pack)return [];const age=Math.max(0,Math.min(10,Math.floor(maxAge)));
 return [pack.reads[scale].high,pack.reads[scale].low].filter((e):e is TurnEvent=>!!e&&e.age>=0&&e.age<=age&&(includeBroken||e.state==='HELD')).sort((a,b)=>a.age-b.age||a.kind.localeCompare(b.kind));
}
