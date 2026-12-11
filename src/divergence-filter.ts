import {activeDivergences,DIVERGENCE_MAX_AGE,type Oscillator} from './quant/divergence-policy';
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
export const DIVERGENCE_FRAMES=['D','W','M'] as const;
export const DIVERGENCE_INDICATORS=['all','RSI','MACD','MFI','CMF'] as const;
export type DivergenceIndicator=Oscillator|'all';
export type DivergenceAge='active'|'fresh';
export interface ConfirmedDivergenceFilter {frame:Frame;indicator:DivergenceIndicator;age:DivergenceAge}
export const defaultConfirmedDivergence:ConfirmedDivergenceFilter={frame:'D',indicator:'all',age:'active'};

export function confirmedDivergenceView({frame,indicator,age}:ConfirmedDivergenceFilter):string {
 return `divConfirm:${frame}:${indicator}:${age}`;
}

export function parseConfirmedDivergenceView(id:string):ConfirmedDivergenceFilter|null {
 const context=/^bull([DWM])$/.exec(id);
 if(context)return {...defaultConfirmedDivergence,frame:context[1] as Frame};
 const match=/^divConfirm:(D|W|M):(all|RSI|MACD|MFI|CMF):(active|fresh)$/.exec(id);
 return match?{frame:match[1] as Frame,indicator:match[2] as DivergenceIndicator,age:match[3] as DivergenceAge}:null;
}

export function readConfirmedDivergences(a:Analysis,{frame,indicator,age}:ConfirmedDivergenceFilter) {
 const research=a.research.frames[frame];
 let bars=research.divergenceBars,asOf=research.divergenceAsOf,active=research.divergences;
 // Older readers may provide geometry without the closed-frame snapshot fields.
 if(bars==null||asOf===undefined){
  const daily=closedDaily(a.feed.candles,a.feed.fetchedAt);
  const series=frame==='D'?daily:closedFrameSeries(daily,frame,a.feed.fetchedAt).bars;
  bars=series.length;
  asOf=series.at(-1)?.time??null;
  active=activeDivergences(series,active,bars-1);
 }
 const events=active.filter(d=>d.kind.startsWith('bull')&&d.frame===frame&&asOf!=null
  &&d.confirmationTime<=asOf&&d.confirmedAt<=bars-1&&bars-1-d.confirmedAt<=(age==='fresh'?0:DIVERGENCE_MAX_AGE)
  &&(indicator==='all'||d.indicator===indicator));
 return {bars,asOf,events};
}

export function hasBullishDivergence(a:Analysis,frame:Frame):boolean {
 return readConfirmedDivergences(a,{...defaultConfirmedDivergence,frame}).events.length>0;
}
