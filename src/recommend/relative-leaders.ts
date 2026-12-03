import {median} from '../hold/engine.mjs';
import type {Feed} from '../model';
import {closedDaily} from '../money-flow/pack';
import {sessionIndex, vnDateFromUnix} from '../quant/dates';
import type {Candle} from '../quant/types';
import {
  scanRelativeInCalendar,
  type ScanRelativeCoverage, type ScanRelativeHorizon, type ScanRelativePeriod, type ScanRelativeReport,
} from '../workspace/scan-relative';

const PERIODS = [5, 10, 20] as const;
const LIMIT = 10;
const BASELINE_DAYS = 20;
const MIN_TRADE_FRACTION = 0.8;
const MIN_SECTOR_MEMBERS = 3;
const MATCHED_SOURCE = 'VNDirect stock_prices';

interface Sector {id: string; name: string}
interface Comparison {read: ScanRelativeHorizon; peers: number}
type Comparisons = Partial<Record<ScanRelativePeriod, Comparison>>;
type LiquidityBasis = 'MATCHED' | 'ESTIMATED';
type VolumeContext = 'LOW' | 'NORMAL' | 'HIGH';
type ActivityRow = NonNullable<Feed['activity']>['rows'][number];

export interface RelativeLeaderOptions {
  period: ScanRelativePeriod;
  sectorId?: string | null;
  minimumValue: number;
  liquidityFilter?: 'ALL' | LiquidityBasis;
  applyFloor?: boolean;
  volumeFilter?: 'ALL' | VolumeContext;
}

export interface RelativeLeaderLiquidity {
  basis: LiquidityBasis | null;
  medianValue: number | null;
  previousMedianValue: number | null;
  ratio: number | null;
  tradedDays: number | null;
  requiredTradedDays: number;
  sessions: number;
  passingFloor: boolean;
  context: 'UNAVAILABLE' | 'THIN' | 'BELOW_FLOOR' | 'PASS';
  volumeMedian: number | null;
  previousVolumeMedian: number | null;
  volumeRatio: number | null;
  volumeBasis: 'MATCHED' | 'D1' | null;
  volumeContext: VolumeContext | 'UNAVAILABLE';
}

export interface RelativeLeaderRow {
  rank: number;
  symbol: string;
  sector: Sector | null;
  market: Comparison | null;
  industry: Comparison | null;
  marketHorizons: Comparisons;
  industryHorizons: Comparisons;
  liquidity: RelativeLeaderLiquidity;
  aboveBenchmark: boolean;
}

export interface RelativeLeaderReport {
  period: ScanRelativePeriod;
  asOf: string | null;
  sessions: string[];
  calendarSource: ScanRelativeCoverage['calendarSource'];
  comparison: 'SCAN' | 'SECTOR';
  sectorId: string | null;
  sectorName: string | null;
  status: ScanRelativeCoverage['status'] | 'unknown-sector';
  coverage: {requested: number; priceEligible: number; ranked: number; passingFilter: number; missingLiquidity: number};
  sectors: (Sector & {requested: number})[];
  rows: RelativeLeaderRow[];
}

function nonnegative(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function complete<T>(rows: readonly T[], read: (row: T) => number | null | undefined): number[] | null {
  if (!rows.length) return null;
  const values = rows.map(read);
  return values.every(nonnegative) ? values : null;
}

function matchedRows(activity: Feed['activity'], days: readonly string[]): Map<string, ActivityRow | null> {
  const found = new Map<string, ActivityRow | null>();
  if (activity?.source !== MATCHED_SOURCE || !Array.isArray(activity.rows)
    || !Number.isFinite(activity.fetchedAt) || activity.fetchedAt < Date.parse(`${days.at(-1)}T16:00:00+07:00`)) {
    return found;
  }
  const needed = new Set(days);
  for (const row of activity.rows) {
    if (needed.has(row.date)) found.set(row.date, found.has(row.date) ? null : row);
  }
  return found;
}

function matchedMetric(row: ActivityRow | null | undefined, field: 'matchedValue' | 'matchedVolume'): number | null {
  if (!row) return null;
  const {matchedValue, matchedVolume} = row;
  if (nonnegative(matchedValue) && nonnegative(matchedVolume) && (matchedValue === 0) !== (matchedVolume === 0)) return null;
  return row[field];
}

function barDay(bar: Candle): string {
  return Number.isFinite(bar.time) && bar.time > 0 && bar.time < 8.64e12 - 25_200
    ? vnDateFromUnix(bar.time) : '';
}

function measuredMedian(values: number[] | null): number | null {
  const value = values && median(values);
  return nonnegative(value) ? value : null;
}

function measuredRatio(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null || previous <= 0) return null;
  const ratio = current / previous;
  return Number.isFinite(ratio) ? ratio : null;
}

