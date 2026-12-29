import {CLOSE_HOUR_ICT} from '../session-clock.mjs';
import type {Candle} from '../quant/types';
import type {Features} from '../quant/indicators';
import {computeFeatures,resample} from '../quant/indicators';
import {vnDateFromUnix} from '../quant/dates';
import {flowAt} from './engine';
import type {FlowRead} from './engine';
export type FlowFrame='D20'|'D60'|'D120'|'W20';
export const FRAME_NAMES:Record<FlowFrame,string>={D20:'D · RS20 · nền ngắn',D60:'D · RS60 · trung hạn',D120:'D · RS120 · cấu trúc lớn',W20:'W đã đóng · RS20 tuần'};
export interface FlowPack {reads:Record<FlowFrame,FlowRead>;excludedIntraday:boolean}
/** Explicit clock so tests/research can freeze availability. No future candles consumed. */
export function closedDaily(c:Candle[],now=Date.now()):Candle[]{
 const vn=new Date(now+7*3600000),today=vn.toISOString().slice(0,10);
 return c.length&&vnDateFromUnix(c.at(-1)!.time)===today&&vn.getUTCHours()<CLOSE_HOUR_ICT?c.slice(0,-1):c;
}
export function closedWeekly(c:Candle[]):Candle[]{
 const w=resample(c,'week');if(!w.length)return w;
 // Friday close or first bar of next week proves completion. Holiday-short weeks lag conservatively.
 const last=w.at(-1)!;return new Date(vnDateFromUnix(last.time)+'T12:00:00Z').getUTCDay()===5?w:w.slice(0,-1);
}
export function buildFlowPack(c:Candle[],bench:Candle[]=[],features?:Features,now=Date.now(),benchmarkAt=now):FlowPack {
 const daily=closedDaily(c,now),bm=closedDaily(bench,benchmarkAt),f=daily===c&&features?features:computeFeatures(daily);
 const w=closedWeekly(daily),wb=closedWeekly(bm);
 return {excludedIntraday:daily.length<c.length,reads:{D20:flowAt(daily,bm,20,'SHORT',daily.length-1,f),D60:flowAt(daily,bm,60,'MEDIUM',daily.length-1,f),D120:flowAt(daily,bm,120,'LARGE',daily.length-1,f),W20:flowAt(w,wb,20,'MEDIUM')}};
}
