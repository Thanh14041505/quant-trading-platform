import type {Feed} from '../model';
import {closedDaily} from '../money-flow/pack';
import {sessionIndex, vnDateFromUnix} from '../quant/dates';
import type {Candle} from '../quant/types';

const SESSION_COUNT = 11;
const MIN_COHORT = 3;
const EPSILON = 1e-12;
const HORIZONS = [5, 10] as const;

type Mode = 'live' | 'demo';
type Horizon = typeof HORIZONS[number];

export interface ScanRelativeHorizon {
  from: string;
  to: string;
  stockReturnPct: number;
  universeReturnPct: number;
  excessPp: number;
  beatingDays: number;
  downDays: {
    count: number;
    nonNegative: number;
    beating: number;
    stockReturnPct: number | null;
    universeReturnPct: number | null;
    excessPp: number | null;
  };
}

export interface ScanRelativeRow {
  symbol: string;
  peers: number;
  horizons: Record<Horizon, ScanRelativeHorizon>;
}

export interface ScanRelativeReport {
  status: 'ready' | 'missing-calendar' | 'ambiguous-calendar' | 'insufficient-cohort';
  calendarSource: 'VNINDEX' | 'scan-mode' | null;
  sessions: string[];
  asOf: string | null;
  requested: number;
  count: number;
  calendarSupport: number | null;
  excludedSymbols: string[];
  rows: Record<string, ScanRelativeRow>;
}

interface ClosedFeed {mode: Mode; bars: Candle[]}
interface Calendar {mode: Mode; sessions: string[]}
interface CalendarVote extends Calendar {count: number}
interface Member {symbol: string; closes: number[]}

function sessionOf(time: number): string {
  return Number.isFinite(time) && time > 0 && time < 8.64e12 - 25_200 ? vnDateFromUnix(time) : '';
}

function dailyFeed(feed: Feed | undefined): ClosedFeed | null {
  if (!feed || typeof feed.source !== 'string' || !Array.isArray(feed.candles)
      || (feed.frequency && !/^(?:D1?|1D)$/i.test(feed.frequency))) return null;
  const last = feed.candles.at(-1);
  const lastDay = last && sessionOf(last.time);
  const fetchedDay = sessionOf(feed.fetchedAt / 1_000);
  if (!lastDay || !fetchedDay || lastDay > fetchedDay) return null;
  return {mode: /DEMO/i.test(feed.source) ? 'demo' : 'live', bars: closedDaily(feed.candles, feed.fetchedAt)};
}

function latestSessions(feed: ClosedFeed): string[] | null {
  if (feed.bars.length < SESSION_COUNT) return null;
  const sessions = feed.bars.slice(-SESSION_COUNT).map(bar => sessionOf(bar.time));
  return sessions.every((session, index) => session && (index === 0 || session > sessions[index - 1]))
    ? sessions : null;
}

function validCloses(candles: Candle[]): number[] | null {
  const closes = candles.map(bar => bar.close);
  return closes.length === SESSION_COUNT && closes.every(close => Number.isFinite(close) && close > 0)
    ? closes : null;
}

function matchingCloses(feed: ClosedFeed | null, calendar: Calendar): number[] | null {
  if (feed?.mode !== calendar.mode) return null;
  const lastSession = calendar.sessions.at(-1)!;
  const end = sessionOf(feed.bars.at(-1)?.time ?? 0) === lastSession
    ? feed.bars.length - 1 : sessionIndex(feed.bars, lastSession);
  if (end < SESSION_COUNT - 1) return null;
  const window = feed.bars.slice(end - SESSION_COUNT + 1, end + 1);
  return window.every((bar, index) => sessionOf(bar.time) === calendar.sessions[index])
    ? validCloses(window) : null;
}

function modalCalendars(feeds: (ClosedFeed | null)[]): CalendarVote[] {
  const counts = new Map<string, CalendarVote>();
  for (const feed of feeds) {
    if (!feed || !validCloses(feed.bars.slice(-SESSION_COUNT))) continue;
    const sessions = latestSessions(feed);
    if (!sessions) continue;
    const key = [feed.mode, ...sessions].join('|');
    const vote = counts.get(key) ?? {mode: feed.mode, sessions, count: 0};
    vote.count++;
    counts.set(key, vote);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || b.sessions.at(-1)!.localeCompare(a.sessions.at(-1)!));
}

