import test from 'node:test';
import assert from 'node:assert/strict';
import {bearishDivergenceVeto} from '../src/execution';
import {defaults} from '../src/model';

const d={confirmed:true,kind:'bear_reg',age:3};
test('chặn mua chỉ khi phân kỳ âm còn mới và có suy yếu',()=>{
 assert.equal(bearishDivergenceVeto(d,-.1,false,defaults),true);
 assert.equal(bearishDivergenceVeto(d,.1,true,defaults),true);
 assert.equal(bearishDivergenceVeto(d,.1,false,defaults),false);
 assert.equal(bearishDivergenceVeto({...d,age:11},-.1,true,defaults),false);
});

test('Hành vi hiện hữu coi tuổi thiếu hay âm là còn mới',()=>{
 for(const age of [null,-1,0,3,4,10,11]){
  assert.equal(bearishDivergenceVeto({...d,age},-.1,false,defaults),age!==11);
  assert.equal(bearishDivergenceVeto({...d,age},null,false,defaults),false);
  assert.equal(bearishDivergenceVeto({...d,age,confirmed:false},-.1,true,defaults),false);
 }
});
