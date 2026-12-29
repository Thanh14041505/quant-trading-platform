import {CLOSE_HOUR_ICT} from '../session-clock.mjs';
import type {Feed} from '../model';
import type {Candle} from '../quant/types';

export const FLOW_PERSISTENCE_PERIODS = [5,10,20] as const;
export type FlowPersistencePeriod = typeof FLOW_PERSISTENCE_PERIODS[number];
export type FlowPersistenceStage = 'PERSISTENT' | 'NEW' | 'INCONSISTENT' | 'DISTRIBUTION' | 'FLAT' | 'MISSING';
export type FlowPersistenceReason = 'REPEATED_DEMAND' | 'RECENT_DEMAND' | 'REPEATED_SUPPLY' | 'DOMINANT_SESSION' | 'MIXED_WINDOWS' | 'NEUTRAL' | 'INSUFFICIENT_COVERAGE';

export const FLOW_PERSISTENCE_RULES = {
  signal: .10,
  session: .20,
  earlierDemand: .05,
  minWithoutStrongest: .05,
  maxDominance: .55,
  mixedActivity: .30,
  minTraded: {5:4,10:8,20:16},
  evidence5: 3,
  evidence10: 5,
} as const;

export interface FlowPersistenceWindow {
  from: string | null;
  to: string | null;
  expected: FlowPersistencePeriod;
  covered: number;
  traded: number;
  score: number | null;
  signedValue: number | null;
  turnover: number | null;
  positive: number;
  negative: number;
  absoluteScore: number | null;
  dominantShare: number | null;
  dominantDay: string | null;
  withoutDominantScore: number | null;
  positiveDominantShare: number | null;
  negativeDominantShare: number | null;
  withoutLargestPositiveScore: number | null;
  withoutLargestNegativeScore: number | null;
}

export interface FlowPersistence {
  asOf: string | null;
  basis: 'CLOSE_X_VOLUME';
  stage: FlowPersistenceStage;
  reason: FlowPersistenceReason;
  direction: 'DEMAND' | 'SUPPLY' | 'MIXED' | 'NEUTRAL' | 'UNKNOWN';
  evidence: 'REPEATED' | 'RECENT' | 'LIMITED' | 'ABSENT';
  windows: Record<FlowPersistencePeriod, FlowPersistenceWindow>;
  prior5: FlowPersistenceWindow;
  prior10: FlowPersistenceWindow;
  upDown10: {up: number; down: number; flat: number; upShare: number | null; ratio: number | null} | null;
}

interface Session {
  day: string;
  key: number;
}

interface Observation {
  day: string;
  close: number;
  turnover: number;
  location: number;
  signed: number;
}

const DAY = 86_400;
const VN_OFFSET = 7 * 3_600;
const CLOSE_HOUR = CLOSE_HOUR_ICT * 3_600;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function closedSessions(sessions: readonly string[], clock: number): Session[] {
  if (!Number.isFinite(clock)) return [];
  const cutoff = Math.floor((clock / 1_000 + VN_OFFSET - CLOSE_HOUR) / DAY);
  const parsed = sessions.map(day => {
    const stamp = datePattern.test(day) ? Date.parse(`${day}T00:00:00Z`) : NaN;
    return {day, key:Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0,10) === day ? stamp / (DAY * 1_000) : NaN};
  }).filter(session => !Number.isFinite(session.key) || session.key <= cutoff);
  if (parsed.some((session,i) => !Number.isFinite(session.key) || i > 0 && session.key <= parsed[i-1].key)) return [];
  return parsed.slice(-21);
}

function usableBar(bar: Candle): boolean {
  return [bar.low,bar.high,bar.close,bar.volume].every(Number.isFinite) &&
    bar.low > 0 && bar.volume >= 0 && bar.low <= bar.close && bar.close <= bar.high && Number.isFinite(bar.close * bar.volume);
}