function horizonRead(
  sessions: string[], start: number, growth: number[], peerGrowth: number[],
): ScanRelativeHorizon {
  let beatingDays = 0;
  let count = 0, nonNegative = 0, beating = 0;
  let stockCompound = 1, universeCompound = 1;

  for (let i = 1; i < growth.length; i++) {
    const stockDay = growth[i] / growth[i - 1];
    const benchmarkDay = peerGrowth[i] / peerGrowth[i - 1];
    const outperformed = stockDay > benchmarkDay + EPSILON;
    if (outperformed) beatingDays++;
    if (benchmarkDay < 1 - EPSILON) {
      count++;
      if (stockDay >= 1 - EPSILON) nonNegative++;
      if (outperformed) beating++;
      stockCompound *= stockDay;
      universeCompound *= benchmarkDay;
    }
  }

  const stockReturnPct = 100 * (growth.at(-1)! - 1);
  const universeReturnPct = 100 * (peerGrowth.at(-1)! - 1);
  return {
    from: sessions[start], to: sessions.at(-1)!,
    stockReturnPct, universeReturnPct, excessPp: stockReturnPct - universeReturnPct, beatingDays,
    downDays: {
      count, nonNegative, beating,
      stockReturnPct: count ? 100 * (stockCompound - 1) : null,
      universeReturnPct: count ? 100 * (universeCompound - 1) : null,
      excessPp: count ? 100 * (stockCompound - universeCompound) : null,
    },
  };
}

/**
 * Relative to equal initial holdings in the exact closed scan cohort. Each
 * horizon starts a new buy-and-hold basket, excluding the symbol being scored.
 */
export function scanRelative(feeds: Record<string, Feed>, symbols: readonly string[]): ScanRelativeReport {
  const scope = [...new Set(symbols)].filter(symbol => symbol !== 'VNINDEX' && symbol !== 'VN30');
  const report: ScanRelativeReport = {
    status: 'missing-calendar', calendarSource: null, sessions: [], asOf: null,
    requested: scope.length, count: 0, calendarSupport: null, excludedSymbols: scope, rows: {},
  };
  const scanFeeds = scope.map(symbol => dailyFeed(feeds[symbol]));
  const index = dailyFeed(feeds.VNINDEX);
  const indexSessions = index && latestSessions(index);
  let calendar: Calendar;
  if (index && indexSessions) {
    calendar = {mode: index.mode, sessions: indexSessions};
    report.calendarSource = 'VNINDEX';
  } else {
    const [first, second] = modalCalendars(scanFeeds);
    report.calendarSupport = first?.count ?? 0;
    if (!first || first.count < MIN_COHORT) return report;
    // Prefer the latest end date when equal support establishes two dates.
    // Conflicting calendars ending on that same date are unresolved.
    if (second?.count === first.count && second.sessions.at(-1) === first.sessions.at(-1)) {
      return {...report, status: 'ambiguous-calendar'};
    }
    calendar = first;
    report.calendarSource = 'scan-mode';
  }

  report.sessions = calendar.sessions;
  report.asOf = calendar.sessions.at(-1)!;
  const cohort: Member[] = [];
  const excludedSymbols: string[] = [];
  scope.forEach((symbol, index) => {
    const closes = matchingCloses(scanFeeds[index], calendar);
    if (closes) cohort.push({symbol, closes});
    else excludedSymbols.push(symbol);
  });
  report.count = cohort.length;
  report.excludedSymbols = excludedSymbols;
  if (cohort.length < MIN_COHORT) return {...report, status: 'insufficient-cohort'};

  const rows: ScanRelativeRow[] = cohort.map(({symbol}) => ({
    symbol, peers: cohort.length - 1, horizons: {} as Record<Horizon, ScanRelativeHorizon>,
  }));
  for (const horizon of HORIZONS) {
    const start = SESSION_COUNT - horizon - 1;
    const growth = cohort.map(({closes}) => closes.slice(start).map(close => close / closes[start]));
    const total = Array.from({length: horizon + 1}, (_, i) => growth.reduce((sum, values) => sum + values[i], 0));

    rows.forEach((row, index) => {
      const own = growth[index];
      const peers = own.map((value, i) => (total[i] - value) / row.peers);
      row.horizons[horizon] = horizonRead(calendar.sessions, start, own, peers);
    });
  }
  report.rows = Object.fromEntries(rows.map(row => [row.symbol, row]));
  return {...report, status: 'ready'};
}