function d1Value(bar: Candle): number | null {
  return nonnegative(bar.close) && bar.close > 0 && nonnegative(bar.volume)
    ? bar.close * bar.volume : null;
}

function liquidity(feed: Feed, sessions: string[], minimumValue: number): RelativeLeaderLiquidity {
  // The first close is a return anchor. The following sessions supply the liquidity measurement.
  const currentDays = sessions.slice(1);
  const bars = closedDaily(feed.candles, feed.fetchedAt);
  const after = sessionIndex(bars, sessions.at(-1)!) + 1;
  const start = after - currentDays.length;
  const aligned = start >= 1 && barDay(bars[start - 1]) === sessions[0]
    && currentDays.every((date, i) => barDay(bars[start + i]) === date);
  const current = aligned ? bars.slice(start, after) : [];
  const previousCandidate = aligned && start >= BASELINE_DAYS ? bars.slice(start - BASELINE_DAYS, start) : [];
  const priorDays = previousCandidate.map(barDay);
  const priorAligned = priorDays.every((date, i) => date && date < currentDays[0] && (i === 0 || date > priorDays[i - 1]));
  const previous = priorAligned ? previousCandidate : [];
  const previousDays = priorAligned ? priorDays : [];
  const activity = matchedRows(feed.activity, [...previousDays, ...currentDays]);
  const live = !/DEMO/i.test(feed.source);
  const matchedCurrent = aligned && live ? complete(currentDays, date => matchedMetric(activity.get(date), 'matchedValue')) : null;
  const cash = matchedCurrent ?? complete(current, d1Value);
  const previousCash = matchedCurrent
    ? complete(previousDays, date => matchedMetric(activity.get(date), 'matchedValue')) : complete(previous, d1Value);
  const medianValue = measuredMedian(cash);
  const previousMedianValue = measuredMedian(previousCash);
  const tradedDays = cash?.filter(value => value > 0).length ?? null;
  const requiredTradedDays = Math.ceil(currentDays.length * MIN_TRADE_FRACTION);
  const context = medianValue === null || tradedDays === null ? 'UNAVAILABLE'
    : tradedDays < requiredTradedDays ? 'THIN' : medianValue < minimumValue ? 'BELOW_FLOOR' : 'PASS';

  const matchedVolume = aligned && live ? complete(currentDays, date => matchedMetric(activity.get(date), 'matchedVolume')) : null;
  const priorMatchedVolume = matchedVolume ? complete(previousDays, date => matchedMetric(activity.get(date), 'matchedVolume')) : null;
  const useMatchedVolume = !!matchedVolume && !!priorMatchedVolume;
  const volume = useMatchedVolume ? matchedVolume : complete(current, bar => bar.volume);
  const previousVolume = useMatchedVolume ? priorMatchedVolume : complete(previous, bar => bar.volume);
  const volumeMedian = measuredMedian(volume);
  const previousVolumeMedian = measuredMedian(previousVolume);
  const volumeRatio = measuredRatio(volumeMedian, previousVolumeMedian);

  return {
    basis: matchedCurrent ? 'MATCHED' : cash ? 'ESTIMATED' : null,
    medianValue, previousMedianValue, ratio: measuredRatio(medianValue, previousMedianValue),
    tradedDays, requiredTradedDays, sessions: currentDays.length, passingFloor: context === 'PASS', context,
    volumeMedian, previousVolumeMedian, volumeRatio,
    volumeBasis: useMatchedVolume ? 'MATCHED' : volume ? 'D1' : null,
    volumeContext: volumeRatio === null ? 'UNAVAILABLE' : volumeRatio < 0.8 ? 'LOW' : volumeRatio < 1.3 ? 'NORMAL' : 'HIGH',
  };
}

function comparisons(report: ScanRelativeReport | undefined, symbol: string): Comparisons {
  const result: Comparisons = {};
  const row = report?.rows[symbol];
  if (!row) return result;
  for (const period of PERIODS) {
    const read = row.horizons[period];
    const peers = period === 20 ? row.horizons[20]?.peers : row.peers;
    if (read && peers && Number.isFinite(read.excessPp)) result[period] = {read, peers};
  }
  return result;
}

