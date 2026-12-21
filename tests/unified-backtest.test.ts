import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults } from '../src/model';
import { demoSeries } from '../src/quant/demo-data';
import { strategyDefaults, runStrategySymbol } from '../src/strategy-lab/backtest';
import { EXACT_SMART_PRESETS } from '../src/smart-filters';
import { exitPlanDefaults } from '../src/exit-engine';
import { backtestDefaults, simulate, backtest } from '../src/backtest';
import { compute, plan, validateDetail, rank, key, signature, schema, type Run } from '../src/lab/matrix';
import { tradeRows, tradeStats } from '../src/lab/report-utils';
import { screenFromHash } from '../src/workspace/ui-state';

const clock = Date.parse('2026-12-18T12:00Z');
const feed = (symbol: string) => ({
  candles: demoSeries(symbol, 1000, clock),
  fetchedAt: clock,
  sessionDate: '2026-12-18',
  source: 'DEMO',
  cached: false,
});
const f = feed('LAS'),
  bm = feed('VNINDEX'),
  options = strategyDefaults(defaults);
options.clock = clock;
options.config.exitPlan = { ...exitPlanDefaults(), mode: 'THESIS', strongResistance: false };
test('one route and no duplicate DG executions across supported timeframes', () => {
  for (const h of ['#strategy-lab', '#strategy-lab?symbol=LAS', '#backtest', '#backtest?tab=matrix'])
    assert.equal(screenFromHash(h), 'backtest');
  const all = plan(
    EXACT_SMART_PRESETS.map((p) => p.id),
    'DW',
  );
  assert.equal(all.length, 85);
  assert.equal(new Set(all.map(key)).size, 85);
  assert.deepEqual(plan(['DG_M', 'DG_M', 'VSA_TEST'], 'W'), []);
  assert.deepEqual(plan(['DG_W', 'DG_W'], 'DW'), [{ id: 'DG_W', frame: 'D' }]);
});
test('matrix summary and on-demand detail agree with direct engine across periods', () => {
  const batch = compute('LAS', f, bm, defaults, { ...options, ids: ['MA_FAST', 'BB_BREAK'] }, 'DW', false);
  assert.equal(batch.selected, undefined);
  assert.equal(batch.rows.length, 4);
  for (const row of batch.rows) {
    const o = { ...options, ids: [row.id], frame: row.frame };
    const detail = compute('LAS', f, bm, defaults, o, row.frame, true).selected!;
    validateDetail(row, detail);
    const direct = runStrategySymbol('LAS', f, bm, defaults, o)[0];
    for (const p of ['full', 'train', 'test'] as const) {
      const report = detail.reports[p]!;
      assert.deepEqual(report.metrics, direct[p].metrics);
      assert.deepEqual(report.trades, direct[p].trades);
      assert.equal(report.equity.at(-1)?.equity, row[p].endEquity);
      assert.equal(report.equity[0].shares, 0);
      assert.equal(report.monthly.length > 0, true);
      assert.equal(tradeRows(report.trades).length, report.trades.length + 1);
    }
    assert.throws(() => validateDetail({ ...row, test: { ...row.test, trades: 999 } }, detail));
  }
  const [x, y] = batch.rows;
  const before = rank(x, y, 'netReturnPct', 20);
  y.test.netReturnPct = 100000;
  assert.equal(rank(x, y, 'netReturnPct', 20), before);
});
test('full detail includes skipped signals beyond the most recent 30 without changing fills', () => {
  const bars = f.candles.slice(0, 55);
  const signals = new Map(
    bars.map((_, i) => [i, { buy: true, sell: false, ready: true, anchor: null, stop: 1e8, reason: 'gap' }]),
  );
  const cfg = { ...backtestDefaults(defaults), stopPolicy: 'SIGNAL' as const };
  const result = simulate(bars, signals, cfg, 0, defaults, undefined, { full: true, clock });
  assert.deepEqual(result.metrics, simulate(bars, signals, cfg).metrics);
  assert.equal(result.signalLog?.length, 55);
  assert.ok(result.signalLog?.[0].reasons?.includes('GAP_OR_STOP_INVALID'));
  assert.equal(result.signalLog?.at(-1)?.status, 'WAIT_NEXT_SESSION');
  assert.equal(tradeStats(result).contribution, null);
});
test('exploration emits no artificial holdout, and common cutoff is honored', () => {
  const research = compute('LAS', f, bm, defaults, { ...options, sampleMode: 'EXPLORE' }, 'D', true);
  assert.deepEqual(Object.keys(research.selected!.reports), ['full']);
  const splitOn = '2025-01-06';
  const r = compute('LAS', f, bm, defaults, { ...options, splitOn }, 'D', true);
  assert.equal(r.rows[0].test.first, splitOn);
  assert.ok(r.rows[0].train.last < splitOn);
});

test('an ineligible trigger produces a dated record but no buy, including after a split', () => {
  const detail = compute(
    'LAS',
    f,
    bm,
    { ...defaults, minPrice: 1e10 },
    { ...options, ids: ['MA_FAST'] },
    'D',
    true,
  ).selected!;
  const { full, train, test } = detail.reports;
  assert.ok(full!.preSignals!.some((x) => x.reason.includes('Giá dưới ngưỡng')));
  assert.deepEqual(full!.preSignals, [...train!.preSignals!, ...test!.preSignals!]);
  assert.equal(full!.trades.length, 0);
  assert.equal(full!.signalLog!.length, 0);
});

test('LAS demo on 18 Dec 2026 distinguishes MA_FAST, BASE_MA with eligibility and standalone MA', () => {
  const fast = compute('LAS', f, bm, defaults, options, 'D', true).selected!.reports;
  assert.equal(fast.full!.trades.length, 11);
  assert.equal(fast.test!.trades.length, 5);
  const base = compute('LAS', f, bm, defaults, { ...options, ids: ['BASE_MA'] }, 'D', true).selected!.reports.full!;
  assert.equal(base.metrics.trades, 8);
  assert.equal(backtest(f.candles, { ...base.config, family: 'MA' }, defaults).metrics.trades, 10);
});

test('replay keys cover the whole price history, VNINDEX and all execution choices', () => {
  const run: Run = {
    id: 'original',
    startedAt: new Date(clock).toISOString(),
    version: schema,
    symbols: ['LAS'],
    frames: 'D',
    boards: { LAS: 'HNX' },
    sectors: {},
    settings: defaults,
    options,
    benchmark: bm,
    mode: 'demo',
    source: 'demo',
  };
  const stamp = signature(run, 'LAS', f);
  const changed = (a: typeof f) => ({
    ...a,
    candles: a.candles.map((c, i) => (i === 320 ? { ...c, volume: c.volume + 1 } : c)),
  });
  assert.notEqual(stamp, signature(run, 'LAS', changed(f)));
  for (const patch of [
    { benchmark: changed(bm) },
    { boards: { LAS: 'HOSE' as const } },
    { settings: { ...defaults, smcSwingPct: 9 } },
    { version: 'new' },
    { options: { ...options, config: { ...options.config, exitPlan: undefined } } },
  ])
    assert.notEqual(stamp, signature({ ...run, ...patch }, 'LAS', f));
  assert.equal(stamp, signature({ ...run, id: 'retry' }, 'LAS', f));
});
