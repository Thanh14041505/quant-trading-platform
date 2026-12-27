import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDetail,addTrades,finishDetail} from '../src/overview/rule-detail';

const trades=(symbol:string,n:number,r:number)=>Array.from({length:n},(_,i)=>({symbol,industry:'Thép',strategy:'MA_FAST',regime:'BEAR',signal:i,r,net:r})) as any;
test('gộp theo rule, mã ít lệnh co về ngành',()=>{
  const d=emptyDetail();
  addTrades(d,trades('AAA',40,.1),'BEAR',0);
  addTrades(d,trades('BBB',5,1),'BEAR',0);
  const out=finishDetail(d,'BEAR');
  assert.equal(out.stats.MA_FAST.BEAR!.n,45);
  assert.equal(out.stats.MA_FAST.BEAR!.solid,true);
  const b=out.fits.find(f=>f.symbol==='BBB')!;
  assert.ok(b.score<b.avgR&&b.score>.2);
});
