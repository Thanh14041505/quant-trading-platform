import type { Feed } from '../model';
import { closedDaily } from '../money-flow/pack';
import { priceVolumeAt, type PvRead } from '../price-volume';
import { vnDateFromUnix } from '../quant/dates';
import type { Candle } from '../quant/types';
import { SHORT_BASE_MIN_CLOSE_LOCATION, SHORT_BASE_MIN_RVOL, shortBaseRead } from '../short-base';

const LOOKBACK = 20;
const RECENT = 5;
const DEFAULT_MIN_VALUE = 500_000_000;
const NO_CHASE_PCT = 3;
const MATCHED_SOURCE = 'VNDirect stock_prices';
const dayOf = (bar?: Candle) => bar ? vnDateFromUnix(bar.time) : '';
const changePct = (next: number, previous: number) => 100 * (next / previous - 1);
const priceText = (value: number) => Math.round(value).toLocaleString('vi-VN') + ' đ';

export const SHORT_RADAR_LABELS = {
  PREPARING: 'Nền đang chuẩn bị',
  HEATING: 'Vừa tăng tốc',
  UNCONFIRMED: 'Vượt mốc, chờ xác nhận',
  EXTENDED: 'Đã giãn, chờ retest',
  THIN: 'Thanh khoản thấp',
  BROKEN: 'Đã mất mốc',
  NO_SETUP: 'Chưa thấy setup ngắn',
  NO_DATA: 'Chưa đủ dữ liệu',
} as const;
export type ShortRadarState = keyof typeof SHORT_RADAR_LABELS;
type Source = 'SHORT_BASE' | 'PRIOR_20_HIGH' | 'PRICE_VOLUME_PROGRESS';
type ValueBasis = 'MATCHED' | 'ESTIMATED';

export interface ShortRadarOptions {
  asOf?: string | null;
  now?: number;
  minValue?: number;
  relative5Pct?: number | null;
  accelerationPp?: number | null;
}

export interface ShortRadarRead {
  state: ShortRadarState;
  source: Source | null;
  asOf: string | null;
  price: number | null;
  trigger: number | null;
  invalidation: number | null;
  eventDay: string | null;
  rvol: number | null;
  relative5Pct: number | null;
  accelerationPp: number | null;
  return5Pct: number | null;
  rangeRatio: number | null;
  baseVolumeRatio: number | null;
  extensionPct: number | null;
  gapPct: number | null;
  closeLocation: number | null;
  avgValue20: number | null;
  valueBasis: ValueBasis | null;
  reason: string;
  next: string;
  warnings: string[];
}

interface Signal {
  state: 'PREPARING' | 'HEATING' | 'UNCONFIRMED' | 'BROKEN';
  source: Source;
  trigger: number;
  invalidation: number;
  evidence: number;
  event: number | null;
  extensionAnchor: number;
  reason: string;
}

function closedPrefix(feed: Feed | undefined, clock: number, asOf: string | null): Candle[] {
  if (!feed || !Number.isFinite(feed.fetchedAt) || !Number.isFinite(clock)
      || (feed.frequency && !/^D1?$/i.test(feed.frequency))) return [];
  const availableAt = Math.min(clock, feed.fetchedAt);
  const availableDay = vnDateFromUnix(Math.floor(availableAt / 1000));
  const limit = asOf && asOf < availableDay ? asOf : availableDay;
  let end = feed.candles.length;
  while (end > 0 && dayOf(feed.candles[end - 1]) > limit) end--;
  // The existing PV read needs MA50 and the short-base detector looks back less than 40 bars.
  return closedDaily(feed.candles.slice(Math.max(0, end - 60), end), availableAt);
}

function validPrefix(bars: Candle[]) {
  return bars.every((bar, i) => !!dayOf(bar) && (i === 0 || dayOf(bars[i - 1]) < dayOf(bar))
    && [bar.open,bar.high,bar.low,bar.close,bar.volume].every(Number.isFinite)
    && bar.low > 0 && bar.low <= Math.min(bar.open,bar.close)
    && bar.high >= Math.max(bar.open,bar.close) && bar.volume >= 0);
}

function referenceVolume(bars: Candle[], index: number) {
  return bars.slice(index - LOOKBACK, index).reduce((sum, bar) => sum + bar.volume, 0) / LOOKBACK;
}

