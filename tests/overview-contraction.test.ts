import assert from 'node:assert/strict';
import test from 'node:test';
import {demoSeries} from '../src/quant/demo-data';
import {overviewMarket} from '../src/overview/market';
import {contraction} from '../src/overview/highlights';

function setup(age:number){
  const sessionDate='2026-12-11',fetchedAt=Date.parse(sessionDate+'T16:30:00+07:00');
  const bars=demoSeries('FPT',age+21,fetchedAt).map(b=>({...b,open:100,low:99,high:101,close:100,volume:100}));
  const index={sessionDate,fetchedAt,cached:false,source:'DEMO',candles:bars.slice()};
  const stock={...index,candles:bars};
  const origin=bars[20];
  Object.assign(origin,{high:108,low:98,close:106,volume:200});
  const after=bars.slice(21);
  after.forEach((b,i)=>Object.assign(b,{close:104,high:107,volume:i?120:160}));
  function read(){
    const q=overviewMarket({VNINDEX:index,FPT:stock},['FPT'],{},true).quotes[0];
    return q?contraction(q):null;
  }
  return {origin,after,read,index,stock};
}

test('Co KL · đủ hai phiên so sánh, không giới hạn ở 3/5 hay 26 nến',()=>{
  assert.equal(setup(1).read(),null);
  for(const age of [2,3,4,5,6,7,30,80,350]){
    const {origin,after,read}=setup(age);
    const row=read()!;
    assert.equal(row.age,age);
    assert.equal(row.time,origin.time);
    assert.equal(row.confirmedAt,after[1].time);
    assert.equal(row.ratio,2);
    assert.ok(Math.abs(row.confirmedDrop-30)<1e-9);
  }
});

test('Co KL · có thể xác nhận muộn, giữ nguyên nến gốc khi KL tăng lại nhưng chưa vượt nến nổ',()=>{
  const {after,origin,read}=setup(10);
  after.forEach(b=>b.volume=150);
  assert.equal(read(),null);
  after[9].volume=50;
  assert.equal(read()?.confirmedAt,after[9].time);
  after[3].volume=50;
  Object.assign(after[6],{volume:190,close:108,high:110});
  after[7].volume=0;
  const row=read()!;
  assert.equal(row.confirmedAt,after[3].time);
  assert.equal(row.time,origin.time);
  assert.ok(row.drop>0);
});

test('Co KL · đóng đúng biên, xuyên biên trong phiên hay mất 3% chưa phải thoát',()=>{
  const {read,after}=setup(7);
  Object.assign(after[2],{close:98,low:95});
  Object.assign(after[4],{close:108,high:112});
  assert.equal(read()?.age,7);
});

test('Co KL · vượt đỉnh hoặc thủng đáy trước hay sau xác nhận đều kết thúc, không hồi sinh',()=>{
  for(const close of [97,109]){
    for(const i of [0,1,6,7]){
      const {read,after}=setup(8);
      Object.assign(after[i],{close,high:110,low:96});
      assert.equal(read(),null);
    }
  }
});

test('Co KL · phiên chạy tiếp có thể là nến gốc mới và cần xác nhận riêng',()=>{
  const {after,read}=setup(9);
  Object.assign(after[5],{high:112,close:110,low:103,volume:400});
  after[6].volume=180;
  const row=read()!;
  assert.equal(row.time,after[5].time);
  assert.equal(row.age,3);
  assert.equal(row.confirmedAt,after[7].time);
});

test('Co KL · bỏ nến chưa chốt và không nối qua khoảng trống lịch giao dịch',()=>{
  const {after,index,stock,read}=setup(60);
  after[59].close=94;
  stock.fetchedAt-=3600e3;index.fetchedAt=stock.fetchedAt;
  assert.equal(read()?.age,59);
  stock.candles.splice(25,1);
  assert.equal(read(),null);
});

test('Co KL · một phiên KL vượt nến nổ thì loại khỏi danh sách',()=>{
  const {after,origin,read}=setup(5);
  assert.ok(read());
  after[3].volume=origin.volume+1;
  assert.equal(read(),null);
});

test('KL lúc xác nhận khác KL hiện tại, thoát khi vượt gốc',()=>{
 const {after,read}=setup(4);
 after[2].volume=200;
 for(const v of [199,200,201]){
  after[3].volume=v;
  const row=read();
  if(v===201){assert.equal(row,null);continue;}
  assert.ok(row);
  assert.equal(Math.round(row.confirmedDrop),30);
  assert.equal(Math.round(row.drop),15);
  assert.equal(row.lastVolume,v/2);
 }
});
