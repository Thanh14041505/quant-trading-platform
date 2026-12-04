import type {Feed} from '../model';
import {closedDaily} from '../money-flow/pack';
import {sessionIndex, vnDateFromUnix} from '../quant/dates';
import type {Candle} from '../quant/types';

const SHORT_SESSIONS = 11;
const LONG_SESSIONS = 21;
const MIN_COHORT = 3;
const MIN_GROUP = 2;
const EPSILON = 1e-12;

type Mode = 'live' | 'demo';
type CalendarSource = 'VNINDEX' | 'scan-mode';
type Status = 'ready' | 'missing-calendar' | 'ambiguous-calendar' | 'insufficient-cohort';
export type ScanRelativePeriod = 5 | 10 | 20;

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
  /** Peer count for the original shared 11-session RS5/RS10 cohort. */
  peers: number;
  horizons: Record<5 | 10, ScanRelativeHorizon> & {20?: ScanRelativeHorizon & {peers: number}};
}

export interface ScanRelativeCoverage {
  status: Status;
  calendarSource: CalendarSource | null;
  sessions: string[];
  requested: number;
  count: number;
  calendarSupport: number | null;
  eligibleSymbols: string[];
  excludedSymbols: string[];
}

export interface ScanRelativeReport {
  status: Status;
  calendarSource: CalendarSource | null;
  mode: Mode | null;
  sessions: string[];
  asOf: string | null;
  requested: number;
  count: number;
  calendarSupport: number | null;
  excludedSymbols: string[];
  rows: Record<string, ScanRelativeRow>;
  horizonCoverage: Record<ScanRelativePeriod, ScanRelativeCoverage>;
}

interface ClosedFeed {mode: Mode; bars: Candle[]}
interface Calendar {mode: Mode; sessions: string[]}
interface CalendarVote extends Calendar {count: number}
interface CalendarChoice {
  calendar: Calendar | null;
  source: CalendarSource | null;
  support: number | null;
  failure: 'missing-calendar' | 'ambiguous-calendar';
}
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

function sessionEnd(feed: ClosedFeed, lastSession?: string): number {
  const end = feed.bars.length - 1;
  return !lastSession || sessionOf(feed.bars[end]?.time ?? 0) === lastSession
    ? end : sessionIndex(feed.bars,lastSession);
}

function validSessions(bars: Candle[]): string[] | null {
  const sessions = bars.map(bar => sessionOf(bar.time));
  return sessions.every((session, index) => session && (index === 0 || session > sessions[index - 1]))
    ? sessions : null;
}

function validCloses(candles: Candle[]): number[] | null {
  const closes = candles.map(bar => bar.close);
  return closes.every(close => Number.isFinite(close) && close > 0) ? closes : null;
}

function sameTail(sessions: string[], anchor: Calendar | undefined): boolean {
  return !anchor || anchor.sessions.every((day,index) => day === sessions[sessions.length - anchor.sessions.length + index]);
}

function matchingBars(feed: ClosedFeed | null, calendar: Calendar): Candle[] | null {
  if (feed?.mode !== calendar.mode) return null;
  const end = sessionEnd(feed,calendar.sessions.at(-1));
  const start = end - calendar.sessions.length + 1;
  if (start < 0) return null;
  const window = feed.bars.slice(start,end + 1);
  return window.every((bar, index) => sessionOf(bar.time) === calendar.sessions[index])
    ? window : null;
}

function matchingCloses(feed: ClosedFeed | null, calendar: Calendar): number[] | null {
  const bars = matchingBars(feed, calendar);
  return bars && validCloses(bars);
}

