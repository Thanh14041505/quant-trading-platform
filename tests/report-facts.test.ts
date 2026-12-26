import test from 'node:test';
import assert from 'node:assert/strict';
import {numericFact,reportRevision} from '../src/decision/facts';
test('Số 0, mốc ICT và hai đơn vị epoch',()=>{
 const observedAt=Date.parse('2026-12-21T00:01:00+07:00');
 const meta={source:'fixture',observedAt,unit:'VND' as const};
 const zero=numericFact(0,meta);
 assert.equal(zero.value,0);
 assert.equal(zero.observedDay,'2026-12-21');
 assert.deepEqual(numericFact(0,{...meta,observedAt:observedAt/1000}),zero);
 for(const n of [null,undefined,NaN,Infinity])assert.equal(numericFact(n,meta).state,'MISSING');
 for(const state of ['NA','STALE','PENDING','CONFLICT','ERROR'] as const)
   assert.equal(numericFact(2,meta,state).value,null);
 assert.equal(reportRevision('r',null,[zero]).strict,false);
 assert.notEqual(reportRevision('r','1',[zero]).id,reportRevision('r','1',[numericFact(1,meta)]).id);
});
