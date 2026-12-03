import {rollingMax, rollingMin} from '../quant/math';
import {vnDateFromUnix} from '../quant/dates';
import type {FramePack, RuleSignal} from '../research';
import type {RuleContext} from './rules';

export const ICHIMOKU_ALPHA_PRESETS = [
  {id:'ICHI_DOUBLE_KUMO', name:'Ichimoku · phá hai vùng có Chikou', note:'Giả thuyết D lấy cảm hứng từ Double Kumo. Close phá cụm Tenkan/Kijun và Kumo hiện tại với RVOL ≥1.2× so TB20 trước. Chikou vượt biên nến, cụm đường và Kumo ở vị trí lùi. Stop dưới cấu trúc, thoát khi thủng Kijun hai nến hoặc Tenkan xuống dưới Kijun.'},
  {id:'ICHI_ATTRACTION', name:'Ichimoku · hồi về Kijun sau breakout', note:'Giả thuyết D lấy cảm hứng từ Attraction. Sau một breakout hai vùng đã xác nhận, nến trước test Kijun trong ±1%, nến sau vượt đỉnh test với Tenkan tăng và Chikou còn thoáng. Stop dưới đáy test/Kijun, thoát như rule phá hai vùng.'},
  {id:'ICHI_TRIPLE_SWORD', name:'Ichimoku · Kijun đồng hướng D/W/M', note:'Giả thuyết lấy cảm hứng từ Triple Sword. W và M đã đóng trên Kijun đang tăng. D test Kijun ±1% ở nến trước rồi đóng vượt đỉnh test, Tenkan trên Kijun D đang tăng, giá vượt các Kijun. Stop dưới đáy test, thoát khi D mất cấu trúc hoặc W/M đóng dưới Kijun.'},
  {id:'ICHI_CHIKOU_CLEAR', name:'Ichimoku · Chikou vừa vượt cản', note:'Giả thuyết lấy cảm hứng từ Chikou Great Hunter. Close trước và close hiện tại cắt qua mốc cản lịch sử tại vị trí lùi. D hiện tại vượt đỉnh nến trước, trên Kumo, Tenkan trên Kijun. Stop dưới đáy ngắn/Kijun, thoát khi mất Kijun, Tenkan hoặc Chikou suy yếu.'},
] as const;

export type IchimokuAlphaId = typeof ICHIMOKU_ALPHA_PRESETS[number]['id'];
const alphaIds = new Set<string>(ICHIMOKU_ALPHA_PRESETS.map(preset => preset.id));
export function isIchimokuAlpha(id: string): id is IchimokuAlphaId {
  return alphaIds.has(id);
}

const maxExtension = .03;
const value = (v: number) => `${v.toFixed(0)} VNĐ`;
const noData = (): RuleSignal => ({ready:false,buy:false,sell:false,anchor:null,stop:null,
  reason:'Cần lịch sử đủ cho Kumo hiện tại và Kumo ở vị trí Chikou, với độ dịch lớn hơn 0.'});

/** Top of all barriers on the chart at Chikou's plotted coordinate. */
function chikouBarrierAt(pack: FramePack, i: number, shift: number) {
  const lag = i - shift;
  if (shift < 1 || lag < 4) return null;
  const cloud = pack.cloudTop[lag], tenkan = pack.tenkan[lag], kijun = pack.kijun[lag];
  if (cloud == null || tenkan == null || kijun == null) return null;
  const candleBarrier = rollingMax(pack.features.high,5,lag)!;
  return Math.max(cloud, tenkan, kijun, candleBarrier);
}

function structureAt(ctx: RuleContext, i: number) {
  const {d,settings} = ctx;
  const bar = d.candles[i], prior = d.candles[i-1];
  const tenkan = d.tenkan[i], kijun = d.kijun[i], cloud = d.cloudTop[i];
  const prevTenkan = d.tenkan[i-1], prevKijun = d.kijun[i-1], prevCloud = d.cloudTop[i-1];
  const chikouBarrier = chikouBarrierAt(d,i,settings.displacement);
  if (!bar || !prior || tenkan == null || kijun == null || cloud == null || prevTenkan == null || prevKijun == null || prevCloud == null || chikouBarrier == null) return null;

  const futureTop = rollingMax(d.features.high,settings.spanBPeriod,i);
  const futureBottom = rollingMin(d.features.low,settings.spanBPeriod,i);
  const futureSpanB = futureTop == null || futureBottom == null ? null : (futureTop + futureBottom) / 2;
  if (futureSpanB == null) return null;
  return {bar,prior,tenkan,kijun,cloud,prevTenkan,prevKijun,prevCloud,chikouBarrier,
    futureCloudBull:(tenkan + kijun) / 2 > futureSpanB,
    sell:tenkan < kijun || (bar.close < kijun && prior.close < prevKijun)};
}

