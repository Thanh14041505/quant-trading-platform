import test from 'node:test';
import assert from 'node:assert/strict';
import {remainingSeconds} from '../src/overview/families-run';

test('chỉ ước lượng sau khi khởi động và trước tổng hợp',()=>{
  assert.equal(remainingSeconds(1,10,1000),null);
  assert.equal(remainingSeconds(5,15,5000),10);
  assert.equal(remainingSeconds(15,15,15000),null);
});
