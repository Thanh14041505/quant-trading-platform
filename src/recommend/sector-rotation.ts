import {sessionClose} from '../session-clock.mjs';
import {type Feed} from '../model';
import {cmf} from '../market-map/engine.mjs';
import {closedDaily} from '../money-flow/pack';
import {sessionIndex, vnDateFromUnix} from '../quant/dates';
import type {Candle} from '../quant/types';

const CMF_DAYS = 20;
const WINDOW_DAYS = 5;
const PRICE_DAYS = CMF_DAYS + WINDOW_DAYS;
const TURNOVER_DAYS = WINDOW_DAYS * 2;
const MATCHED_SOURCE = 'VNDirect stock_prices';

interface Sector {id: string; name: string}
interface DateRange {from: string; to: string}
interface ShareChange {previous: number; current: number; changePp: number}
interface ValueChange {previous: number; current: number; changePct: number | null}
interface Breadth {positive: number; count: number}
interface SectorCoverage extends Sector {requested: number; matched: number}

export interface RotationMember {
  symbol: string;
  previousValue: number;
  currentValue: number;
  previousShare: number | null;
  currentShare: number | null;
  cmf20: number | null;
  relativeReturnPct: number;
}

export interface SectorRotationRow extends Sector {
  count: number;
  scopeCount: number;
  members: string[];
  memberRows: RotationMember[];
  share: ShareChange;
  avgValue: ValueChange;
  persistence: {above: number; observed: number};
  dailyShare: {date: string; share: number | null}[];
  breadth: {previous: Breadth; current: Breadth};
  relativeReturnPct: number;
  leaders: {symbol: string; share: number; value: number}[];
  leaderShare: number | null;
  remainingCount: number;
  excludingLeaders: ShareChange | null;
}

export interface SectorRotationReport {
  status: 'ready' | 'missing-benchmark' | 'insufficient-sessions' | 'no-cohort' | 'no-turnover';
  windows: {previous: DateRange; current: DateRange} | null;
  asOf: string | null;
  coverage: {
    requested: number;
    priceAligned: number;
    matched: number;
    classified: number;
    unclassified: number;
    missingPrice: number;
    missingActivity: number;
    zeroTurnover: number;
    sectors: SectorCoverage[];
  };
  sources: string[];
  market: ValueChange | null;
  sectors: SectorRotationRow[];
}