const observedBreakouts = new WeakMap<RuleContext,Map<number,RuleSignal>>();

function breakoutAt(ctx: RuleContext, i: number): RuleSignal {
  let cache = observedBreakouts.get(ctx);
  if (!cache) {
    cache = new Map();
    observedBreakouts.set(ctx,cache);
  }
  const cached = cache.get(i);
  if (cached) return cached;
  const chart = structureAt(ctx,i);
  if (!chart) return noData();
  const {bar,prior,tenkan,kijun,cloud,prevTenkan,prevKijun,prevCloud,chikouBarrier,futureCloudBull,sell} = chart;
  const ceiling = Math.max(cloud,tenkan,kijun), lastCeiling = Math.max(prevCloud,prevTenkan,prevKijun);
  const anchor = Math.max(ceiling,lastCeiling);
  const priorVolume = ctx.d.features.volume.slice(i-20,i).reduce((sum,v) => sum + v,0) / 20;
  const rvol = priorVolume > 0 ? bar.volume / priorVolume : 0;
  const rising = tenkan >= prevTenkan && kijun >= prevKijun && (tenkan > prevTenkan || kijun > prevKijun);
  const trigger = prior.close <= lastCeiling && bar.close > anchor && bar.close > bar.open && bar.close <= anchor * (1 + maxExtension) &&
    tenkan > kijun && rising && futureCloudBull && bar.close > chikouBarrier && i >= 20 && rvol >= 1.2;
  const pullbackFloor = rollingMin(ctx.d.features.low,3,i-1);
  const stop = trigger && pullbackFloor != null ? Math.min(kijun,pullbackFloor,anchor) * .997 : null;
  const result = {ready:true,buy:trigger && stop != null && !sell,sell,anchor,stop,
    reason:`Close ${value(bar.close)} · Mốc vượt ${value(anchor)} · Cản Chikou ${value(chikouBarrier)} · Tenkan/Kijun ${value(tenkan)} / ${value(kijun)} · RVOL ${rvol.toFixed(2)}× so TB20 trước · ${futureCloudBull ? 'Span A dự phóng trên Span B' : 'Span A dự phóng chưa trên Span B'} · Giới hạn đóng cửa 3% trên mốc vượt.`};
  cache.set(i,result);
  return result;
}

function attractionAt(ctx: RuleContext, i: number): RuleSignal {
  const chart = structureAt(ctx,i);
  const olderKijun = ctx.d.kijun[i-3], midKijun = ctx.d.kijun[i-2];
  if (!chart || olderKijun == null || midKijun == null) return noData();
  const {bar,prior,tenkan,kijun,cloud,prevTenkan,prevKijun,chikouBarrier,sell} = chart;
  const testHeld = prior.low >= prevKijun * .99 && prior.low <= prevKijun * 1.01 && prior.close >= prevKijun;
  const stable = kijun >= prevKijun && prevKijun >= midKijun && midKijun >= olderKijun && kijun <= olderKijun * 1.01;
  const recovery = bar.close > prior.high && bar.close > bar.open && bar.close > cloud && bar.close <= kijun * (1 + maxExtension);
  const confirming = testHeld && stable && recovery && bar.close >= kijun && tenkan > prevTenkan && tenkan >= kijun && bar.close > chikouBarrier && !sell;
  let action = -1;
  for (let k = i - 2; confirming && k >= Math.max(0,i-15); k--) {
    const breakout = breakoutAt(ctx,k);
    if (!breakout.buy || breakout.stop == null) continue;
    const sinceAction = rollingMin(ctx.d.features.low,i-k,i);
    if (sinceAction != null && sinceAction > breakout.stop) action = k;
    break;
  }
  const anchor = prior.high;
  const stop = action < 0 ? null : Math.min(prior.low,prevKijun,kijun,anchor) * .997;
  const phase = action < 0 ? 'Chưa đạt chuỗi breakout → test → hồi theo rule' : `Breakout đã xác nhận ${i-action} nến trước`;
  return {ready:true,buy:action >= 0,sell,anchor,stop,
    reason:`${phase} · Kijun D ${value(kijun)} · Đáy và đỉnh nến test ${value(prior.low)}–${value(anchor)} · Cản Chikou ${value(chikouBarrier)}.`};
}

