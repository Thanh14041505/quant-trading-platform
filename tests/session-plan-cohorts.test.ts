import test from 'node:test';
import assert from 'node:assert/strict';
import {compareSessionPlanCohorts} from '../src/desk/session-plan-cohorts';

type Priority = 'BUY' | 'PROBE' | 'WATCH';
type Branch = 'PREPARING' | 'HEATING' | 'WAIT_TICKET';
const row = (symbol: string, rank: number, priority: Priority = 'BUY', liquidity: number | null = 2e9,
  watchBranch: Branch | null = null, episodeKey: string | null = 'setup') => ({
  symbol, rank, priority, liquidity, watchBranch, episodeKey, selected: false,
});
const plan = (day: string, id: string, rows: ReturnType<typeof row>[], extra = {}) => ({
  id, day, mode: 'live' as const, scope: ['ABC', 'DEF'], settingsKey: 'default', ruleVersion: 'test',
  phase: 'CLOSED' as const, descriptive: false, captureTiming: 'UNKNOWN' as const, nextSession: null,
  recordedAt: Date.parse(day + 'T17:00:00+07:00'), rows, ...extra,
});
type TestPlan = ReturnType<typeof plan>;

function outcome(entryState = 'OPEN_IN_ZONE', watchState = 'NO_CONVERSION', known = 5, netPct: number | null = 1,
  maeIsLowerBound = false) {
  return {
    entry: {state: entryState},
    watch: {state: watchState, sessions: watchState === 'CONVERTED' ? 2 : null, known, elapsed: 5, horizon: 5},
    trade: {state: netPct == null ? 'WAIT_HORIZON' : 'HORIZON', netPct, maePct: -1, maeIsLowerBound},
  };
}

test('uses rank regardless of selection and matches archived rest by status, WATCH branch, and frozen turnover band', () => {
  const p = plan('2026-01-05', 'p', [
    row('ABC', 1), row('PRE', 2, 'WATCH', 2e9, 'PREPARING'), row('WTK', 3, 'WATCH', 2e9, 'WAIT_TICKET'),
    row('PRO', 4, 'PROBE', 22e9), row('UNL', 5, 'BUY', null),
    row('DEF', 6, 'BUY', 4_999_999_999), row('HOT', 7, 'WATCH', 2e9, 'HEATING'),
    row('PRB', 8, 'WATCH', 2e9, 'PREPARING'), row('BIG', 9, 'BUY', 5e9),
    row('PRC', 10, 'PROBE', 20e9), row('WTR', 11, 'WATCH', null, 'WAIT_TICKET'),
  ]);
  const {days, groups} = compareSessionPlanCohorts([p], (_p, r) => {
    if (r.symbol === 'PRE') return outcome('NO_TICKET', 'CONVERTED');
    if (r.symbol === 'PRB') return outcome('NO_TICKET', 'NO_CONVERSION');
    if (r.symbol === 'DEF') return outcome('OPEN_ABOVE_CAP');
    if (r.symbol === 'PRC') return outcome(undefined, undefined, 5, 3);
    return outcome();
  }, ['2026-01-05', '2026-01-06']);
  const result = days.p;
  assert.equal(result.status, 'matched');
  assert.deepEqual([result.top.total, result.top.matched, result.top.unmatched], [5, 3, 2]);
  assert.deepEqual([result.rest.total, result.rest.matched, result.rest.unmatched], [6, 3, 3]);
  assert.deepEqual([result.top.watch.sample, result.top.watch.known, result.top.watch.ratePct, result.top.watch.medianSessions], [1, 1, 100, 2]);
  assert.equal(result.rest.watch.ratePct, 0);
  assert.deepEqual([result.top.open.known, result.top.open.ratePct, result.rest.open.known, result.rest.open.ratePct], [2, 100, 2, 50]);
  assert.deepEqual([result.rest.performance.sample, result.rest.performance.known, result.rest.performance.medianNetPct], [1, 1, 3]);
  assert.equal(groups.length, 1);
  assert.deepEqual(result.strata.filter(({top, rest}) => top && rest).map(({priority, watchBranch, liquidityBand}) =>
    [priority, watchBranch, liquidityBand]), [['BUY', null, 'UNDER_5B'], ['WATCH', 'PREPARING', 'UNDER_5B'], ['PROBE', null, 'AT_LEAST_20B']]);
});

