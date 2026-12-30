import test from 'node:test';
import assert from 'node:assert/strict';
import {isFundFresh} from '../src/hold/fresh.mjs';

test('cơ bản trễ tối đa 2 phiên, tính qua cuối tuần, không nhận ngày tương lai',()=>{
  assert.ok(isFundFresh('2026-12-30','2026-12-30'));
  assert.ok(isFundFresh('2026-12-29','2026-12-30'));
  assert.ok(isFundFresh('2026-12-24','2026-12-28'));
  assert.ok(!isFundFresh('2026-12-25','2026-12-30'));
  assert.ok(!isFundFresh('2026-12-31','2026-12-30'));
  assert.ok(!isFundFresh(undefined,'2026-12-30'));
});
