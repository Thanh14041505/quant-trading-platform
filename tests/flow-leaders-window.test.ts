import test from 'node:test';
import assert from 'node:assert/strict';
import {flowLeaders} from '../src/overview/flow-leaders';
test('Không có lịch thì không có bảng xếp hạng thay thế',()=>{
 const result=flowLeaders(['AAA'],{},[],Date.UTC(2026,11,25));
 assert.equal(result.missing,1);
 assert.deepEqual([result.inflow,result.fresh,result.outflow],[[],[],[]]);
});
