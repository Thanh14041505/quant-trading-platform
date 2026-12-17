import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reversalConfirmations,confirmationLabel,reversalConfig} from '../src/alpha/reversal';
import {TURN_WEIGHTS,weightsOk} from '../src/recommend/config';
import {scoreGroup} from '../src/recommend/engine';

test('TURN-1 · giá giảm không được xác nhận vì đã rẻ',()=>{
 const series=Array.from({length:100},(_,i)=>({time:1600000000+86400*i,high:12000-i*10,low:11900-i*10,close:11900-i*10,open:12000-i*10,volume:1e6}));
 const none=reversalConfirmations(series,series);
 assert.equal(none.count,0);
 assert.equal(reversalConfirmations(series,series,true).count,1);
 assert.match(confirmationLabel(0),/chưa đủ/);
 assert.match(confirmationLabel(3),/có xác nhận/);
 const recovered=series.map((b,i)=>i<89?b:{...b,high:12500,close:12500});
 const read=reversalConfirmations(recovered,series);
 assert.ok(read.relative&&read.flow&&read.reclaim);
 assert.equal(reversalConfirmations(recovered,series.slice(0,-1)).relative,false);
 assert.ok(weightsOk(TURN_WEIGHTS));
 const points=Array.from({length:5},(_,i)=>{
  const factors=Object.fromEntries(Object.keys(TURN_WEIGHTS).map(k=>[k,{label:k,detail:'',v:k==='confirm'?i/4:.6}]));
  const raw=scoreGroup(TURN_WEIGHTS,factors).score;
  return i<reversalConfig.minimum?Math.min(reversalConfig.cap,raw):raw;
 });
 assert.deepEqual(points,[...points].sort((a,b)=>a-b));
 assert.equal(points[0],20);
});
