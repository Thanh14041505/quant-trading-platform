import test from 'node:test';
import assert from 'node:assert/strict';
import { neighbors, stats } from '../src/research/analog.mjs';
test('analogues require completed observation before origin, unique dates and enough samples', () => {
  const ticket = { vector: [0, 1, 2, 3], session: '2026-01-01', score: 50 };
  const row = {
    ticket,
    result: { state: 'CLOSED', knownOn: '2026-01-20', barrier: 'TP1', netPct: 2, held: 3 }
  };
  assert.equal(neighbors({ ...ticket, session: '2026-01-20' }, [row]).length, 0);
  assert.equal(neighbors({ ...ticket, session: '2026-01-21' }, [row, row]).length, 1);
  assert.ok(!('band' in stats([row])));
  const s: any = stats(Array(30).fill(row));
  assert.ok(s.band && s.band[0] < 100);
  assert.equal(s.mean, 2);
});
