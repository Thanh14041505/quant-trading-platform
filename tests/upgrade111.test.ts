import test from 'node:test';
import assert from 'node:assert/strict';
import { ledger, risk } from '../src/research/portfolio.mjs';
test('average cost, rights, dividends, partial sale and absent prices', () => {
  const day = '2026-01-01',
    events = ['MUA,10,100,10', 'TANG,10,0', 'CT,10,10,5', 'BAN,10,60,1']
      .map((x) => day + ',ABC,' + x)
      .join('\n');
  const r = ledger(events, day);
  assert.ok('stocks' in r);
  assert.equal(r.realized, 94);
  assert.equal(r.cash, 95);
  assert.equal(r.stocks![0].basis, 505);
  assert.ok('error' in ledger(events + '\n' + day + ',ABC,BAN,11,50', day));
  assert.ok('error' in ledger(events, '2025-12-31'));
  assert.equal(risk([{ value: null }], []), null);
});
test('fixed-weight index replication and tail risk', () => {
  const bars = Array.from({ length: 101 }, (_, i) => ({ close: 100 + (i % 10) }));
  const returns = bars.slice(1).map((b, i) => 100 * (b.close / bars[i].close - 1));
  const p = { value: 1, verified: true, returns };
  const s = risk([p, p], bars)!;
  assert.equal(s.beta, 1);
  assert.ok(s.es >= s.valueAtRisk && s.dd < 0);
  assert.equal(s.pairs[0].corr, 1);
});