test('keeps immature coverage, missing prices, late plans and descriptive examples out of measured rates', () => {
  const rows = [
    row('A1', 1, 'WATCH', 2e9, 'PREPARING'), row('A2', 2), row('A3', 3),
    row('B1', 6, 'WATCH', 2e9, 'PREPARING'), row('B2', 7), row('B3', 8),
  ];
  const days = ['2026-01-05', '2026-01-06', '2026-01-07'];
  const normal = plan(days[0], 'normal', rows);
  const late = plan(days[0], 'late', rows, {recordedAt: Date.parse('2026-01-06T09:00:00+07:00')});
  const replay = plan(days[1], 'replay', rows, {descriptive: true});
  const {days: summary, groups} = compareSessionPlanCohorts([late, normal, replay], (_p, r) => {
    if (r.symbol === 'A1') return outcome('NO_TICKET', 'CONVERTED', 4);
    if (r.symbol === 'B1') return outcome('NO_TICKET', 'NO_CONVERSION', 3);
    if (r.symbol === 'A2') return outcome('WAIT_SESSION');
    if (r.symbol === 'B2') return outcome('MISSING_PRICES');
    if (r.symbol === 'A3') return outcome(undefined, undefined, 5, null, true);
    return outcome();
  }, days);
  assert.equal(summary.normal.top.watch.sample, 1);
  assert.equal(summary.normal.top.watch.states.CONVERTED, 1);
  assert.equal(summary.normal.top.watch.ratePct, null);
  assert.equal(summary.normal.rest.watch.ratePct, null);
  assert.equal(summary.normal.top.open.sample, 2);
  assert.equal(summary.normal.top.open.known, 1);
  assert.equal(summary.normal.top.performance.sample, 1);
  assert.equal(summary.normal.top.performance.known, 0);
  assert.equal(summary.normal.top.performance.lowerBoundMae, 1);
  assert.equal(summary.normal.top.performance.medianMaePct, null);
  assert.equal(summary.normal.rest.open.known, 1);
  for (const id of ['late', 'replay']) {
    assert.equal(summary[id].prospective, false);
    assert.equal(summary[id].top.open.known, 0);
    assert.equal(summary[id].top.watch.known, 0);
  }
  assert.deepEqual(groups.map(group => group.planIds), [['normal']]);
});

test('never pair rows across days or reconstructed/same-day captures and keeps settings, mode, rule and scope separate', () => {
  const top = [row('AAA', 1)];
  const rest = [row('BBB', 6)];
  const p1 = plan('2026-01-05', 'base', top);
  const p2 = plan('2026-01-06', 'next', rest);
  const redraw = plan(p1.day, 'redraw', [...top, ...rest], {recordedAt: p1.recordedAt + 1000});
  const scoped = plan(p1.day, 'other-scope', rest, {scope: ['DEF']});
  const settings = plan(p1.day, 'other-setting', rest, {settingsKey: 'strict'});
  const rules = plan(p1.day, 'other-rule', rest, {ruleVersion: 'v2'});
  const demo = plan(p1.day, 'demo', rest, {mode: 'demo'}) as TestPlan;
  const {days, groups} = compareSessionPlanCohorts([redraw, p2, settings, p1, scoped, demo, rules], () => outcome(),
    ['2026-01-05', '2026-01-06', '2026-01-07']);
  assert.equal(days.base.status, 'missing-rest');
  assert.equal(days.redraw.status, 'matched');
  assert.equal(groups.length, 5);
  const p = groups.find(group => group.planIds.includes('base'))!;
  assert.deepEqual(p.planIds, ['base', 'next']);
  assert.equal(p.status, 'no-comparable');
  assert.equal(p.top.matched, 0);
  assert.equal(p.rest.matched, 0);
});

test('dedupes an uninterrupted episode across rank changes but preserves daily activity and a return after a missing day', () => {
  const dec = (id: string, day: string, rank = 1) => plan(day, id, [
    row('ABC', rank, 'WATCH', 2e9, 'PREPARING', 'episode-1'),
    row('DEF', rank === 1 ? 6 : 1, 'WATCH', 2e9, 'PREPARING', 'episode-2'),
  ]);
  const p1 = dec('p1', '2026-01-05'), p2 = dec('p2', '2026-01-06', 6), p3 = dec('p3', '2026-01-08');
  const p4 = plan('2026-01-09', 'p4', [row('ABC', 1, 'BUY', 2e9, null, 'episode-1'), row('DEF', 6)]);
  const calendar = ['2026-01-05', '2026-01-06', '2026-01-07', '2026-01-08', '2026-01-09', '2026-01-12'];
  const {days, groups} = compareSessionPlanCohorts([p4, p3, p2, p1], () => outcome('OPEN_IN_ZONE', 'CONVERTED'), calendar);
  assert.equal(days.p2.top.total, 1);
  assert.equal(days.p2.rest.total, 1);
  assert.equal(days.p2.top.watch.known, 1);
  assert.equal(groups[0].top.duplicates, 1);
  assert.equal(groups[0].rest.duplicates, 1);
  assert.equal(groups[0].top.watch.known, 2);
  assert.equal(groups[0].rest.watch.known, 2);
  assert.equal(groups[0].top.open.known, 1);
  assert.equal(groups[0].rest.open.known, 1);
});

test('records unanchored rows for daily coverage but cannot count them as distinct multi-day episodes', () => {
  const p = plan('2026-01-05', 'p', [row('ABC', 1, 'BUY', 2e9, null, null), row('DEF', 6)]);
  const {days, groups} = compareSessionPlanCohorts([p], () => outcome(), ['2026-01-05', '2026-01-06']);
  assert.equal(days.p.top.open.known, 1);
  assert.equal(groups[0].top.unidentifiedEpisodes, 1);
  assert.equal(groups[0].top.unmatched, 1);
  assert.equal(groups[0].top.open.ratePct, null);
  assert.equal(groups[0].rest.open.ratePct, null);
});
