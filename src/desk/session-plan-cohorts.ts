import {sessionClose} from '../session-clock.mjs';
import {historyKey} from './settings-key';
import {median} from '../hold/engine.mjs';
import {SESSION_FOCUS_LIMIT} from '../recommend/session-opportunities';

type CohortPriority = 'BUY' | 'PROBE' | 'WATCH';
type WatchBranch = 'PREPARING' | 'HEATING' | 'WAIT_TICKET';
type LiquidityBand = 'UNDER_5B' | 'FROM_5_TO_20B' | 'AT_LEAST_20B';
type Side = 'top' | 'rest';

export const SESSION_LIQUIDITY_BANDS: Record<LiquidityBand, string> = {
  UNDER_5B: 'Dưới 5 tỷ',
  FROM_5_TO_20B: 'Từ 5 đến dưới 20 tỷ',
  AT_LEAST_20B: 'Từ 20 tỷ',
};

interface CohortRow {
  rank: number;
  symbol: string;
  priority: CohortPriority;
  watchBranch: WatchBranch | null;
  liquidity: number | null;
  episodeKey: string | null;
}

interface CohortPlan<Row extends CohortRow = CohortRow> {
  id: string;
  day: string;
  mode: 'live' | 'demo';
  scope: readonly string[];
  settingsKey: string;
  ruleVersion: string;
  recordedAt: number;
  phase: 'CLOSED' | 'EARLY';
  nextSession: string | null;
  captureTiming: 'BEFORE_NEXT_OPEN' | 'AFTER_NEXT_OPEN' | 'UNKNOWN';
  descriptive: boolean;
  rows: readonly Row[];
}

interface CohortOutcome {
  entry: {state: string; day?: string | null};
  watch: {state: string; sessions: number | null; known: number; elapsed: number; horizon: number};
  trade: {state: string; netPct: number | null; maePct: number | null; maeIsLowerBound?: boolean};
}

interface CohortRate {
  sample: number;
  known: number;
  successes: number;
  ratePct: number | null;
  medianSessions: number | null;
  states: Record<string, number>;
}

export interface SessionCohortSide {
  total: number;
  matched: number;
  unmatched: number;
  distinctSymbols: number;
  duplicates: number;
  unidentifiedEpisodes: number;
  watch: CohortRate;
  open: CohortRate;
  performance: {
    sample: number;
    known: number;
    knownMae: number;
    lowerBoundMae: number;
    medianNetPct: number | null;
    medianMaePct: number | null;
    states: Record<string, number>;
  };
}

export interface SessionCohortStratum {
  planId: string;
  day: string;
  priority: CohortPriority;
  watchBranch: WatchBranch | null;
  liquidityBand: LiquidityBand;
  top: number;
  rest: number;
}

export interface SessionPlanCohort {
  key: string;
  mode: CohortPlan['mode'];
  scope: string[];
  settingsKey: string;
  ruleVersion: string;
  planIds: string[];
  firstDay: string;
  lastDay: string;
  prospective: boolean;
  status: 'matched' | 'no-comparable' | 'missing-rest';
  top: SessionCohortSide;
  rest: SessionCohortSide;
  strata: SessionCohortStratum[];
}

function liquidityBand(liquidity: number | null): LiquidityBand | null {
  if (liquidity == null || !Number.isFinite(liquidity) || liquidity < 0) return null;
  if (liquidity < 5e9) return 'UNDER_5B';
  return liquidity < 20e9 ? 'FROM_5_TO_20B' : 'AT_LEAST_20B';
}

const side = (row: CohortRow): Side => row.rank <= SESSION_FOCUS_LIMIT ? 'top' : 'rest';
const emptySides = (): Record<Side, number> => ({top: 0, rest: 0});
const scopeOf = (plan: CohortPlan) => [...new Set(plan.scope)].sort();
const keyOf = (plan: CohortPlan) => JSON.stringify([plan.mode, scopeOf(plan), historyKey(plan.settingsKey), plan.ruleVersion]);

function stratumFor(plan: CohortPlan, row: CohortRow): SessionCohortStratum | null {
  const band = liquidityBand(row.liquidity);
  const branch = row.priority === 'WATCH' ? row.watchBranch : null;
  if (!band || row.priority === 'WATCH' && !branch) return null;
  return {planId: plan.id, day: plan.day, priority: row.priority, watchBranch: branch, liquidityBand: band, top: 0, rest: 0};
}

function episodeOf(row: CohortRow): string | null {
  if (!row.episodeKey) return null;
  // WATCH conversion and BUY/PROBE entry are independent questions.
  return JSON.stringify([row.symbol, row.priority, row.watchBranch, row.episodeKey]);
}