function eventMetrics(bars: Candle[], index: number) {
  const bar = bars[index];
  const average = referenceVolume(bars,index);
  return {
    rvol: average > 0 ? bar.volume / average : null,
    closeLocation: bar.high > bar.low ? (bar.close - bar.low) / (bar.high - bar.low) : null,
    gapPct: changePct(bar.open,bars[index - 1].close),
  };
}

function exactLiquidity(feed: Feed | undefined, bars: Candle[]): { avgValue20: number; valueBasis: ValueBasis } {
  const sample = bars.slice(-LOOKBACK);
  const end = dayOf(sample.at(-1));
  const activity = feed?.activity;
  if (activity?.source === MATCHED_SOURCE && activity.fetchedAt >= Date.parse(end + 'T16:00:00+07:00')) {
    const dates = new Set(sample.map(dayOf));
    const values = new Map<string,number | null>();
    for (const row of activity.rows) {
      if (!dates.has(row.date)) continue;
      const value = row.matchedValue;
      values.set(row.date, !values.has(row.date) && value != null && Number.isFinite(value) && value >= 0 ? value : null);
    }
    const observed = [...values.values()].filter((value): value is number => value !== null);
    if (observed.length === LOOKBACK) return {avgValue20: observed.reduce((sum,value) => sum + value,0) / LOOKBACK,valueBasis:'MATCHED'};
  }
  return {
    avgValue20: sample.reduce((sum, bar) => sum + bar.close * bar.volume,0) / LOOKBACK,
    valueBasis: 'ESTIMATED',
  };
}

function relativeStrength(stock: Candle[], benchmark: Candle[]) {
  const window = stock.slice(-11);
  const common = benchmark.slice(-11);
  const empty = {relative5Pct:null,accelerationPp:null};
  if (window.length !== 11 || common.length !== 11 || window.some((bar,i) => dayOf(bar) !== dayOf(common[i]))) return empty;
  const growth = (from: number, to: number) => 100 * (window[to].close / window[from].close / (common[to].close / common[from].close) - 1);
  const relative5Pct = growth(5,10);
  return {relative5Pct,accelerationPp:relative5Pct - growth(0,5)};
}

function recentRangeSignal(bars: Candle[]): Signal | null {
  let live: Signal | null = null, failed: Signal | null = null;
  for (let index = bars.length - RECENT; index < bars.length; index++) {
    const bar = bars[index];
    if (bar.volume <= 0) continue;
    if (live && bar.close < live.trigger) {
      if (live.state === 'HEATING') failed = {...live,state:'BROKEN',reason:'Giá đã đóng lại dưới đỉnh 20 phiên được theo dõi.'};
      live = null;
    }
    if (!live) {
      const trigger = Math.max(...bars.slice(index - LOOKBACK,index).map(previous => previous.high));
      if (bar.close <= trigger) continue;
      live = {
        state:'UNCONFIRMED',source:'PRIOR_20_HIGH',trigger,invalidation:trigger,extensionAnchor:trigger,
        event:index,evidence:index,reason:'Giá vừa đóng vượt đỉnh 20 phiên trước, chưa đủ xác nhận giá và khối lượng.',
      };
    }
    if (live.state === 'HEATING') continue;
    const {rvol,closeLocation} = eventMetrics(bars,index);
    if (bar.close > live.trigger && (rvol ?? 0) >= SHORT_BASE_MIN_RVOL
        && closeLocation != null && closeLocation >= SHORT_BASE_MIN_CLOSE_LOCATION) {
      live = {
        ...live,state:'HEATING',event:index,evidence:index,
        reason:'Đóng vượt đỉnh 20 phiên đã xác định trước, khối lượng và vị trí đóng cùng xác nhận.',
      };
    } else live = {...live,evidence:index};
  }
  return live ?? failed;
}

