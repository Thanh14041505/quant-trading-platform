import test from 'node:test';
import assert from 'node:assert/strict';
import {stage2Read,tranches,stageExit} from '../src/recommend/hold-stage2';
import {defaults,type Feed} from '../src/model';
import {rangePlan} from '../src/recommend/range-plan';
import {vnDateFromUnix as day} from '../src/quant/dates';

const weekly=Array.from({length:51},(_,i)=>{
 const price=Math.min(10000,6000+110*i);
 return {time:Date.parse('2024-01-05')/1000+604800*i,open:price,close:price,high:price+200,low:price-200,volume:1e6};
});
weekly[50]={...weekly[50],open:10100,high:10500,close:10400,low:10000,volume:2e6};
test('WEEK-1 · phá nền phải có khối lượng và RS, không đuổi quá 3%',()=>{
 const rs={rating:80},x=stage2Read(weekly,weekly,rs);
 assert.equal(x.state,'BREAKOUT');
 assert.ok(x.zone&&x.zone[1]<=x.ceiling!*1.03);
 assert.equal(stage2Read(weekly,weekly,{rating:60}).state,'BASE');
 assert.equal(stage2Read(weekly.map(b=>({...b,volume:1e6})),weekly,rs).state,'BASE');
 assert.equal(stage2Read(weekly,[{...weekly[50],close:11000}],rs).state,'EXTENDED');
 assert.equal(stage2Read(weekly.slice(0,-1),weekly,rs).state,'BASE');
 assert.ok(stageExit([...weekly,{...weekly[50],close:8000}],45));
});
test('WEEK-1 · không kích hoạt khi thiếu tuần hoặc xuyên SL',()=>{
 for(const w of [[],weekly]){
  const x=tranches(w,[9800,10100],11000,{rating:90},true);
  assert.equal(x.reduce((s,t)=>s+t.pct,0),100);
  assert.ok(x.every(t=>!t.ready));
 }
});
test('WEEK-1 · đệm tuần chỉ áp dụng cho Hold và có đường lui thiếu dữ liệu',()=>{
 const input=(kind:'HOLD'|'BASE'|'PROBE',enabled:boolean,bars=weekly)=>{
  const last=bars.at(-1)!;
  const feed:Feed={candles:bars,source:'VNDirect',fetchedAt:(last.time+40000)*1000,cached:false,sessionDate:day(last.time)};
  return rangePlan({kind,feed,settings:{...defaults,alphaHold:enabled},price:last.close,reference:[10000,10200],barriers:[{price:14000,source:'cản'}]});
 };
 for(const k of ['BASE','PROBE'] as const)assert.equal(input(k,true).stop,input(k,false).stop);
 assert.ok(input('HOLD',true).stop!<input('HOLD',false).stop!);
 assert.match(input('HOLD',true,weekly.slice(-10)).read.stopBasis!,/Thiếu ATR tuần/);
});
