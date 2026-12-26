import test from 'node:test';
import assert from 'node:assert/strict';
import {holdingWarnings} from '../src/research/holding-warnings';

const bars=(step:number)=>Array.from({length:30},(_,i)=>({time:i*86400,open:100,high:100,low:100,close:100+i*step,volume:1}));
test('cảnh báo mã yếu và bị bán, không đoán khi thiếu dữ liệu',()=>{
  assert.equal(holdingWarnings(bars(-1),bars(.5),{foreign:-1,prop:-2}).length,3);
  assert.deepEqual(holdingWarnings(bars(1),bars(.5),{foreign:-1,prop:null}),[]);
  assert.deepEqual(holdingWarnings(bars(1).slice(0,5),bars(.5)),[]);
});
