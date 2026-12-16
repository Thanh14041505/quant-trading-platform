import test from 'node:test';
import assert from 'node:assert/strict';
import { sensitivity, flowState, liquidityRead } from '../src/research/market.mjs';
test('asymmetry, outlier removal and insufficient signs', () => {
  const x = sensitivity([1, -1, 1, -1, 2], Array(5).fill(1e9), 5);
  assert.ok(Math.abs(x.asym! - 1 / 7) < 1e-6);
  assert.equal(x.trim, 100);
  assert.equal(sensitivity(Array(5).fill(1), Array(5).fill(1e9), 5).asym, null);
});
test('red stocks despite a rising benchmark', () => {
  const x = liquidityRead(
    Array.from({ length: 8 }, () => ({ change: -3, volume: 100, values: Array(252).fill(10) })),
    8,
    1
  );
  assert.ok(x.divergence);
  assert.equal(flowState(x, 1.5), 'Bán tháo');
});
