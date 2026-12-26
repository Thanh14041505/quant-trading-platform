import test from 'node:test';
import assert from 'node:assert/strict';
import {compareExit,replayExit,type ExitBar} from '../src/validation/frozen-replay';
const lot={id:'x',day:'2026-10-01',entry:20000,shares:200,stop:19000,buyFee:.001,sellFee:.002,slip:0,
 legs:[{price:21500,shares:100},{price:22500,shares:100}]};
function bar(d:number,l:number,h:number,o:number=20000):ExitBar{
 return {board:'HOSE',reference:o,sellable:true,bar:{time:Date.UTC(2026,9,d)/1000,open:o,close:o,high:h,low:l,volume:10000}};
}
test('Hai mốc cùng chạm phải xét SL trước. Tạm khóa giữ yêu cầu đến phiên bán được',()=>{
 const r=replayExit(lot,[{...bar(2,18900,22000),sellable:false},bar(5,17500,19000,18000)]);
 assert.equal(r.trace[0].qty,0);assert.equal(r.trace[1].fill,18000);assert.equal(r.trace[1].touchedOn,'2026-10-02');
 assert.equal(r.remaining,0);assert.ok(r.realized!<0);
});
test('TP từng chân và stop cuối phiên chỉ hiệu lực ngày kế tiếp',()=>{
 const r=compareExit(lot,[{...bar(2,19500,21600),nextStop:20100},bar(5,21000,23000,21500)]);
 assert.deepEqual(r.frozen.trace.map(x=>x.qty),[100,100]);
 assert.equal(r.preset2R.remaining,100);assert.equal(r.frozen.trace[1].before,20100);
 assert.throws(()=>replayExit({...lot,shares:100},[]));
 assert.equal(replayExit(lot,[]).realized,null);
});

import {blueSkyWindow,evidenceNote} from '../src/validation/desktop-policy';
test('Đỉnh trước ngày phá nền cố định, dữ liệu sau ngày khóa không ảnh hưởng',()=>{
 const candles=[1,2,3,4].map((d,i)=>bar(d,19000,20200+i*500,20000+i*500).bar);
 const read=blueSkyWindow(candles,'2026-10-03','2026-10-03',2);
 assert.deepEqual(read,blueSkyWindow(candles.slice(0,3),'2026-10-03','2026-10-03',2));
 assert.equal(read?.high,20700);assert.equal(read?.breakout,true);
 assert.equal(blueSkyWindow(candles,'2026-10-03','2026-10-03'),null);
 assert.match(evidenceNote(true,100,50),/Chỉ mô tả/);
});

import {compareHeld} from '../src/validation/frozen-replay';
test('A0–3 trên cùng lô. Ý định sau chốt không dùng giá ngày phát hiện. Chờ đến khi có quyền bán.',()=>{
 const held={...lot,symbol:'POW'},days=['2026-10-02','2026-10-05','2026-10-06'];
 const rows=['A0','A1','A2','A3'].flatMap((variant,i)=>days.map((day,j)=>({variant,day,sell:i>1&&!j,symbol:'POW'})));
 const bars=[bar(2,19600,20500),{...bar(5,19500,20100),sellable:false},bar(6,19300,20200,19500)];
 const results=compareHeld(held,bars,days,rows);
 assert.deepEqual(results.map(x=>x.frozen.remaining),[200,200,0,0]);
 const events=results[2].frozen.trace;
 assert.equal(events[0].qty,0);
 assert.equal(events[1].blockedBy,'NOT_SELLABLE');
 assert.equal(events[2].detected,days[0]);
 assert.equal(events[2].filledOn,days[2]);
 assert.equal(events[2].fill,19500);
 assert.equal(events[2].reason,'INTENT');
 assert.throws(()=>compareHeld(held,bars,days,rows.slice(1)));
 assert.throws(()=>compareHeld(held,bars.slice(1),days,rows));
 assert.throws(()=>replayExit({...held,day:'2026-02-31'},bars));
});
