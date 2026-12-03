import {closedFrameSeries} from '../hold/technical.mjs';
import {closedDaily} from '../money-flow/pack';
import type {Frame} from '../technical';
import {vnDateFromUnix} from './dates';
import {computeFeatures} from './indicators';
import {confirmedPivots} from './pivots';
import {volumeProfile} from './smart-money';
import type {Candle} from './types';

export function closedChartFrame(input:Candle[], frame:Frame, clock:number) {
  const asOf = vnDateFromUnix(clock/1000);
  const daily = closedDaily(input.filter(bar => vnDateFromUnix(bar.time) <= asOf),clock);
  if (frame === 'D') return {bars:daily,knownAt:daily.map(bar => bar.time),pending:daily.length < input.length};
  const grouped:{bars:Candle[];available:number[];pending:boolean} = closedFrameSeries(daily,frame,clock);
  return {bars:grouped.bars,knownAt:grouped.available.map(index => daily[index].time),pending:grouped.pending || daily.length < input.length};
}

export const TREND_LINE_WINDOW = 120;
export type TrendLineStatus = 'INTACT' | 'NEAR' | 'TESTED' | 'BROKEN' | 'RETESTED' | 'RECLAIMED';
export interface TrendLine {
  side:'RISING'|'FALLING';
  first:{index:number;time:number;price:number};
  second:{index:number;time:number;price:number};
  confirmedIndex:number;
  slope:number;
  value:number;
  distancePct:number;
  tolerance:number;
  nearTolerance:number;
  status:TrendLineStatus;
  tests:number;
  breakTime?:number;
  retestTime?:number;
  reclaimTime?:number;
}

const lineBuffer = (value:number,atr:number|null) => Math.max(.003*value,.25*(atr??0));

/** Confirm a two-pivot candidate only after three bars to the right of the second pivot. */
export function trendLines(bars:Candle[]):TrendLine[] {
  const sample = bars.slice(-TREND_LINE_WINDOW);
  if (sample.length < 10) return [];
  const offset = bars.length-sample.length, end = sample.length-1;
  const pivots = confirmedPivots(sample), atr = computeFeatures(sample).atr14;
  const result:TrendLine[] = [];
  for (const side of ['RISING','FALLING'] as const) {
    const sign = side === 'RISING' ? 1 : -1;
    const points = pivots.filter(pivot => pivot.kind === (sign > 0 ? 'L' : 'H'));
    const pair = points.slice(1).map((second,i) => [points[i],second] as const).reverse().find(([first,second]) => {
      if (end-second.confirmedI > 40 || sign*(second.price-first.price) <= 0) return false;
      const slope = (second.price-first.price)/(second.i-first.i);
      return sample.slice(first.i+1,second.confirmedI+1).every((bar,j) => {
        const index=first.i+1+j, level=first.price+slope*(index-first.i);
        return sign*(bar.close-level) >= -lineBuffer(level,atr[index]);
      });
    });
    if (!pair) continue;
    const [first,second] = pair;
    const slope = (second.price-first.price)/(second.i-first.i);
    const at = (index:number) => first.price+slope*(index-first.i);
    const value = at(end);
    if (!Number.isFinite(value) || value <= 0) continue;
    let tests = 0, inTest = false;
    let breakTime:number|undefined, retestTime:number|undefined, reclaimTime:number|undefined;
    for (let index=second.confirmedI+1; index<=end; index++) {
      const bar = sample[index], level = at(index), limit = lineBuffer(level,atr[index]);
      const distance = sign*(bar.close-level);
      const wick = sign*((sign>0?bar.low:bar.high)-level);
      const reverseWick = sign*((sign>0?bar.high:bar.low)-level);
      if (breakTime!=null && reclaimTime==null) {
        if (distance > limit) reclaimTime=bar.time;
        else if (distance < -limit && reverseWick >= -limit) retestTime=bar.time;
        continue;
      }
      if (distance < -limit) {
        breakTime=bar.time;
        retestTime=reclaimTime=undefined;
        inTest=false;
        continue;
      }
      const testsLine = distance >= 0 && wick <= limit;
      if (testsLine && !inTest) tests++;
      inTest=testsLine;
    }
    const distance = sample[end].close-value, tolerance = lineBuffer(value,atr[end]);
    const nearTolerance = Math.max(.01*value,.5*(atr[end]??0));
    const status:TrendLineStatus = reclaimTime!=null?'RECLAIMED':retestTime!=null?'RETESTED':breakTime!=null?'BROKEN':
      inTest?'TESTED':Math.abs(distance)<=nearTolerance?'NEAR':'INTACT';
    result.push({side,first:{index:offset+first.i,time:first.time,price:first.price},
      second:{index:offset+second.i,time:second.time,price:second.price},confirmedIndex:offset+second.confirmedI,
      slope,value,distancePct:distance/value*100,tolerance,nearTolerance,status,tests,breakTime,retestTime,reclaimTime});
  }
  return result;
}

export const VOLUME_ZONE_WINDOW = 35;
export const VOLUME_ZONE_MIN = 20;

/** Approximation used by Scanner: place each candle's volume in its close-price bin. */
export function approximateVolumeZone(bars:Candle[]) {
  const sample = bars.slice(-VOLUME_ZONE_WINDOW);
  if (sample.length < VOLUME_ZONE_MIN || sample.filter(bar => Number.isFinite(bar.volume) && bar.volume > 0).length < .8 * sample.length
      || sample.some(bar => !Number.isFinite(bar.volume) || bar.volume < 0)) return null;
  const features = computeFeatures(sample);
  const zone = volumeProfile(features,30,VOLUME_ZONE_WINDOW);
  if (zone.position === 'unknown') return null;
  const split = (side:number) => {
    const volume = sample.map(bar => Math.sign(bar.close-bar.open)===side ? bar.volume : 0);
    if (volume.filter(value => value>0).length < 3) return null;
    return volumeProfile({...features,volume},30,VOLUME_ZONE_WINDOW);
  };
  return {...zone,bars:sample.length,start:sample[0].time,end:sample.at(-1)!.time,up:split(1),down:split(-1)};
}
