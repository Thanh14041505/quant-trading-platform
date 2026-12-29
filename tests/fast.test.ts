import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, type Feed, type Analysis } from '../src/model';
import type { Candle } from '../src/quant/types';
import { vnDateFromUnix as day } from '../src/quant/dates';
import { longTradeEconomics, tradingCosts } from '../src/trading-costs';
import { detectFast, fastBudget, fastAt, type FastRead } from '../src/recommend/fast';
import { settleFast, replayFast } from '../src/recommend/fast-replay';
import { fastReport } from '../src/recommend/fast-report';
import type { RecommendReport } from '../src/recommend/engine';
import { holdRoom } from '../src/recommend/range-plan';
import { rangeEntry } from '../src/recommend/range-entry';

function bar(i: number, patch: Partial<Candle> = {}): Candle {
  return {
    time: Date.UTC(2025, 0, i + 1) / 1000,
    open: 10050,
    high: 10150,
    low: 10000,
    close: 10100,
    volume: 1500000,
    ...patch
  };
}
const index = Array.from({ length: 300 }, (_, i) => bar(i));
function feed(candles = index.map((b, i) => ({ ...b, volume: i < 295 ? 2000000 : 1100000 }))): Feed {
  const sessionDate = day(candles.at(-1)!.time);
  return {
    candles,
    fetchedAt: Date.parse(sessionDate + 'T17:00:00+07:00'),
    source: 'VNDirect',
    sessionDate,
    cached: false,
    priceBasis: 'ADJUSTED_OHLC',
    unit: 'VND'
  };
}
function candidate() {
  const f = feed();
  f.candles[288].high = 10600;
  f.candles[299] = bar(299, { high: 10170, close: 10150, volume: 2200000 });
  return f;
}
const kinds = (f: Feed) => detectFast(f.candles, f).map((x) => x.kind);
test('early coil is visible before the impulse, the breakout day is not a chase entry', () => {
  const f = feed();
  assert.ok(kinds(f).includes('COIL'));
  const g = feed([...f.candles.slice(0, -1), bar(299, { high: 10800, close: 10700, volume: 5500000 })]);
  assert.ok(kinds(g).includes('BREAK'));
  assert.equal(fastAt(g, index, 'BULL', defaults)?.state, 'LATE');
});
test('sweep requires recovery, a pause needs an impulse with volume and retained support', () => {
  const f = feed();
  f.candles[299].low = 9800;
  assert.ok(kinds(f).includes('SPRING'));
  f.candles[299].close = 9900;
  assert.ok(!kinds(f).includes('SPRING'));
  const g = feed();
  g.candles[297] = bar(297, { high: 10700, close: 10600, volume: 5000000 });
  for (const i of [298, 299]) g.candles[i] = bar(i, { open: 10500, high: 10600, low: 10400, close: 10550 });
  assert.ok(kinds(g).includes('FLAG'));
  g.candles[298].low = 9700;
  assert.ok(!kinds(g).includes('FLAG'));
});
test('two lows need a meaningful intervening rebound and separation', () => {
  const f = feed();
  f.candles[275].low = 9800;
  f.candles[283].high = 10500;
  f.candles[297].low = 9850;
  assert.ok(kinds(f).includes('DOUBLE'));
  f.candles[283].high = 10150;
  assert.ok(!kinds(f).includes('DOUBLE'));
});
test('no provisional, unadjusted, missing, misaligned, invalid or non-trading inputs', () => {
  const f = candidate();
  for (const patch of [
    { priceBasis: 'RAW_OHLC' as const },
    { unit: 'INDEX_POINTS' as const },
    { source: 'demo' },
    { fetchedAt: f.fetchedAt - 3 * 3600000 },
    { sessionDate: '2020-01-01' }
  ])
    assert.equal(fastAt({ ...f, ...patch }, index, 'BULL', defaults), undefined);
  for (const patch of [{ volume: 0 }, { low: NaN }, { time: index[267].time }, { high: 9900 }]) {
    const g = candidate();
    Object.assign(g.candles[268], patch);
    assert.equal(fastAt(g, index, 'BULL', defaults), undefined);
  }
  assert.equal(fastAt(f, index.slice(0, -1), 'BULL', defaults), undefined);
});
test('3% at the worst entry accounts for all costs, lot, stop and R:R. No distant target substitution', () => {
  const plan = fastBudget(10000, 11000, 150, 10100, defaults, false)!;
  assert.ok(plan && plan.cap >= 10000 && plan.stop === 9925 && plan.shares % 100 === 0 && plan.shares > 0);
  const econ = longTradeEconomics(plan.cap, plan.stop, plan.tp, defaults)!;
  assert.ok(econ.netRR >= defaults.minRR && econ.netGainPct >= 3);
  assert.ok(plan.earlyRR < defaults.minRR);
  assert.ok(longTradeEconomics(plan.cap, plan.stop, plan.lower, defaults)!.netGainPct >= 2);
  assert.deepEqual(fastBudget(10000, 11000, 150, 10100, { ...defaults, minProfitPct: 6 }, false), plan);
  assert.equal(fastBudget(10000, 11000, 150, 10100, { ...defaults, planMode:'CLASSIC', minProfitPct: 6 }, false), null);
  assert.equal(fastBudget(10000, 10300, 150, 10100, defaults, false), null);
  assert.equal(fastBudget(10000, 11000, 700, 10100, defaults, false), null);
  assert.equal(fastBudget(10000, Infinity, 150, 10100, defaults, false), null);
  assert.equal(fastBudget(10000, 11000, 150, 10100, { ...defaults, minRR: 3 }, false), null);
});
test('qualifying signal can reach buy in a healthy market, never override a veto or a weak regime', () => {
  const f = candidate();
  const read = fastAt(f, index, 'BULL', defaults)!;
  assert.equal(read.state, 'BUY', read.reasons.join(', '));
  assert.notEqual(fastAt(f, index, 'STRONG_BEAR', defaults)?.state, 'BUY');
  assert.equal(fastAt(f, index, 'BULL', { ...defaults, minValue: 50000 })?.state, 'THIN');
  assert.equal(fastAt(f, index, 'BULL', { ...defaults, strategyLeads: 'MA' })?.state, 'BLOCK');
  const bm: Feed = { ...feed(index), priceBasis: 'INDEX_RAW', unit: 'INDEX_POINTS' };
  const a = { feed: f, row: { symbol: 'AAA', price: 10150, status: 'OK' } } as Analysis;
  const report = {
    asOf: f.sessionDate,
    regime: 'BULL',
    sectorFlow: [],
    tplusExecution: new Map([['AAA', { status: 'WAIT', gates: [] }]])
  } as unknown as RecommendReport;
  const run = () => fastReport([a], { AAA: f, VNINDEX: bm }, ['AAA'], defaults, report, {}, f.fetchedAt)!;
  assert.equal(run().buys.length, 1);
  report.tplusExecution.get('AAA')!.gates.push({ id: 'veto', detail: 'test' });
  assert.equal(run().rows[0].state, 'BLOCK');
  assert.deepEqual(run().buys, []);
  report.provisional = true;
  assert.equal(run(), undefined);
});
test('T+2 uses the third session after the signal, never credits a prior high nor a stop during lock', () => {
  const plan = fastBudget(10000, 11000, 150, 10100, defaults, false)!;
  const r = { date: day(index[299].time), price: 10100, stop: plan.stop, plan } as FastRead;
  const future = [
    bar(300, { open: 10010, high: 10600, low: 9700 }),
    bar(301, { high: 10800 }),
    bar(304, { high: 10600, close: 10020 })
  ];
  const o = settleFast(r, future, future, defaults);
  assert.ok(o.status === 'OBSERVED' && o.filled && o.breached && o.tradeNet! < 0);
  const costs = tradingCosts(defaults);
  assert.equal(o.tradeNet, 100 * ((10000 * (1-costs.sellFeeRate)) / (10050 * (1+costs.buyFeeRate)) - 1));
  assert.equal(settleFast(r, future.slice(0, 2), future, defaults).status, 'PENDING');
  assert.equal(settleFast(r, future.slice(1), future, defaults).status, 'UNAVAILABLE');
  assert.equal(
    settleFast(
      r,
      [{ ...future[0], low: 10010, high: 10010, close: 10010 }, ...future.slice(1)],
      future,
      defaults
    ).status,
    'UNAVAILABLE'
  );
  for (const patch of [
    { open: 9900 },
    { open: 10400 },
    { open: 10200, low: plan.cap },
    { open: 10200, low: plan.cap - 1 }
  ]) {
    const x = settleFast(r, [{ ...future[0], ...patch }, ...future.slice(1)], future, defaults);
    assert.ok(x.status === 'OBSERVED');
    assert.equal(x.fill, patch.low === plan.cap - 1 ? plan.cap : null);
  }
});
test('new highs in the future change outcomes only, never the earlier signal', () => {
  const f = candidate();
  const r = replayFast(f, index, defaults, 1)[0];
  const future = [bar(300, { high: 11200, close: 11000 }), bar(301), bar(302)];
  const results = replayFast(feed([...f.candles, ...future]), [...index, ...future], defaults, 4);
  assert.deepEqual(results.find((x) => x.read.date === f.sessionDate)?.read, r.read);
  assert.equal(r.outcome.status, 'PENDING');
});
test('Hold and accumulation reserve minimum net room at cap, respecting tighter user R:R and the nearest hurdle', () => {
  const f = feed();
  f.candles[55].high = 11200;
  const hold = holdRoom([10000, 10500], f, defaults).read;
  assert.equal(holdRoom([10000,10500], f, {...defaults,planMode:'CLASSIC'}).read.state,'IN_RANGE');
  assert.equal(hold.state, 'WAIT_PULLBACK');
  assert.ok(hold.atEntry!.netRR >= 2 && hold.atEntry!.netGainPct >= 10);
  assert.equal(holdRoom([10000, 10500], f, { ...defaults, minRR: 2 }).read.minimumRR, 2);
  f.candles[55].high = 10550;
  assert.equal(holdRoom([10000, 10500], f, defaults).read.state, 'THIN_REWARD');
  const base = rangeEntry(
    [10000, 10400],
    9920,
    10000,
    [
      { price: 10350, source: 'near' },
      { price: 11500, source: 'far' }
    ],
    { ...defaults, minRR: 1.5 },
    100,
    3
  );
  assert.equal(base.state, 'THIN_REWARD');
  assert.equal(base.resistance?.source, 'near');
});
