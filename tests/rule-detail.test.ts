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

import {todayPicks} from '../src/overview/today-picks';
test('ngành dương không biến mã lỗ cả 5 lệnh thành ứng viên mặc định',()=>{
  const d=emptyDetail();
  addTrades(d,trades('AAA',60,.5),'BEAR',0);
  addTrades(d,trades('BBB',5,-.3),'BEAR',0);
  const {fits}=finishDetail(d,'BEAR');
  const today=[{symbol:'BBB',key:'MA_FAST'}];
  const b=todayPicks(fits,today,true)[0].best;
  assert.ok(b.solid&&b.score>0&&b.avgR<0&&b.win===0);
  assert.deepEqual(todayPicks(fits,today,false),[]);
});
test('không gom các mã thiếu ngành thành một ngành giả',()=>{
  const d=emptyDetail();
  for(const [symbol,r] of [['AAA',1],['BBB',-.3]] as const)
    addTrades(d,trades(symbol,10,r).map((t:any)=>({...t,industry:null})),'BEAR',0);
  assert.deepEqual(finishDetail(d,'BEAR').fits.map(f=>f.symbol),['AAA']);
});

test('chi tiết giữ tối đa 5 mã nhiều lệnh, tách từng trạng thái dù khác phiên hiện tại',()=>{
  const d=emptyDetail();
  for(let i=1;i<=7;i++)addTrades(d,trades('M'+i,i,-i),'BULL',0);
  const report=finishDetail(d,'BULL');
  assert.deepEqual(report.stats.MA_FAST.BEAR!.samples.map(s=>s.symbol),['M7','M6','M5','M4','M3']);
  assert.equal(report.stats.MA_FAST.BULL,undefined);
  assert.equal(report.fits.length,0);
});
