import type {BuyGate} from '../execution';
import type {Analysis, Feed} from '../model';
import {closedDaily} from '../money-flow/pack';
import {vnDateFromUnix} from '../quant/dates';
import type {Candle} from '../quant/types';
import type {ScanRelativeRow} from '../workspace/scan-relative';
import type {TplusExecution} from './engine';
import {recommendationTicket} from './engine';
import {sessionEntry} from './session-opportunities';
import {shortRadar} from './short-radar';
import type {ShortRadarRead} from './short-radar';

export const ATTENTION_RADAR_RULE = 'ATTENTION-TECH-1';
const MIN_VALUE = 500_000_000;
const QUIET_RATIO = .70;
const NEW_VALUE_RATIO = 1.20;
const BASE_DAYS = 20;
const QUIET_DAYS = 5;
const OBSERVATION_DAYS = BASE_DAYS + QUIET_DAYS + 1;
const MATCHED_SOURCE = 'VNDirect stock_prices';

type Basis = 'MATCHED' | 'ESTIMATED';
type Demand = 'FRESH' | 'ACTIVE' | 'ALREADY_RAN' | 'NO_SIGNAL' | 'SUPPRESSED' | 'INVALIDATED' | 'NO_DATA';
type Quiet = 'QUIET' | 'NORMAL' | 'NO_DATA';
type Zone = 'IN_ZONE' | 'ABOVE_CAP' | 'BELOW_ZONE' | 'NO_TICKET';

interface AttentionRadarInput {
  feed: Feed | undefined;
  benchmark?: Feed;
  radar?: ShortRadarRead;
  relative?: ScanRelativeRow;
  /** Prior day excess computed over the same available common cohort as the current excess. */
  priorExcess5?: number | null;
  analysis?: Pick<Analysis,'ticket'|'feed'|'row'|'scanGates'|'priceBasis'>;
  execution?: TplusExecution;
  asOf?: string | null;
  now?: number;
  minValue?: number;
}

export interface AttentionRadarRead {
  asOf: string | null;
  /** Conservative time after which the signal's closed daily price was knowable. */
  knownAt: number | null;
  /** Actual collection timestamp of supplied data. Respect the replay source mode. */
  fetchedAt: number | null;
  observedAt: number;
  quiet: Quiet;
  demand: Demand;
  liquidity: 'PASS' | 'THIN' | 'NO_DATA';
  zone: Zone;
  price: number | null;
  trigger: number | null;
  invalidation: number | null;
  triggerDistancePct: number | null;
  invalidationBufferPct: number | null;
  entryLow: number | null;
  cap: number | null;
  signalDay: string | null;
  quietRatio: number | null;
  recentMedianValue: number | null;
  priorMedianValue: number | null;
  currentValue: number | null;
  currentValueRatio: number | null;
  avgValue20: number | null;
  priorAvgValue20: number | null;
  liquidityBasis: Basis | null;
  rangeRatio: number | null;
  baseVolumeRatio: number | null;
  relative5Pct: number | null;
  priorExcess5: number | null;
  executionStatus: TplusExecution['status'] | null;
  gates: BuyGate[];
  reason: string;
}

const dayOf = (c: Candle) => vnDateFromUnix(c.time);
const closeAt = (day: string) => Date.parse(day + 'T16:00:00+07:00');
const finite = (value: number | null | undefined) => value != null && Number.isFinite(value) ? value : null;
const positive = (value: number | null | undefined) => value != null && value > 0 && Number.isFinite(value) ? value : null;
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
function median(values: number[]) {
  const sorted = [...values].sort((a,b) => a-b);
  return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2;
}

function dailyWindow(feed: Feed | undefined, cutoff: string | null, now: number): Candle[] {
  const at = Math.min(feed?.fetchedAt ?? NaN, now);
  if (!feed || !Number.isFinite(at) || at <= 0 || at >= 8.64e15 - 25_200_000
      || (feed.frequency && !/^(?:D1?|1D)$/i.test(feed.frequency))) return [];
  const availableDay = vnDateFromUnix(at / 1_000);
  const day = cutoff && cutoff < availableDay ? cutoff : availableDay;
  let end = feed.candles.length;
  while (end && dayOf(feed.candles[end - 1]) > day) end--;
  return closedDaily(feed.candles.slice(Math.max(0, end - OBSERVATION_DAYS - 1), end), at).slice(-OBSERVATION_DAYS);
}