function closedKijunAt(pack: FramePack, j: number) {
  const bar = pack.candles[j], line = pack.kijun[j], previous = pack.kijun[j-1];
  if (!bar || line == null || previous == null) return null;
  return {line, session:vnDateFromUnix(bar.time), above:bar.close > line, rising:line > previous};
}

function tripleSwordAt(ctx: RuleContext, i: number): RuleSignal {
  const {d,w,m,wIndex,mIndex} = ctx;
  const bar = d.candles[i], prior = d.candles[i-1], tenkan = d.tenkan[i], kijun = d.kijun[i], prevKijun = d.kijun[i-1];
  const week = closedKijunAt(w,wIndex[i]), month = closedKijunAt(m,mIndex[i]);
  if (!bar || !prior || tenkan == null || kijun == null || prevKijun == null || !week || !month) {
    return {ready:false,buy:false,sell:false,anchor:null,stop:null,reason:'Cần Kijun D, W và M đủ hai kỳ liên tiếp, với W/M đã đóng.'};
  }

  const higherAligned = week.above && week.rising && month.above && month.rising;
  const testHeld = prior.low >= prevKijun * .99 && prior.low <= prevKijun * 1.01 && prior.close >= prevKijun;
  const anchor = Math.max(prior.high,week.line,month.line,tenkan,kijun);
  const trigger = higherAligned && testHeld && kijun > prevKijun && tenkan > kijun && bar.close > bar.open &&
    bar.close > anchor && bar.close <= anchor * (1 + maxExtension);
  const stop = trigger ? Math.min(prior.low,prevKijun,kijun) * .997 : null;
  const sell = tenkan < kijun || (bar.close < kijun && prior.close < prevKijun) || !week.above || !month.above;
  return {ready:true,buy:trigger && !sell,sell,anchor,stop,
    reason:`Kijun D ${value(kijun)} · Kijun W ${value(week.line)} kỳ ${week.session} · Kijun M ${value(month.line)} kỳ ${month.session} · ${higherAligned ? 'W/M trên Kijun tăng' : 'W/M chưa cùng trên Kijun tăng'} · Mốc D cần vượt ${value(anchor)}.`};
}

function chikouClearAt(ctx: RuleContext, i: number): RuleSignal {
  const chart = structureAt(ctx,i);
  const priorBarrier = chikouBarrierAt(ctx.d,i-1,ctx.settings.displacement);
  if (!chart || priorBarrier == null) return noData();
  const {bar,prior,tenkan,kijun,cloud,chikouBarrier,sell} = chart;
  const anchor = Math.max(chikouBarrier,prior.high,tenkan,kijun,cloud);
  const crossed = prior.close <= chikouBarrier && prior.close <= priorBarrier && bar.close > chikouBarrier;
  const trigger = crossed && bar.close > anchor && bar.close > bar.open && bar.close <= anchor * (1 + maxExtension) && tenkan > kijun;
  const floor = rollingMin(ctx.d.features.low,3,i-1);
  const stop = trigger && floor != null ? Math.min(floor,kijun,anchor) * .997 : null;
  const lostClearance = bar.close < chikouBarrier && prior.close < priorBarrier;
  return {ready:true,buy:trigger && stop != null && !sell,sell:sell || lostClearance,anchor,stop,
    reason:`Close trước ${value(prior.close)} → hiện tại ${value(bar.close)} · Cản tại vị trí Chikou ${value(chikouBarrier)} · Mốc cần vượt ${value(anchor)} · ${crossed ? 'Vừa vượt cản Chikou' : 'Chưa có giao cắt mới qua cản Chikou'}.`};
}

/** Closed D prefix only. An executable test still uses next-bar execution and separate portfolio rules. */
export function ichimokuAlpha(ctx: RuleContext, i: number, id: IchimokuAlphaId): RuleSignal {
  switch (id) {
    case 'ICHI_DOUBLE_KUMO': return breakoutAt(ctx,i);
    case 'ICHI_ATTRACTION': return attractionAt(ctx,i);
    case 'ICHI_TRIPLE_SWORD': return tripleSwordAt(ctx,i);
    case 'ICHI_CHIKOU_CLEAR': return chikouClearAt(ctx,i);
  }
}
