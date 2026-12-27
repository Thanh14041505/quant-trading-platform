import test from 'node:test';
import assert from 'node:assert/strict';
import {FAMILIES} from '../src/overview/families';
import {EXACT_SMART_PRESETS} from '../src/smart-filters';

test('mỗi rule thuộc đúng một họ, không sót',()=>{
  const all=FAMILIES.flatMap(f=>f.ids);
  assert.equal(new Set(all).size,all.length);
  assert.deepEqual([...all].sort(),EXACT_SMART_PRESETS.map(p=>p.id).sort());
});