function validWindow(bars: Candle[]): boolean {
  return bars.every((bar, i) => !!dayOf(bar) && (i === 0 || dayOf(bar) > dayOf(bars[i-1]))
    && [bar.open, bar.high, bar.low, bar.close, bar.volume].every(Number.isFinite)
    && bar.low > 0 && bar.low <= Math.min(bar.open, bar.close)
    && bar.high >= Math.max(bar.open, bar.close) && bar.volume >= 0);
}

function turnovers(feed: Feed, bars: Candle[], now: number): {values: number[]; basis: Basis} {
  const activity = feed.activity;
  if (activity?.source === MATCHED_SOURCE && activity.fetchedAt <= now
      && activity.fetchedAt >= closeAt(dayOf(bars.at(-1)!))) {
    const dates = new Set(bars.map(dayOf));
    const found = new Map<string, number | null>();
    for (const row of activity.rows) {
      if (!dates.has(row.date)) continue;
      const value = finite(row.matchedValue);
      found.set(row.date, !found.has(row.date) && value != null && value >= 0 ? value : null);
    }
    const values = bars.map(bar => found.get(dayOf(bar)));
    if (values.every((value): value is number => value != null)) return {values, basis: 'MATCHED'};
  }
  return {values: bars.map(bar => bar.close * bar.volume), basis: 'ESTIMATED'};
}

function forZone(price: number, plan: ReturnType<typeof sessionEntry>): Zone {
  if (!plan) return 'NO_TICKET';
  if (price > plan.high) return 'ABOVE_CAP';
  return price < plan.low ? 'BELOW_ZONE' : 'IN_ZONE';
}

const descriptions = {
  FRESH: 'Cầu mới xuất hiện theo mốc radar hoặc RS cùng rổ và GTGD.',
  ACTIVE: 'Radar còn ghi nhận cầu từ phiên trước. Đối chiếu kế hoạch hiện có.',
  ALREADY_RAN: 'Giá đã giãn hoặc vượt biên mua. Chờ test lại vùng phù hợp.',
  NO_SIGNAL: 'Chưa có mốc xác nhận cầu mới trên nến đã chốt.',
  SUPPRESSED: 'Thanh khoản thấp theo ngưỡng radar hoặc điều kiện thanh khoản của engine.',
  INVALIDATED: 'Giá đóng cửa đã mất mốc theo dõi. Chờ setup mới.',
  NO_DATA: 'Cần nến D đã chốt cùng lịch để đọc trạng thái.',
} satisfies Record<Demand,string>;

