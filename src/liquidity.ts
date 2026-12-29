import {sessionClose} from './session-clock.mjs';
import type {Feed} from './model';
import type {Candle} from './quant/types';
import {vnDateFromUnix} from './quant/dates';

// VND per session. A stricter user filter applies at every stage.
export const LIQUIDITY = {scan:500_000_000, shortlist:3e9, entry:5e9} as const;
export const liquidityFloor = (purpose:keyof typeof LIQUIDITY, scan=Number.NaN) =>
  Math.max(purpose==='scan'?0:LIQUIDITY[purpose], Number.isFinite(scan)&&scan>=0?scan:LIQUIDITY.scan);

export type ValueBasis = 'MATCHED'|'ESTIMATED';
export function turnovers(feed:Feed|undefined, bars:Candle[], clock:number) {
  const activity=feed?.activity;
  if (bars.length && activity?.source==='VNDirect stock_prices' && activity.fetchedAt<=clock) {
    const days=bars.map(b=>vnDateFromUnix(b.time));
    const close=sessionClose(days.at(-1));
    const wanted=new Set(days);
    if (activity.fetchedAt>=close && wanted.size===days.length) {
      const found=new Map<string,number|null>();
      for (const {date,matchedValue:v} of activity.rows) {
        if (wanted.has(date)) found.set(date,!found.has(date)&&v!=null&&Number.isFinite(v)&&v>=0?v:null);
      }
      const values=days.map(d=>found.get(d));
      if (values.every((v):v is number=>v!=null)) return {values,basis:'MATCHED' as const};
    }
  }
  // Do not mix matched and estimated values in a single comparison window.
  return {values:bars.map(b=>b.close>0&&b.volume>=0?b.close*b.volume:NaN),basis:'ESTIMATED' as const};
}

export function liquidity20(feed:Feed|undefined,bars:Candle[],clock:number) {
  const {values,basis}=turnovers(feed,bars.slice(-20),clock);
  const avg=values.length===20?values.reduce((sum,v)=>sum+v,0)/20:NaN;
  return {avgValue20:Number.isFinite(avg)?avg:null,valueBasis:basis};
}