function radarSignal(bars: Candle[], base: ReturnType<typeof shortBaseRead>, pv: PvRead): Signal | null {
  const last = bars.length - 1;
  const baseStates = {PREPARE:'PREPARING',BREAKOUT:'HEATING',UNCONFIRMED:'UNCONFIRMED',FAILED:'BROKEN'} as const;
  if (base.state !== 'NO_DATA' && base.state !== 'NO_BASE' && base.ceiling != null && base.invalidationPrice != null) {
    const evidence = bars.findIndex(bar => bar.time === base.evidenceAt);
    const event = bars.findIndex(bar => bar.time === base.triggerAt);
    return {
      state:baseStates[base.state],source:'SHORT_BASE',trigger:base.ceiling,invalidation:base.invalidationPrice,
      extensionAnchor:base.ceiling,evidence:evidence >= LOOKBACK ? evidence : last,
      event:event >= 0 ? event : base.state === 'UNCONFIRMED' && evidence >= 0 ? evidence : null,reason:base.reason,
    };
  }

  const range = recentRangeSignal(bars);
  if (range && range.state !== 'BROKEN') return range;
  if (pv.tags.includes('UP_PROGRESS') && pv.resistance != null) {
    return {
      state:'HEATING',source:'PRICE_VOLUME_PROGRESS',trigger:pv.resistance,
      invalidation:bars[last].low,extensionAnchor:bars[last - 1].close,event:last,evidence:last,
      reason:'Phiên tăng có tiến triển, đóng khỏe và có khối lượng. Chưa xác nhận vượt đỉnh 20 phiên.',
    };
  }
  return range;
}

function nextStep(state: ShortRadarState, signal: Signal | null, minValue: number) {
  if (state === 'THIN') return `Theo dõi giá trị giao dịch bình quân 20 phiên đạt ${(minValue / 1e9).toLocaleString('vi-VN')} tỷ đ/phiên.`;
  if (!signal || state === 'BROKEN') return 'Chờ hình thành nền hoặc mốc kiểm tra mới.';
  const trigger = priceText(signal.trigger);
  if (state === 'EXTENDED') {
    return signal.source === 'PRICE_VOLUME_PROGRESS'
      ? `Chờ giá ổn định sau nhịp tăng nhanh và theo dõi phản ứng tại cản ${trigger}.`
      : `Chờ giá test lại vùng quanh ${trigger} và kiểm tra ticket thực tế nếu có.`;
  }
  if (state === 'HEATING' && signal.source !== 'PRICE_VOLUME_PROGRESS') return `Theo dõi giữ mốc ${trigger} qua phiên tiếp theo. Đối chiếu vùng giá và R:R của ticket riêng.`;
  return `Chờ đóng trên ${trigger} với RVOL ≥1,3× và vị trí đóng ≥65% biên nến.`;
}

const finiteOrNull = (value: number | null | undefined) => value != null && Number.isFinite(value) ? value : null;