/** Price/volume observations and original execution decision remain independent of news coverage. */
export function readAttentionRadar(input: AttentionRadarInput): AttentionRadarRead {
  const {feed, benchmark} = input;
  const now = input.now ?? Date.now();
  const index = dailyWindow(benchmark, input.asOf ?? null, now);
  const asOf = input.asOf ?? (index.length ? dayOf(index.at(-1)!) : null);
  const bars = dailyWindow(feed, asOf, now);
  const last = bars.at(-1);
  const base: AttentionRadarRead = {
    asOf, knownAt:null, fetchedAt:finite(feed?.fetchedAt), observedAt:now,
    quiet:'NO_DATA', demand:'NO_DATA', liquidity:'NO_DATA', zone:'NO_TICKET',
    price:null, trigger:null, invalidation:null, triggerDistancePct:null, invalidationBufferPct:null,
    entryLow:null, cap:null, signalDay:null,
    quietRatio:null, recentMedianValue:null, priorMedianValue:null, currentValue:null, currentValueRatio:null, avgValue20:null,
    priorAvgValue20:null,
    liquidityBasis:null, rangeRatio:null, baseVolumeRatio:null, relative5Pct:null, priorExcess5:null,
    executionStatus:null, gates:[], reason:descriptions.NO_DATA,
  };
  if (!feed || !last || !validWindow(bars) || last.volume <= 0 || (asOf && dayOf(last) !== asOf)) return base;

  const day = dayOf(last);
  const count = Math.min(index.length, bars.length);
  if (benchmark && (!count || /DEMO/i.test(feed.source) !== /DEMO/i.test(benchmark.source)
      || bars.slice(-count).some((bar,i) => dayOf(bar) !== dayOf(index[index.length - count + i])))) return base;

  const relative = input.relative?.horizons[5];
  const relative5Pct = relative?.to === day ? finite(relative.excessPp) : null;
  const priorExcess5 = relative5Pct != null ? finite(input.priorExcess5) : null;
  const radar = input.radar?.asOf === day ? input.radar : shortRadar(feed, benchmark, {
    asOf:day, now, minValue:input.minValue, relative5Pct,
  });
  const match = input.analysis?.feed.sessionDate === day && input.analysis.row.price === last.close
    && !input.analysis.priceBasis?.provisional;
  const analysis = match ? input.analysis : undefined;
  const execution = match ? input.execution : undefined;
  const gates = [...(analysis?.scanGates ?? []), ...(execution?.gates ?? [])];
  const executionStatus = execution?.status ?? null;
  const plan = sessionEntry(analysis ? recommendationTicket(analysis,execution) : null);
  const zone = forZone(last.close, plan);
  const invalidation = positive(radar.invalidation) ?? positive(analysis?.ticket?.sl);
  const trigger = positive(radar.trigger);
  const {values, basis} = turnovers(feed, bars, now);
  const avgValue20 = values.length >= BASE_DAYS ? finite(mean(values.slice(-BASE_DAYS))) : null;
  const priorAvgValue20 = values.length > BASE_DAYS ? finite(mean(values.slice(-BASE_DAYS-1,-1))) : null;
  const minValue = input.minValue != null && Number.isFinite(input.minValue) && input.minValue >= 0
    ? input.minValue : MIN_VALUE;
  const chronicThin = priorAvgValue20 != null && priorAvgValue20 < minValue;
  const liquidity = radar.state === 'THIN' || gates.some(gate => gate.id === 'liquidity')
    || chronicThin || (avgValue20 != null && avgValue20 < minValue) ? 'THIN' : avgValue20 == null ? 'NO_DATA' : 'PASS';
  const full = values.length === OBSERVATION_DAYS;
  const priorMedianValue = full ? finite(median(values.slice(0,BASE_DAYS))) : null;
  const recentMedianValue = full ? finite(median(values.slice(BASE_DAYS,-1))) : null;
  const currentValue = finite(values.at(-1));
  const quietRatio = priorMedianValue && recentMedianValue != null ? finite(recentMedianValue / priorMedianValue) : null;
  const currentValueRatio = priorMedianValue && currentValue != null ? finite(currentValue / priorMedianValue) : null;
  const quiet = quietRatio == null ? 'NO_DATA' : quietRatio <= QUIET_RATIO ? 'QUIET' : 'NORMAL';
  const cross = relative5Pct != null && relative5Pct > 0 && priorExcess5 != null && priorExcess5 <= 0
    && (currentValueRatio ?? 0) >= NEW_VALUE_RATIO && bars.length > 1 && last.close > bars.at(-2)!.close;
  const signalDay = cross ? day : radar.eventDay;
  const active = radar.state === 'HEATING' || cross;
  const ran = radar.state === 'EXTENDED' || (active && zone === 'ABOVE_CAP');
  const broken = radar.state === 'BROKEN' || (invalidation != null && last.close < invalidation)
    || (analysis?.ticket?.state === 'INVALIDATED');
  const demand: Demand = liquidity === 'THIN' ? 'SUPPRESSED' : broken ? 'INVALIDATED' : ran ? 'ALREADY_RAN'
    : active ? signalDay === day ? 'FRESH' : 'ACTIVE' : radar.state === 'NO_DATA' && quiet === 'NO_DATA' ? 'NO_DATA' : 'NO_SIGNAL';
  const reason = demand === 'FRESH'
    ? cross ? 'RS5 vừa chuyển dương cùng rổ, giá đóng tăng và GTGD đạt ít nhất 1,2× trung vị nền.'
      : radar.reason
    : demand === 'ALREADY_RAN' && zone === 'ABOVE_CAP'
      ? 'Giá đóng đã cao hơn giá mua tối đa của ticket. Chờ test lại.'
      : demand === 'SUPPRESSED' && chronicThin
        ? 'GTGD bình quân của 20 phiên trước tín hiệu dưới ngưỡng. Một phiên đột biến chưa xác nhận thanh khoản bền.'
      : descriptions[demand];

  return {
    ...base,asOf:day,knownAt:closeAt(signalDay && signalDay <= day ? signalDay : day),
    quiet,demand,liquidity,zone,price:last.close,trigger,invalidation,entryLow:plan?.low ?? null,cap:plan?.high ?? null,signalDay,
    triggerDistancePct:trigger != null ? 100 * (trigger / last.close - 1) : null,
    invalidationBufferPct:invalidation != null ? 100 * (last.close / invalidation - 1) : null,
    quietRatio,recentMedianValue,priorMedianValue,currentValue,currentValueRatio,avgValue20,priorAvgValue20,
    liquidityBasis:basis,rangeRatio:radar.rangeRatio,baseVolumeRatio:radar.baseVolumeRatio,relative5Pct,priorExcess5,
    executionStatus,gates,reason,
  };
}