function isProspective(plan: CohortPlan, nextMarketDay: string | null): boolean {
  const close = sessionClose(plan.day);
  if (plan.descriptive || plan.phase !== 'CLOSED' || plan.captureTiming === 'AFTER_NEXT_OPEN'
      || !Number.isFinite(plan.recordedAt) || !Number.isFinite(close) || plan.recordedAt < close) return false;
  const open = nextMarketDay && Date.parse(nextMarketDay + 'T09:00:00+07:00');
  return typeof open !== 'number' || !Number.isFinite(open) || plan.recordedAt < open;
}

function emptyRate(): CohortRate {
  return {sample: 0, known: 0, successes: 0, ratePct: null, medianSessions: null, states: {}};
}

function countState(states: Record<string, number>, key: string) {
  states[key] = (states[key] ?? 0) + 1;
}

const knownOpenStates = new Set(['OPEN_IN_ZONE', 'OPEN_ABOVE_CAP', 'OPEN_BELOW_ZONE']);

interface ObservedRow<Row extends CohortRow, Plan extends CohortPlan<Row>> {
  plan: Plan;
  row: Row;
}

function readSide<Row extends CohortRow, Plan extends CohortPlan<Row>>(
  rows: ObservedRow<Row, Plan>[],
  matched: ObservedRow<Row, Plan>[],
  duplicates: number,
  evaluate: (plan: Plan, row: Row) => CohortOutcome,
  formal: (plan: Plan, outcome: CohortOutcome) => boolean,
): SessionCohortSide {
  const watch = emptyRate(), open = emptyRate(), wait: number[] = [], returns: number[] = [], mae: number[] = [];
  const performance: SessionCohortSide['performance'] = {
    sample: 0, known: 0, knownMae: 0, lowerBoundMae: 0, medianNetPct: null, medianMaePct: null, states: {},
  };
  for (const {plan, row} of matched) {
    const result = evaluate(plan, row);
    const canCount = formal(plan, result);
    if (row.priority === 'WATCH') {
      watch.sample++;
      countState(watch.states, result.watch.state);
      const outcomeKnown = result.watch.state === 'CONVERTED' || result.watch.state === 'NO_CONVERSION';
      const mature = result.watch.horizon === 5 && result.watch.elapsed === 5 && result.watch.known === 5;
      if (!canCount || !outcomeKnown || !mature) continue;
      watch.known++;
      if (result.watch.state === 'CONVERTED') {
        watch.successes++;
        if (result.watch.sessions != null && Number.isFinite(result.watch.sessions)) wait.push(result.watch.sessions);
      }
      continue;
    }
    open.sample++;
    countState(open.states, result.entry.state);
    if (!canCount || !knownOpenStates.has(result.entry.state)) continue;
    open.known++;
    if (result.entry.state !== 'OPEN_IN_ZONE') continue;
    open.successes++;
    performance.sample++;
    countState(performance.states, result.trade.state);
    if (result.trade.netPct != null && Number.isFinite(result.trade.netPct)) returns.push(result.trade.netPct);
    if (result.trade.maePct != null && Number.isFinite(result.trade.maePct)) {
      if (result.trade.maeIsLowerBound) performance.lowerBoundMae++;
      else mae.push(result.trade.maePct);
    }
  }
  for (const rate of [watch, open]) rate.ratePct = rate.known ? 100 * rate.successes / rate.known : null;
  watch.medianSessions = median(wait);
  performance.known = returns.length;
  performance.knownMae = mae.length;
  performance.medianNetPct = median(returns);
  performance.medianMaePct = median(mae);
  return {
    total: rows.length, matched: matched.length, unmatched: rows.length - matched.length,
    distinctSymbols: new Set(rows.map(({row}) => row.symbol)).size, duplicates,
    unidentifiedEpisodes: rows.filter(({row}) => !row.episodeKey).length,
    watch, open, performance,
  };
}

