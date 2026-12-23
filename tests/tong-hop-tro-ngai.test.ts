import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeBlockers} from '../src/decision/blocker-summary';

test('phân biệt số mã vướng và số mã chỉ vướng một nhóm',()=>{
 const rows=summarizeBlockers([
  {symbol:'AAA',gates:[{id:'liquidity'},{id:'data'}]},
  {symbol:'BBB',gates:[{id:'rr'},{id:'focus'}]},
  {symbol:'CCC',gates:[{id:'rr'}]},
 ]);
 const by=(g:string)=>rows.find(r=>r.group===g)!;
 assert.deepEqual([by('Biên lời và R:R').affected,by('Biên lời và R:R').only],[2,1]);
 assert.equal(by('Dữ liệu và thanh khoản').only,1);
 assert.equal(by('Điểm ưu tiên Focus').only,0);
});