function observations(feed: Feed | undefined, sessions: Session[], clock: number) {
  const bars = new Map<number,Candle|null>();
  if (!feed || !Array.isArray(feed.candles) || !Number.isFinite(feed.fetchedAt) ||
    (feed.frequency && !/^(?:D1?|1D)$/i.test(feed.frequency))) return bars;
  const known = Math.min(clock,feed.fetchedAt) / 1_000 + VN_OFFSET;
  const wanted = new Set(sessions.filter(session => session.key * DAY + CLOSE_HOUR <= known).map(session => session.key));
  for (const bar of feed.candles) {
    const key = Math.floor((bar.time + VN_OFFSET) / DAY);
    if (wanted.has(key)) bars.set(key,bars.has(key) || !usableBar(bar) ? null : bar);
  }
  return bars;
}

function toObservation(day: string, bar: Candle): Observation {
  const turnover = bar.close * bar.volume;
  const location = bar.high > bar.low ? 2 * (bar.close - bar.low) / (bar.high - bar.low) - 1 : 0;
  return {day, close:bar.close, turnover, location, signed:location * turnover};
}

function summarize(sessions: Session[], reads: ReadonlyMap<number,Observation>, expected: FlowPersistencePeriod): FlowPersistenceWindow {
  const observed = sessions.flatMap(session => reads.get(session.key) ?? []);
  const traded = observed.filter(day => day.turnover > 0);
  const turnover = traded.reduce((sum,day) => sum + day.turnover,0);
  const signed = traded.reduce((sum,day) => sum + day.signed,0);
  const strongest = (score: (day: Observation) => number) => traded.reduce<Observation|null>((largest,day) =>
    score(day) > (largest ? score(largest) : 0) ? day : largest,null);
  const largestPositive = strongest(day => day.signed);
  const largestNegative = strongest(day => -day.signed);
  const dominant = strongest(day => Math.abs(day.signed));
  const pos = traded.reduce((sum,day) => sum + Math.max(day.signed,0),0);
  const neg = traded.reduce((sum,day) => sum + Math.max(-day.signed,0),0);
  const complete = observed.length === expected && turnover > 0 && Number.isFinite(turnover);
  const without = (day: Observation|null) => complete && day && turnover > day.turnover
    ? (signed - day.signed) / (turnover - day.turnover) : null;
  return {
    from:sessions[0]?.day ?? null, to:sessions.at(-1)?.day ?? null, expected, covered:observed.length, traded:traded.length,
    score:complete ? signed / turnover : null, signedValue:complete ? signed : null, turnover:complete ? turnover : null,
    positive:traded.filter(day => day.location >= FLOW_PERSISTENCE_RULES.session - 1e-12).length,
    negative:traded.filter(day => day.location <= -FLOW_PERSISTENCE_RULES.session + 1e-12).length,
    absoluteScore:complete ? (pos + neg) / turnover : null,
    dominantShare:complete && dominant ? Math.abs(dominant.signed) / (pos + neg) : null,
    dominantDay:complete ? dominant?.day ?? null : null,
    withoutDominantScore:without(dominant),
    positiveDominantShare:complete && largestPositive ? largestPositive.signed / pos : null,
    negativeDominantShare:complete && largestNegative ? -largestNegative.signed / neg : null,
    withoutLargestPositiveScore:without(largestPositive),
    withoutLargestNegativeScore:without(largestNegative),
  };
}

function upDownTurnover(sessions: Session[], reads: ReadonlyMap<number,Observation>): FlowPersistence['upDown10'] {
  if (sessions.length !== 11) return null;
  const byDay = sessions.map(session => reads.get(session.key));
  if (!byDay.every(day => day !== undefined)) return null;
  let up = 0, down = 0, flat = 0;
  for (let i = 1; i < byDay.length; i++) {
    const {turnover,close} = byDay[i];
    const change = close - byDay[i-1].close;
    if (change > 0) up += turnover;
    else if (change < 0) down += turnover;
    else flat += turnover;
  }
  return up + down + flat > 0 ? {up,down,flat,upShare:up + down > 0 ? up / (up + down) : null,ratio:down > 0 ? up / down : null} : null;
}

