import {activeDivergences,DIVERGENCE_MAX_AGE} from './quant/divergence-policy';
import {closedDaily} from './money-flow/pack';
import type {Candle} from './quant/types';
import type {Analysis} from './model';
import type {Frame} from './technical';
import type {DivEvent} from './research';
import {closedFrameSeries} from './hold/technical.mjs';

/** Latest confirmed event per oscillator, including regular and hidden divergence.
 * A newer opposite event supersedes an older one; ties favor bearish evidence.
 */
export function hasRecentBull(events:DivEvent[],lastIndex:number,lastTime:number,bars?:Candle[]):boolean {
 if(bars)return activeDivergences(bars,events,lastIndex).some(d=>d.kind.startsWith('bull'));
 const latest=new Map<string,DivEvent>();
 for(const d of events){
  if(d.confirmedAt>lastIndex||d.confirmationTime>lastTime||lastIndex-d.confirmedAt>DIVERGENCE_MAX_AGE)continue;
  const old=latest.get(d.indicator);
  if(!old||d.confirmedAt>old.confirmedAt||d.confirmedAt===old.confirmedAt&&d.kind.startsWith('bear'))latest.set(d.indicator,d);
 }
 return [...latest.values()].some(d=>d.kind.startsWith('bull'));
}
const cache=new WeakMap<Analysis,{clock:string;flags:Record<Frame,boolean>}>();
export function hasBullishDivergence(a:Analysis,frame:Frame):boolean {
 const now=new Date(),vn=new Date(now.getTime()+7*3600000),today=vn.toISOString().slice(0,10),afterClose=vn.getUTCHours()>=16;
 const clock=today+String(afterClose),old=cache.get(a);
 if(old?.clock===clock)return old.flags[frame];
 const daily=closedDaily(a.feed.candles,a.feed.fetchedAt),flags={} as Record<Frame,boolean>;
 const date=(time:number)=>new Date(time*1000).toLocaleDateString('en-CA',{timeZone:'Asia/Ho_Chi_Minh'});
 for(const tf of ['D','W','M'] as Frame[]){
  // Reuse Hold's causal closed-week/month policy. No provisional confirmation.
  const bars=tf==='D'?daily:closedFrameSeries(daily,tf).bars;
  flags[tf]=bars.length>0&&hasRecentBull(a.research.frames[tf].divergences,bars.length-1,bars.at(-1)!.time,bars);
 }
 cache.set(a,{clock,flags});return flags[frame];
}