function summarize<Row extends CohortRow, Plan extends CohortPlan<Row>>(
  plans: readonly Plan[],
  retained: ObservedRow<Row, Plan>[],
  duplicates: Record<Side, number>,
  evaluate: (plan: Plan, row: Row) => CohortOutcome,
  prospective: (plan: Plan) => boolean,
  formal: (plan: Plan, outcome: CohortOutcome) => boolean,
  requireEpisode: boolean,
): SessionPlanCohort {
  const groups = new Map<string, {stratum: SessionCohortStratum; rows: ObservedRow<Row, Plan>[]}>();
  const all: Record<Side, ObservedRow<Row, Plan>[]> = {top: [], rest: []};
  const matched: Record<Side, ObservedRow<Row, Plan>[]> = {top: [], rest: []};
  for (const item of retained) {
    const slot = side(item.row);
    all[slot].push(item);
    // An unanchored plan can be audited within one day, but it cannot
    // contribute a provably distinct observation to a multi-day comparison.
    if (requireEpisode && !item.row.episodeKey) continue;
    const stratum = stratumFor(item.plan, item.row);
    if (!stratum) continue;
    const key = JSON.stringify([stratum.planId, stratum.priority, stratum.watchBranch, stratum.liquidityBand]);
    const group = groups.get(key) ?? {stratum, rows: []};
    group.stratum[slot]++;
    group.rows.push(item);
    groups.set(key, group);
  }
  for (const {stratum, rows} of groups.values()) {
    if (!stratum.top || !stratum.rest) continue;
    for (const item of rows) matched[side(item.row)].push(item);
  }
  const first = plans[0];
  return {
    key: keyOf(first), mode: first.mode, scope: scopeOf(first), settingsKey: first.settingsKey, ruleVersion: first.ruleVersion,
    planIds: plans.map(plan => plan.id), firstDay: first.day, lastDay: plans.at(-1)!.day,
    prospective: plans.every(prospective),
    status: !all.rest.length ? 'missing-rest' : matched.top.length ? 'matched' : 'no-comparable',
    top: readSide(all.top, matched.top, duplicates.top, evaluate, formal),
    rest: readSide(all.rest, matched.rest, duplicates.rest, evaluate, formal),
    strata: [...groups.values()].map(group => group.stratum),
  };
}

/**
 * Compare the frozen rank, regardless of which rows the user handed over.
 * Pair only contemporaneous archived rows in an identical status/liquidity stratum.
 */
export function compareSessionPlanCohorts<Plan extends CohortPlan>(
  plans: readonly Plan[],
  evaluate: (plan: Plan, row: Plan['rows'][number]) => CohortOutcome,
  sessions: readonly string[] = [],
) {
  const dates = [...new Set(sessions)].sort();
  const nextByDay = new Map(dates.slice(0, -1).map((date, i) => [date, dates[i + 1]]));
  const nextFor = (plan: Plan) => nextByDay.get(plan.day) ?? plan.nextSession;
  const prospective = (plan: Plan) => isProspective(plan, nextFor(plan));
  // With no exact next day in the caller's calendar, a known entry outcome's
  // anchored day is still enough to check the actual open rather than a weekday.
  const formal = (plan: Plan, outcome: CohortOutcome) => isProspective(plan, nextFor(plan) ?? outcome.entry.day ?? null)
    && outcome.entry.state !== 'LATE_CAPTURE';
  const memo = new Map<Plan, Map<CohortRow, CohortOutcome>>();
  const cached = (plan: Plan, row: Plan['rows'][number]) => {
    const rows = memo.get(plan) ?? new Map<CohortRow, CohortOutcome>();
    const old = rows.get(row);
    if (old) return old;
    const result = evaluate(plan, row);
    rows.set(row, result);
    memo.set(plan, rows);
    return result;
  };
  const days: Record<string, SessionPlanCohort> = Object.create(null);
  const sequences = new Map<string, Plan[]>();
  const ordered = [...plans].sort((a, b) => a.day.localeCompare(b.day) || a.recordedAt - b.recordedAt || a.id.localeCompare(b.id));
  for (const plan of ordered) {
    const rows = plan.rows.map(row => ({plan, row}));
    days[plan.id] = summarize([plan], rows, emptySides(), cached, prospective, formal, false);
    if (!prospective(plan)) continue;
    const key = keyOf(plan);
    const sequence = sequences.get(key) ?? [];
    if (sequence.at(-1)?.day === plan.day) continue;
    sequence.push(plan);
    sequences.set(key, sequence);
  }
  const groups = [...sequences.values()].map(sequence => {
    const retained: ObservedRow<CohortRow, Plan>[] = [], duplicates = emptySides();
    let prior: Plan | undefined, previousEpisodes = new Set<string>();
    for (const plan of sequence) {
      const consecutive = prior && nextFor(prior) === plan.day;
      const currentEpisodes = new Set<string>();
      for (const row of plan.rows) {
        const episode = episodeOf(row);
        if (episode) currentEpisodes.add(episode);
        if (episode && consecutive && previousEpisodes.has(episode)) duplicates[side(row)]++;
        else retained.push({plan, row});
      }
      prior = plan;
      previousEpisodes = currentEpisodes;
    }
    return summarize(sequence, retained, duplicates, cached, prospective, formal, true);
  });
  return {days, groups};
}