interface ObservedMember {
  symbol: string;
  values: number[];
  previousValue: number;
  currentValue: number;
  previousCmf: number | null;
  cmf20: number | null;
  relativeReturnPct: number;
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const dateOf = (bar: Candle) => vnDateFromUnix(bar.time);
const canDivide = (value: number) => Number.isFinite(value) && value > 0;
const toShare = (value: number, total: number) => canDivide(total) ? 100 * (value / total) : null;

function closedPrices(feed: Feed | undefined): Candle[] {
  if (!feed || !Array.isArray(feed.candles) || !Number.isFinite(feed.fetchedAt)) return [];
  if (feed.frequency && !/^D1?$/i.test(feed.frequency)) return [];
  const fetchedDay = vnDateFromUnix(Math.floor(feed.fetchedAt / 1000));
  const last = feed.candles.at(-1);
  if (!last || !fetchedDay || !dateOf(last) || dateOf(last) > fetchedDay) return [];
  return closedDaily(feed.candles, feed.fetchedAt);
}

function validBar(bar: Candle): boolean {
  return [bar.open, bar.close, bar.low, bar.high, bar.volume].every(Number.isFinite)
    && bar.low > 0 && bar.low <= Math.min(bar.open, bar.close)
    && bar.high >= Math.max(bar.open, bar.close) && bar.volume >= 0;
}

function matchedWindow(activity: Feed['activity'], days: string[]): number[] | null {
  const cutoff = sessionClose(days.at(-1));
  if (activity?.source !== MATCHED_SOURCE || !Array.isArray(activity.rows)
      || !Number.isFinite(activity.fetchedAt) || activity.fetchedAt < cutoff) return null;

  const requested = new Set(days);
  const values = new Map<string, number>();
  for (const row of activity.rows) {
    if (!row || !requested.has(row.date)) continue;
    const value = row.matchedValue;
    if (values.has(row.date) || value == null || !Number.isFinite(value) || value < 0) return null;
    values.set(row.date, value);
  }
  return values.size === days.length ? days.map(day => values.get(day)!) : null;
}

function valueChange(previousTotal: number, currentTotal: number): ValueChange {
  const previous = previousTotal / WINDOW_DAYS;
  const current = currentTotal / WINDOW_DAYS;
  const changePct = (current / previous - 1) * 100;
  return {previous, current, changePct: previous > 0 && Number.isFinite(changePct) ? changePct : null};
}

function shareChange(previousValue: number, currentValue: number, previousTotal: number, currentTotal: number): ShareChange {
  const previous = 100 * (previousValue / previousTotal);
  const current = 100 * (currentValue / currentTotal);
  return {previous, current, changePp: current - previous};
}

function breadth(values: (number | null)[]): Breadth {
  const valid = values.filter(value => value !== null && Number.isFinite(value));
  return {positive: valid.filter(value => value! > 0).length, count: valid.length};
}

function median(values: number[]): number {
  const ordered = [...values].sort((a, b) => a - b);
  return (ordered[Math.floor((ordered.length - 1) / 2)] + ordered[Math.floor(ordered.length / 2)]) / 2;
}

function aggregateDaily(rows: ObservedMember[]): number[] {
  return Array.from({length: TURNOVER_DAYS}, (_, index) => sum(rows.map(row => row.values[index])));
}

function sectorRow(group: SectorCoverage, accepted: ObservedMember[], market: number[], days: string[]): SectorRotationRow {
  const ranked = [...accepted].sort((a, b) => b.currentValue - a.currentValue || a.symbol.localeCompare(b.symbol));
  const previousValue = sum(ranked.map(member => member.previousValue));
  const currentValue = sum(ranked.map(member => member.currentValue));
  const previousMarket = sum(market.slice(0, WINDOW_DAYS));
  const currentMarket = sum(market.slice(WINDOW_DAYS));
  const share = shareChange(previousValue, currentValue, previousMarket, currentMarket);
  const dailyShare = aggregateDaily(ranked).slice(WINDOW_DAYS).map((value, i) => ({
    date: days[i + WINDOW_DAYS], share: toShare(value, market[i + WINDOW_DAYS]),
  }));
  const persistence = {
    above: dailyShare.filter(day => day.share != null && day.share > share.previous).length,
    observed: dailyShare.filter(day => day.share != null).length,
  };
  const removed = currentValue > 0 ? ranked.slice(0, 2) : [];
  const leaders = removed.map(({symbol, currentValue: value}) => ({symbol, value, share: 100 * (value / currentValue)}));
  const remaining = ranked.slice(removed.length);
  const previousRemoved = sum(removed.map(member => member.previousValue));
  const currentRemoved = sum(removed.map(member => member.currentValue));
  const previousRemaining = sum(remaining.map(member => member.previousValue));
  const currentRemaining = sum(remaining.map(member => member.currentValue));
  // Remove the same symbols from both the sector and the comparison universe.
  const previousResidualMarket = previousMarket - previousRemoved;
  const currentResidualMarket = currentMarket - currentRemoved;
  const excludingLeaders = leaders.length === 2 && remaining.length >= 2
    && canDivide(previousResidualMarket) && canDivide(currentResidualMarket)
    ? shareChange(previousRemaining, currentRemaining, previousResidualMarket, currentResidualMarket)
    : null;

  return {
    id: group.id, name: group.name, count: ranked.length, scopeCount: group.requested,
    members: ranked.map(member => member.symbol),
    memberRows: ranked.map(member => ({
      symbol: member.symbol, previousValue: member.previousValue, currentValue: member.currentValue,
      previousShare: toShare(member.previousValue, previousValue), currentShare: toShare(member.currentValue, currentValue),
      cmf20: member.cmf20, relativeReturnPct: member.relativeReturnPct,
    })),
    share, avgValue: valueChange(previousValue, currentValue), persistence, dailyShare,
    breadth: {
      previous: breadth(ranked.map(member => member.previousCmf)),
      current: breadth(ranked.map(member => member.cmf20)),
    },
    relativeReturnPct: median(ranked.map(member => member.relativeReturnPct)),
    leaders, leaderShare: leaders.length ? sum(leaders.map(leader => leader.share)) : null,
    remainingCount: remaining.length, excludingLeaders,
  };
}

/** Compare two adjacent five-session windows within one exact, fixed scan cohort. */
export function sectorRotation(
  feeds: Record<string, Feed>,
  membership: Record<string, Sector | null | undefined>,
  symbols: readonly string[],
): SectorRotationReport {
  const scope = [...new Set(symbols)].filter(symbol => symbol !== 'VNINDEX' && symbol !== 'VN30');
  const sectorScope = new Map<string, SectorCoverage>();
  const grouped = new Map<string, ObservedMember[]>();
  for (const symbol of scope) {
    const sector = membership[symbol];
    if (!sector) continue;
    const group = sectorScope.get(sector.id) ?? {...sector, requested: 0, matched: 0};
    group.requested++;
    sectorScope.set(sector.id, group);
  }
  const coverage: SectorRotationReport['coverage'] = {
    requested: scope.length, priceAligned: 0, matched: 0, classified: 0, unclassified: 0,
    missingPrice: 0, missingActivity: 0, zeroTurnover: 0, sectors: [...sectorScope.values()],
  };
  const report: SectorRotationReport = {
    status: 'missing-benchmark', windows: null, asOf: null, coverage, sources: [], market: null, sectors: [],
  };
  const benchmark = closedPrices(feeds.VNINDEX).slice(-PRICE_DAYS);
  if (!benchmark.length) return report;
  const calendar = benchmark.map(dateOf);
  report.asOf = calendar.at(-1)!;
  if (benchmark.length < PRICE_DAYS || benchmark.some((bar, i) => !validBar(bar) || !calendar[i]
      || (i > 0 && calendar[i] <= calendar[i - 1]))) return {...report, status: 'insufficient-sessions'};

  const days = calendar.slice(-TURNOVER_DAYS);
  report.windows = {
    previous: {from: days[0], to: days[WINDOW_DAYS - 1]},
    current: {from: days[WINDOW_DAYS], to: days.at(-1)!},
  };
  const priorPriceIndex = PRICE_DAYS - WINDOW_DAYS - 1;
  const benchmarkGrowth = benchmark.at(-1)!.close / benchmark[priorPriceIndex].close;
  const accepted: ObservedMember[] = [];
  for (const symbol of scope) {
    const feed = feeds[symbol];
    const allBars = closedPrices(feed);
    const end = sessionIndex(allBars, report.asOf);
    const bars = end >= PRICE_DAYS - 1 ? allBars.slice(end - PRICE_DAYS + 1, end + 1) : [];
    if (bars.length !== PRICE_DAYS || bars.some((bar, i) => dateOf(bar) !== calendar[i] || !validBar(bar))) {
      coverage.missingPrice++;
      continue;
    }
    coverage.priceAligned++;
    const values = matchedWindow(feed?.activity, days);
    if (!values) {
      coverage.missingActivity++;
      continue;
    }
    const previousValue = sum(values.slice(0, WINDOW_DAYS));
    const currentValue = sum(values.slice(WINDOW_DAYS));
    if (previousValue === 0 && currentValue === 0) {
      coverage.zeroTurnover++;
      continue;
    }
    const member: ObservedMember = {
      symbol, values, previousValue, currentValue,
      previousCmf: cmf(bars.slice(0, CMF_DAYS), CMF_DAYS),
      cmf20: cmf(bars, CMF_DAYS),
      relativeReturnPct: 100 * (bars.at(-1)!.close / bars[priorPriceIndex].close / benchmarkGrowth - 1),
    };
    accepted.push(member);
    const sector = membership[symbol];
    if (sector) {
      const group = grouped.get(sector.id) ?? [];
      group.push(member);
      grouped.set(sector.id, group);
      sectorScope.get(sector.id)!.matched++;
      coverage.classified++;
    } else {
      coverage.unclassified++;
    }
  }

  coverage.matched = accepted.length;
  if (!accepted.length) return {...report, status: 'no-cohort'};
  report.sources = [MATCHED_SOURCE];
  const market = aggregateDaily(accepted);
  const previousTotal = sum(market.slice(0, WINDOW_DAYS));
  const currentTotal = sum(market.slice(WINDOW_DAYS));
  if (!Number.isFinite(previousTotal) || !Number.isFinite(currentTotal)) return {...report, status: 'no-turnover'};
  report.market = valueChange(previousTotal, currentTotal);
  if (!canDivide(previousTotal) || !canDivide(currentTotal)) return {...report, status: 'no-turnover'};

  report.status = 'ready';
  report.sectors = [...grouped].map(([id, members]) => sectorRow(sectorScope.get(id)!, members, market, days))
    .sort((a, b) => b.share.changePp - a.share.changePp || b.share.current - a.share.current || a.name.localeCompare(b.name));
  return report;
}