/** Read one closed daily prefix. This reports what to watch and leaves tickets to the decision engine. */
export function shortRadar(
  feed: Feed | undefined,
  benchmark: Feed | undefined,
  options: ShortRadarOptions = {},
): ShortRadarRead {
  const clock = options.now ?? Math.max(feed?.fetchedAt ?? -Infinity, benchmark?.fetchedAt ?? -Infinity);
  const index = closedPrefix(benchmark,clock,options.asOf ?? null);
  const asOf = options.asOf ?? (dayOf(index.at(-1)) || null);
  const bars = closedPrefix(feed,clock,asOf);
  const last = bars.at(-1);
  const observedDay = dayOf(last) || null;
  const empty: ShortRadarRead = {
    state:'NO_DATA',source:null, asOf:observedDay,price:last?.close ?? null,trigger:null,invalidation:null,eventDay:null,rvol:null,
    relative5Pct:null,accelerationPp:null,return5Pct:null,rangeRatio:null,baseVolumeRatio:null,extensionPct:null,
    gapPct:null,closeLocation:null,avgValue20:null,valueBasis:null,reason:'Cần ít nhất 25 phiên D hợp lệ và có giao dịch ở phiên cuối.',
    next:'Đồng bộ OHLCV đã chốt trước khi đọc radar.',warnings:[],
  };
  if (!last || bars.length < LOOKBACK + RECENT || !validPrefix(bars) || last.volume <= 0) return empty;
  const calendarDays = Math.min(index.length,bars.length,LOOKBACK + 2 * RECENT + 5);
  if ((asOf != null && observedDay !== asOf)
      || (calendarDays >= LOOKBACK + RECENT && bars.slice(-calendarDays).some((bar,i) => dayOf(bar) !== dayOf(index[index.length - calendarDays + i])))) {
    return {...empty,reason:'Thiếu phiên giá đã chốt cùng lịch với mẫu so sánh.'};
  }

  const warning: string[] = [];
  const baseline = validPrefix(index) ? relativeStrength(bars,index) : {relative5Pct:null,accelerationPp:null};
  const relative5Pct = options.relative5Pct === undefined ? baseline.relative5Pct : finiteOrNull(options.relative5Pct);
  const accelerationPp = options.accelerationPp !== undefined ? finiteOrNull(options.accelerationPp) :
    options.relative5Pct === undefined ? baseline.accelerationPp : null;
  if (relative5Pct == null) warning.push('Thiếu cửa sổ đối chiếu sức mạnh tương đối 5 phiên.');
  else if (relative5Pct < 0) warning.push('Sức mạnh tương đối 5 phiên còn âm, theo dõi như nhịp hồi.');

  const base = shortBaseRead(bars);
  const pv = priceVolumeAt(bars);
  const signal = radarSignal(bars,base,pv);
  const return5Pct = changePct(last.close,bars[bars.length - RECENT - 1].close);
  const liquidity = exactLiquidity(feed,bars);
  const configuredMin = options.minValue ?? DEFAULT_MIN_VALUE;
  const minValue = Number.isFinite(configuredMin) && configuredMin >= 0 ? configuredMin : DEFAULT_MIN_VALUE;
  const extensionPct = signal ? Math.max(0,changePct(last.close,signal.extensionAnchor)) : null;
  const metrics = eventMetrics(bars,signal?.evidence ?? bars.length - 1);
  const openingGapBeyondLevel = signal != null && signal.event === bars.length - 1
    && last.open > signal.extensionAnchor * (1 + NO_CHASE_PCT / 100);
  const farFromAverage = (pv.stretchAtr ?? 0) > 3;
  if (openingGapBeyondLevel) warning.push('Giá mở cửa đã vượt mốc tham chiếu hơn 3%.');
  if (metrics.gapPct >= NO_CHASE_PCT) warning.push('Nến đang xét mở cửa cao hơn giá đóng trước ít nhất 3%.');
  if (farFromAverage) warning.push('Giá đóng cách MA20 hơn 3 ATR14.');
  if (signal?.source === 'PRICE_VOLUME_PROGRESS' && last.close <= signal.trigger) {
    warning.push(`Cản theo đỉnh 20 phiên còn ở ${priceText(signal.trigger)}.`);
  }
  if (metrics.closeLocation == null) warning.push('Nến chỉ có một mức giá, chưa đọc được vị trí đóng trong biên.');
  const stretched = signal != null && (signal.state === 'HEATING' || signal.state === 'UNCONFIRMED')
    && ((extensionPct ?? 0) > NO_CHASE_PCT || openingGapBeyondLevel || farFromAverage);
  const state = liquidity.avgValue20 < minValue ? 'THIN' : stretched ? 'EXTENDED' : signal?.state ?? 'NO_SETUP';
  const narrative = state === 'THIN' ? 'Giá trị giao dịch bình quân 20 phiên thấp hơn ngưỡng radar.' :
    state === 'EXTENDED' ? 'Giá đã giãn từ mốc tham chiếu. Ưu tiên quan sát thay vì dùng nhịp tăng để suy ra điểm vào.' :
    signal?.reason ?? base.reason;

  return {
    ...empty,...metrics,...liquidity,state,source:signal?.source ?? null,
    eventDay:signal?.event != null ? dayOf(bars[signal.event]) : null,
    trigger:signal?.trigger ?? null,invalidation:signal?.invalidation ?? null,
    relative5Pct,accelerationPp,return5Pct,extensionPct,rangeRatio:base.rangeRatio,baseVolumeRatio:base.volumeRatio,
    reason:narrative,next:nextStep(state,signal,minValue),warnings:warning,
  };
}

const order: Record<ShortRadarState,number> = {
  HEATING:0,PREPARING:1,UNCONFIRMED:2,EXTENDED:3,THIN:4,BROKEN:5,NO_SETUP:6,NO_DATA:7,
};

export function compareShortRadar(a: ShortRadarRead,b: ShortRadarRead): number {
  const stateOrder = order[a.state] - order[b.state];
  if (stateOrder) return stateOrder;
  if (a.relative5Pct !== b.relative5Pct) return (b.relative5Pct ?? -Infinity) - (a.relative5Pct ?? -Infinity);
  if (a.state === 'PREPARING' && a.rangeRatio !== b.rangeRatio) {
    return (a.rangeRatio ?? Infinity) - (b.rangeRatio ?? Infinity);
  }
  return (b.rvol ?? 0) - (a.rvol ?? 0);
}
