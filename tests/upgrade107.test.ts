import test from 'node:test';
import assert from 'node:assert/strict';
import { rotation } from '../src/research/rotation.mjs';
test('rotation uses stable constituents and rejects missing coverage', () => {
  const bars = Array.from({ length: 46 }, () => ({ close: 10 }));
  const rows = ['A', 'B', 'C'].map((symbol) => ({
    symbol,
    industry: 'Bank',
    bars: [...bars.slice(1), { close: 11 }],
    values: [1],
    volume: 1
  }));
  const scope = ['A', 'B', 'C', 'D', 'E'],
    m = Object.fromEntries(scope.map((s) => [s, { name: 'Bank' }]));
  assert.equal(rotation(rows, bars, scope, m).length, 0);
  const g = rotation(rows, bars, scope.slice(0, 4), m)[0];
  assert.equal(g.zone, 'Dẫn dắt');
  assert.equal(g.path[5].rs, 0);
  assert.equal(Math.round(g.rs), 10);
});
