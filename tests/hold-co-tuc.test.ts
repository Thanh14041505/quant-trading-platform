import test from 'node:test';
import assert from 'node:assert/strict';
import {holdConclusion} from '../src/decision/hold-conclusion';

// Dữ liệu tối thiểu: chỉ các trường hàm thực sự đọc.
const p=(symbol:string,price:number,eligible=false)=>({symbol,price,score:70,stop:9,thesis:'t',label:'l',
 buyZone:[10,11],rangeEntry:{state:'IN_RANGE'},incomePlan:{eligible,detail:'d'}}) as any;
const report=(x:object)=>({hold:[],holdWatch:[],technicalHold:[],missingFinancials:[],...x}) as any;

test('tách cổ tức, xếp mã trong vùng trước',()=>{
 const c=holdConclusion(report({hold:[p('BBB',12),p('AAA',10.5),p('CCC',10.5,true)]}));
 assert.deepEqual(c.income.map(x=>x.symbol),['CCC']);
 assert.deepEqual(c.hold.map(x=>x.symbol),['AAA','BBB']);
 assert.equal(c.hold[1].status,'CHỜ GIÁ');
});
test('chỉ hiện PTKT khi chưa có mã đạt cơ bản',()=>{
 assert.equal(holdConclusion(report({technicalHold:[p('AAA',10)]})).technicalOnly.length,1);
 assert.equal(holdConclusion(report({technicalHold:[p('AAA',10)],hold:[p('BBB',10)]})).technicalOnly.length,0);
});
