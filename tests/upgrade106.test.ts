import test from 'node:test';
import assert from 'node:assert/strict';
import { resistance, extremes } from '../src/research/radar.mjs';
test('matched index returns have unit downside beta and 100% capture', () => {
  const bars = Array.from({ length: 121 }, (_, i) => ({
    close: 100 + (i % 7) + i / 100,
    volume: 11,
    high: 110,
    low: 99
  }));
  const returns = bars.slice(1).map((b, i) => 100 * (b.close / bars[i].close - 1));
  const r = resistance(
    { bars, volume: 11, price: bars.at(-1)!.close, values: bars.map(() => 1e9), returns },
    bars
  )!;
  assert.equal(r.beta, 1);
  assert.equal(r.down, 100);
  assert.equal(r.rates, 0);
  assert.equal(extremes([], bars, 10, null), null);
});
