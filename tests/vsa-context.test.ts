import assert from 'node:assert/strict';
import test from 'node:test';
import type {Candle} from '../src/quant/types';
import {readVsaCandle, readVsaContext, vsaVolumeTiers} from '../src/strategy-lab/vsa-context';

const candle = (i: number, close: number, extras: Partial<Candle> = {}): Candle => ({
  time: Date.UTC(2026, 0, i + 1) / 1000, open: close, high: close + 100,
  low: close - 100, close, volume: 100_000, ...extras,
});
const closed = (bar: Candle) => bar.time * 1000 + 10 * 3600_000;
const latest = (bars: Candle[]) => readVsaContext(bars, closed(bars.at(-1)!));
const base = Array.from({length: 20}, (_, i) => candle(i, 11_000 - i * 50));
const reaction = candle(20, 10_060, {high: 10_100, low: 9930, volume: 180_000});
const followThrough = candle(21, 10_230, {high: 10_265, low: 10_015, volume: 140_000});

test('VSA volume tiers compare against prior-20 only and preserve one-price activity', () => {
  for (const [volume, tier] of [[75_000, 'LOW'], [75_001, 'NORMAL'], [125_000, 'HIGH'], [180_000, 'ULTRA']] as const) {
    const bar = candle(20, 10_000, {open: 10_000, high: 10_000, low: 10_000, volume});
    const bars = [...base, bar];
    const summary = latest(bars);
    assert.equal(vsaVolumeTiers(bars, closed(bar)).get(bar.time), tier);
    assert.equal(summary.tier, tier);
    assert.equal(summary.rvol, volume / 100_000);
    assert.equal(summary.stats, null);
    assert.deepEqual(summary.reactions, []);
  }
});

test('visible support evidence freezes its prior floor and waits for follow-through', () => {
  const bars = [...base, reaction, followThrough];
  const watch = latest(bars.slice(0, -1)).reactions[0];
  assert.equal(watch.side, 'SUPPORT');
  assert.equal(watch.kind, 'RECLAIM');
  assert.equal(watch.phase, 'WATCH');
  assert.equal(watch.level, base.at(-1)!.low);
  assert.equal(watch.breakLevel, reaction.high);
  assert.equal(watch.invalidation, reaction.low);

  const weak = latest([...bars.slice(0, -1), {...followThrough, volume: 124_999}]).reactions[0];
  assert.equal(weak.phase, 'WATCH');
  assert.equal(weak.remaining, 4);
  const confirmed = latest(bars).reactions[0];
  assert.equal(confirmed.phase, 'CONFIRMED');
  assert.equal(confirmed.resolvedAt, followThrough.time);
  assert.equal(confirmed.breakLevel, reaction.high);
  assert.equal(confirmed.confirmedStats?.rvol, 1.4);
});

test('an inspected historical VSA candle only describes its evidence at observation', () => {
  const inspected = readVsaCandle([...base, reaction, followThrough], 20);
  assert.deepEqual(inspected, readVsaCandle([...base, reaction], 20));
  assert.equal(inspected.tier, 'ULTRA');
  assert.equal(inspected.reaction?.breakLevel, reaction.high);
  assert.equal(readVsaCandle([...base, reaction], 19).tier, null);
});

test('VSA distinguishes limited progress, resistance and heavy volume away from an edge', () => {
  const narrow = candle(20, 10_090, {high: 10_130, low: 9960, volume: 150_000});
  assert.equal(latest([...base, narrow]).reactions[0]?.kind, 'LIMITED_PROGRESS');
  const mirror = (bar: Candle) => ({...bar, open: 30_000 - bar.open, close: 30_000 - bar.close,
    low: 30_000 - bar.high, high: 30_000 - bar.low});
  const bearish = latest([...base, reaction, followThrough].map(mirror)).reactions[0];
  assert.equal(bearish.side, 'RESISTANCE');
  assert.equal(bearish.phase, 'CONFIRMED');
  assert.equal(bearish.breakLevel, mirror(reaction).low);
  const inRange = candle(20, 10_620, {volume: 250_000});
  const neutral = latest([...base, inRange]);
  assert.equal(neutral.tier, 'ULTRA');
  assert.deepEqual(neutral.reactions, []);
});

test('a closed break of the invalidation level or expiry is terminal', () => {
  const broken = candle(21, 9870);
  const earlyFail = latest([...base, reaction, broken]).reactions[0];
  assert.equal(earlyFail.phase, 'INVALIDATED');
  assert.equal(earlyFail.resolvedAt, broken.time);
  const lateStrength = {...followThrough, time: candle(22, 10_050).time};
  assert.deepEqual(latest([...base, reaction, broken, lateStrength]).reactions.find(r => r.time === reaction.time), earlyFail);
  const quiet = Array.from({length: 5}, (_, i) => candle(i + 21, 10_050, {high: 10_080, low: 10_010}));
  assert.equal(latest([...base, reaction, ...quiet.slice(0, -1)]).reactions[0].remaining, 1);
  const expired = latest([...base, reaction, ...quiet]).reactions[0];
  assert.equal(expired.phase, 'EXPIRED');
  const afterExpiry = {...followThrough, time: candle(26, 10_050).time};
  assert.deepEqual(latest([...base, reaction, ...quiet, afterExpiry]).reactions.find(r => r.time === reaction.time), expired);
});

test('future, unclosed or missing candles cannot create volume evidence or confirm', () => {
  const bars = [...base, reaction, followThrough];
  const beforeClose = followThrough.time * 1000 + 7 * 3600_000;
  const canSee = readVsaContext(bars, beforeClose);
  assert.equal(canSee.excluded, true);
  assert.equal(canSee.time, reaction.time);
  assert.deepEqual(canSee.reactions, latest([...base, reaction]).reactions);
  assert.equal(vsaVolumeTiers(bars, beforeClose).has(followThrough.time), false);
  assert.equal(vsaVolumeTiers(bars, closed(base.at(-1)!)).size, 0);
  const incomplete = latest([...base, reaction, {...followThrough, volume: 0}]);
  assert.equal(incomplete.time, followThrough.time);
  assert.equal(incomplete.rvol, null);
  assert.equal(incomplete.reactions[0].phase, 'WATCH');
  assert.equal(latest(bars.slice(1)).reactions.length, 0);
});
