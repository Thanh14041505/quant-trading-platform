import test from 'node:test';
import assert from 'node:assert/strict';
import {topBuyers} from '../src/decision/flow-conclusion';

const dates=['2026-12-17','2026-12-18','2026-12-21','2026-12-22','2026-12-23'];
const rows=(symbol:string,f:number|null,p:number|null)=>dates.map(date=>({symbol,date,f,p}));
const opts={asOf:dates[4],clock:Date.parse(dates[4]+'T16:00:00+07:00'),calendar:dates,scope:['AAA','BBB','CCC']};
test('Cộng đủ hai bên, giữ cột thiếu và tách mã ngoài rổ',()=>{
 const r=topBuyers([...rows('AAA',1e9,null),...rows('BBB',1,1),...rows('CCC',-1,0),...rows('DDD',100,100)],opts,new Map());
 assert.deepEqual(r.buyers.map(b=>b.symbol),['BBB']);
 assert.equal(r.partial[0].prop,null);
 assert.equal(r.partial[0].foreign,5e9);
 assert.equal(r.partial[0].total,null);
 assert.equal(r.negative[0].prop,0);
 assert.equal(r.negative[0].total,-5);
});
test('Mất cả phiên, trùng, biết muộn và sai ngày chốt không được xếp tổng',()=>{
 const data=rows('AAA',2,-1);
 for(const sample of [data.filter(r=>r.date!==dates[2]),[...data,data[2]],
  data.map(r=>({...r,pSource:{source:'CafeF' as const,fetchedAt:opts.clock+1}}))]){
  assert.equal(topBuyers(sample,opts,new Map()).buyers.length,0);
 }
 assert.equal(topBuyers(data,{...opts,asOf:'2026-12-24'},new Map()).buyers.length,0);
 assert.equal(topBuyers(data,opts,new Map()).buyers[0].both,false);
 assert.equal(topBuyers(rows('AAA',0,0),opts,new Map()).flat.length,1);
});
