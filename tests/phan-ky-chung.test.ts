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
