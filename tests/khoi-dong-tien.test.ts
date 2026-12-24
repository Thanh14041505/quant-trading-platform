import test from 'node:test';
import assert from 'node:assert/strict';
import {topBuyers} from '../src/decision/flow-conclusion';

const dates=['2026-12-17','2026-12-18','2026-12-21','2026-12-22','2026-12-23'];
const rows=(symbol:string,f:number|null,p:number|null)=>dates.map(date=>({symbol,date,f,p}));

test('cộng 5 phiên, ưu tiên mã đã nằm trong danh sách, thiếu dữ liệu để trống',()=>{
 const {buyers}=topBuyers([...rows('AAA',10,null),...rows('BBB',1,1),...rows('CCC',-1,0)],'2026-12-23',new Map([['BBB',['Hold']]]));
 assert.deepEqual(buyers.map(b=>b.symbol),['BBB','AAA']);
 assert.equal(buyers[1].prop,null);
 assert.equal(buyers[1].foreign,50);
});
test('dữ liệu chưa tới phiên đang xem thì không hiện',()=>
 assert.equal(topBuyers(rows('AAA',10,1),'2026-12-24',new Map()).buyers.length,0));