type StageRead = Pick<FlowPersistence,'stage'|'reason'|'direction'|'evidence'>;
const rules = FLOW_PERSISTENCE_RULES;
const enough = (window: FlowPersistenceWindow) => window.score != null && window.traded >= rules.minTraded[window.expected];
function supports(window: FlowPersistenceWindow, sign: 1|-1, count: number, minimum: number = rules.signal): boolean {
  const demand = sign === 1;
  const dominance = demand ? window.positiveDominantShare : window.negativeDominantShare;
  const residual = demand ? window.withoutLargestPositiveScore : window.withoutLargestNegativeScore;
  return window.score != null && sign * window.score >= minimum &&
    (demand ? window.positive : window.negative) >= count && dominance != null && dominance <= rules.maxDominance &&
    residual != null && sign * residual >= rules.minWithoutStrongest;
}

function stage(windows: FlowPersistence['windows'], prior5: FlowPersistenceWindow, prior10: FlowPersistenceWindow): StageRead {
  const recent = windows[5];
  if (![recent,windows[10],windows[20],prior5,prior10].every(enough)) {
    return {stage:'MISSING',reason:'INSUFFICIENT_COVERAGE',direction:'UNKNOWN',evidence:'ABSENT'};
  }
  const demand = supports(recent,1,rules.evidence5);
  if (demand && supports(prior5,1,rules.evidence5) && supports(prior10,1,rules.evidence10,rules.earlierDemand) &&
      windows[10].score! >= rules.signal && windows[20].score! >= rules.signal) {
    return {stage:'PERSISTENT',reason:'REPEATED_DEMAND',direction:'DEMAND',evidence:'REPEATED'};
  }
  if (supports(recent,-1,rules.evidence5) && supports(prior5,-1,rules.evidence5) && windows[10].score! <= -rules.signal) {
    return {stage:'DISTRIBUTION',reason:'REPEATED_SUPPLY',direction:'SUPPLY',evidence:'REPEATED'};
  }
  if (demand && prior5.score! <= rules.earlierDemand) {
    return {stage:'NEW',reason:'RECENT_DEMAND',direction:'DEMAND',evidence:'RECENT'};
  }
  const material = [recent,windows[10],windows[20]].filter(window => Math.abs(window.score!) >= rules.signal);
  const singlePrint = material.find(window => (window.score! > 0 ? window.positiveDominantShare! : window.negativeDominantShare!) > rules.maxDominance);
  if (singlePrint) return {stage:'INCONSISTENT',reason:'DOMINANT_SESSION',direction:singlePrint.score! > 0 ? 'DEMAND' : 'SUPPLY',evidence:'LIMITED'};
  if (material.length || recent.absoluteScore! >= rules.mixedActivity && recent.positive >= 2 && recent.negative >= 2) {
    const signs = new Set(material.map(window => Math.sign(window.score!)));
    const direction = signs.size !== 1 || recent.positive >= 2 && recent.negative >= 2 ? 'MIXED' : signs.has(1) ? 'DEMAND' : 'SUPPLY';
    return {stage:'INCONSISTENT',reason:'MIXED_WINDOWS',direction,evidence:'LIMITED'};
  }
  return {stage:'FLAT',reason:'NEUTRAL',direction:'NEUTRAL',evidence:'LIMITED'};
}

/** A close-location proxy weighted by C×V. No participant data or negotiated turnover enters the read. */
export function flowPersistence(feed: Feed | undefined, sessions: readonly string[], clock = Date.now()): FlowPersistence {
  const calendar = closedSessions(sessions,clock);
  const bars = observations(feed,calendar,clock);
  const reads = new Map<number,Observation>();
  for (const session of calendar) {
    const bar = bars.get(session.key);
    if (bar) reads.set(session.key,toObservation(session.day,bar));
  }
  const windows = {
    5:summarize(calendar.slice(-5),reads,5),
    10:summarize(calendar.slice(-10),reads,10),
    20:summarize(calendar.slice(-20),reads,20),
  };
  const prior5 = summarize(calendar.slice(-10,-5),reads,5);
  const prior10 = summarize(calendar.slice(-20,-10),reads,10);
  return {
    asOf:calendar.at(-1)?.day ?? null, basis:'CLOSE_X_VOLUME', windows, prior5, prior10,
    ...stage(windows,prior5,prior10), upDown10:upDownTurnover(calendar.slice(-11),reads),
  };
}