function bySymbol(a: string, b: string): number {
  return a.localeCompare(b, 'en');
}

export function relativeLeaderReport(
  feeds: Record<string, Feed>,
  scope: readonly string[],
  scan: ScanRelativeReport,
  membership: Record<string, Sector | null | undefined>,
  {period, sectorId: requestedSector, minimumValue, liquidityFilter = 'ALL', applyFloor = false, volumeFilter = 'ALL'}: RelativeLeaderOptions,
): RelativeLeaderReport {
  const sectorId = requestedSector?.trim() || null;
  const floor = nonnegative(minimumValue) ? minimumValue : 0;
  const symbols = [...new Set(scope.map(symbol => symbol.trim().toUpperCase()))]
    .filter(symbol => symbol && symbol !== 'VNINDEX' && symbol !== 'VN30');
  const groups = new Map<string, {sector: Sector; symbols: string[]}>();
  for (const symbol of symbols) {
    const sector = membership[symbol];
    if (!sector) continue;
    const group = groups.get(sector.id);
    if (group) group.symbols.push(symbol);
    else groups.set(sector.id, {sector, symbols: [symbol]});
  }
  const selected = sectorId === null ? null : groups.get(sectorId);
  const inScope = sectorId === null ? symbols : selected?.symbols ?? [];
  const sectorReports = new Map<string, ScanRelativeReport>();
  function industryReport(id: string): ScanRelativeReport {
    const stored = sectorReports.get(id);
    if (stored) return stored;
    const report = scanRelativeInCalendar(feeds, groups.get(id)?.symbols ?? [], scan);
    sectorReports.set(id, report);
    return report;
  }

  const reference = scan.horizonCoverage[period];
  const coverage = selected ? industryReport(selected.sector.id).horizonCoverage[period] : reference;
  const eligible = new Set(coverage.eligibleSymbols);
  const priceEligible = inScope.filter(symbol => eligible.has(symbol)).length;
  const status = sectorId !== null && !selected ? 'unknown-sector'
    : reference.status !== 'ready' ? reference.status
      : selected && coverage.count < MIN_SECTOR_MEMBERS ? 'insufficient-cohort' : coverage.status;
  const candidates = status === 'ready' ? inScope.flatMap(symbol => {
    const sector = membership[symbol] ?? null;
    const marketHorizons = comparisons(scan, symbol);
    const industryHorizons = comparisons(sector ? industryReport(sector.id) : undefined, symbol);
    const market = marketHorizons[period] ?? null;
    const industry = industryHorizons[period] ?? null;
    const excess = (selected ? industry : market)?.read.excessPp;
    if (!eligible.has(symbol) || excess === undefined || !feeds[symbol]) return [];
    // A fixed precision makes ties stable despite accumulation order at machine precision.
    const priceScore = Math.round(excess * 1e10) / 1e10;
    return [{symbol, sector, market, industry, marketHorizons, industryHorizons, priceScore,
      liquidity: liquidity(feeds[symbol], reference.sessions, floor),
      aboveBenchmark: priceScore > 0}];
  }) : [];
  candidates.sort((a, b) => b.priceScore - a.priceScore || bySymbol(a.symbol, b.symbol));

  let rank = 0;
  const ranked = candidates.map(({priceScore, ...row}, index) => {
    if (index === 0 || priceScore !== candidates[index - 1].priceScore) rank = index + 1;
    return {rank, ...row};
  });
  const filtered = ranked.filter(row => (liquidityFilter === 'ALL' || row.liquidity.basis === liquidityFilter)
    && (!applyFloor || row.liquidity.passingFloor)
    && (volumeFilter === 'ALL' || row.liquidity.volumeContext === volumeFilter));
  return {
    period, asOf: reference.sessions.at(-1) ?? null, sessions: reference.sessions,
    calendarSource: reference.calendarSource, comparison: sectorId === null ? 'SCAN' : 'SECTOR',
    sectorId, sectorName: selected?.sector.name ?? null, status,
    coverage: {requested: inScope.length, priceEligible, ranked: ranked.length, passingFilter: filtered.length,
      missingLiquidity: ranked.filter(row => row.liquidity.basis === null).length},
    sectors: [...groups.values()].map(({sector, symbols}) => ({...sector, requested: symbols.length}))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi') || bySymbol(a.id, b.id)),
    rows: filtered.slice(0, LIMIT),
  };
}