function chooseCalendar(
  feeds: (ClosedFeed | null)[], index: ClosedFeed | null, sessionCount: number, anchor?: Calendar,
): CalendarChoice {
  const lastSession = anchor?.sessions.at(-1);
  if (index && (!anchor || index.mode === anchor.mode)) {
    const end = sessionEnd(index,lastSession);
    const start = end - sessionCount + 1;
    const sessions = start >= 0 ? validSessions(index.bars.slice(start,end + 1)) : null;
    if (sessions && sameTail(sessions,anchor)) {
      return {calendar: {mode:index.mode,sessions},source:'VNINDEX',support:null,failure:'missing-calendar'};
    }
  }

  const counts = new Map<string, CalendarVote>();
  for (const feed of feeds) {
    if (!feed || (anchor && feed.mode !== anchor.mode)) continue;
    const end = sessionEnd(feed,lastSession);
    const start = end - sessionCount + 1;
    if (start < 0) continue;
    const window = feed.bars.slice(start,end + 1);
    if (!validCloses(window)) continue;
    const sessions = validSessions(window);
    if (!sessions || !sameTail(sessions,anchor)) continue;
    const key = [feed.mode, ...sessions].join('|');
    const vote = counts.get(key) ?? {mode: feed.mode, sessions, count: 0};
    vote.count++;
    counts.set(key, vote);
  }
  const [first, second] = [...counts.values()].sort((a,b) =>
    b.count - a.count || b.sessions.at(-1)!.localeCompare(a.sessions.at(-1)!));
  const support = first?.count ?? 0;
  const unavailable: CalendarChoice = {calendar:null,source:null,support,failure:'missing-calendar'};
  if (!first || support < MIN_COHORT) return unavailable;
  // A tie prefers the latest end date, but two distinct calendars ending together remain unresolved.
  if (second?.count === support && second.sessions.at(-1) === first.sessions.at(-1)) {
    return {...unavailable,failure:'ambiguous-calendar'};
  }
  return {calendar:first,source:'scan-mode',support,failure:'missing-calendar'};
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

function cohortFor(scope: string[], feeds: (ClosedFeed | null)[], calendar: Calendar | null): Member[] {
  if (!calendar) return [];
  const members: Member[] = [];
  scope.forEach((symbol, index) => {
    const closes = matchingCloses(feeds[index],calendar);
    if (closes) members.push({symbol,closes});
  });
  return members;
}

function coverage(
  scope: string[], horizon: ScanRelativePeriod, choice: CalendarChoice, members: Member[], minimum: number,
): ScanRelativeCoverage {
  const eligible = new Set(members.map(member=>member.symbol));
  return {
    status: !choice.calendar ? choice.failure : members.length >= minimum ? 'ready' : 'insufficient-cohort',
    calendarSource: choice.source,
    sessions: choice.calendar?.sessions.slice(-(horizon + 1)) ?? [],
    requested: scope.length,
    count: members.length,
    calendarSupport: choice.support,
    eligibleSymbols: [...eligible],
    excludedSymbols: scope.filter(symbol=>!eligible.has(symbol)),
  };
}

function readCohort(sessions: string[], horizon: ScanRelativePeriod, members: Member[]): ScanRelativeHorizon[] {
  const start = sessions.length - horizon - 1;
  const growth = members.map(({closes}) => closes.slice(start).map(close => close / closes[start]));
  const total = Array.from({length:horizon + 1},(_,i)=>growth.reduce((sum,values)=>sum + values[i],0));
  return growth.map(own=>horizonRead(sessions,start,own,own.map((value,i)=>(total[i] - value) / (members.length - 1))));
}

function assembleReport(
  scope: string[], feeds: (ClosedFeed | null)[], short: CalendarChoice, long: CalendarChoice, minimum: number,
): ScanRelativeReport {
  const shortMembers = cohortFor(scope,feeds,short.calendar);
  const longMembers = cohortFor(scope,feeds,long.calendar);
  const week = coverage(scope,5,short,shortMembers,minimum);
  const fortnight = coverage(scope,10,short,shortMembers,minimum);
  const month = coverage(scope,20,long,longMembers,minimum);
  const rows = new Map<string, ScanRelativeRow>();

  if (fortnight.status === 'ready') {
    const five = readCohort(fortnight.sessions,5,shortMembers);
    const ten = readCohort(fortnight.sessions,10,shortMembers);
    for (let i = 0; i < shortMembers.length; i++) {
      const {symbol} = shortMembers[i];
      rows.set(symbol,{symbol,peers:shortMembers.length - 1,horizons:{5:five[i],10:ten[i]}});
    }
  }
  if (month.status === 'ready') {
    const twenty = readCohort(month.sessions,20,longMembers);
    for (let i = 0; i < longMembers.length; i++) {
      rows.get(longMembers[i].symbol)!.horizons[20] = {...twenty[i],peers:longMembers.length - 1};
    }
  }
  return {
    status:fortnight.status, calendarSource:fortnight.calendarSource, mode:short.calendar?.mode ?? null,
    sessions:fortnight.sessions, asOf:fortnight.sessions.at(-1) ?? null, requested:scope.length, count:fortnight.count,
    calendarSupport:fortnight.calendarSupport, excludedSymbols:fortnight.excludedSymbols, rows:Object.fromEntries(rows),
    horizonCoverage:{5:week,10:fortnight,20:month},
  };
}

function studyScope(symbols: readonly string[]): string[] {
  return [...new Set(symbols)].filter(symbol=>symbol !== 'VNINDEX' && symbol !== 'VN30');
}

/** Same last closed session across horizons, with independent eligibility for each window. */
export function closedScanWindows(
  feeds: Record<string, Feed>, symbols: readonly string[], periods: readonly number[], mode: Mode,
) {
  const scope = studyScope(symbols);
  const inMode = (feed: Feed | undefined) => {
    const daily = dailyFeed(feed);
    return daily?.mode === mode ? daily : null;
  };
  const members = scope.map(symbol => inMode(feeds[symbol]));
  const index = inMode(feeds.VNINDEX);
  let anchor: Calendar | undefined;
  return [...new Set(periods)].sort((a,b)=>a-b).map(period => {
    const choice = chooseCalendar(members,index,period + 1,anchor);
    const {calendar} = choice;
    if (calendar) anchor = calendar;
    const bars = new Map<string, Candle[]>();
    if (calendar) scope.forEach((symbol,i) => {
      const window = matchingBars(members[i],calendar);
      if (window && validCloses(window)) bars.set(symbol,window);
    });
    return {period,scope,days:calendar?.sessions ?? [],calendarSource:choice.source,bars};
  });
}

/**
 * Each horizon begins an equal-weight buy-and-hold basket excluding the focal stock.
 * RS5 and RS10 retain the same 11-session cohort. RS20 uses its own exact longer window.
 */
export function scanRelative(feeds: Record<string, Feed>, symbols: readonly string[]): ScanRelativeReport {
  const scope = studyScope(symbols);
  const scanFeeds = scope.map(symbol=>dailyFeed(feeds[symbol]));
  const index = dailyFeed(feeds.VNINDEX);
  const short = chooseCalendar(scanFeeds,index,SHORT_SESSIONS);
  const long = short.calendar ? chooseCalendar(scanFeeds,short.source === 'VNINDEX' ? index : null,LONG_SESSIONS,short.calendar)
    : {...short,support:null};
  return assembleReport(scope,scanFeeds,short,long,MIN_COHORT);
}

/** A group such as a sector stays on the exact market calendars, with at least one ex-self peer. */
export function scanRelativeInCalendar(
  feeds: Record<string, Feed>, symbols: readonly string[], reference: ScanRelativeReport,
): ScanRelativeReport {
  const scope = studyScope(symbols);
  const forced = (read: ScanRelativeCoverage, expected: number, anchor?: Calendar): CalendarChoice => {
    const calendar = reference.mode && read.sessions.length === expected && sameTail(read.sessions,anchor)
      ? {mode:reference.mode,sessions:read.sessions} : null;
    return {
      calendar, source:calendar ? read.calendarSource : null, support:null,
      failure:read.status === 'ambiguous-calendar' ? 'ambiguous-calendar' : 'missing-calendar',
    };
  };
  const short = forced(reference.horizonCoverage[10],SHORT_SESSIONS);
  const long = short.calendar ? forced(reference.horizonCoverage[20],LONG_SESSIONS,short.calendar) : short;
  return assembleReport(scope,scope.map(symbol=>dailyFeed(feeds[symbol])),short,long,MIN_GROUP);
}
