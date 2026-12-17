import assert from 'node:assert/strict';
import test from 'node:test';
import {trendFrame,trendMatrix} from '../src/alpha/trend-matrix';
const bars=(price:(i:number)=>number)=>Array.from({length:300},(_,i)=>{
 const v=price(i);
 return {open:v,close:v,low:v-10,high:v+10,volume:1e6,time:1600000000+86400*i};
});
test('TREND-1 · MA, cấu trúc, trạng thái và giới hạn tuổi',()=>{
 const state=(fn:(i:number)=>number)=>trendFrame(bars(fn),'D').state;
 assert.equal(state(i=>10000+i*30),'UPTREND');
 assert.equal(state(i=>30000-i*30),'DOWNTREND');
 assert.equal(state(()=>10000),'BASE');
 assert.equal(state(i=>10000+i*40+700*Math.sin((i-299)*2*Math.PI/25-Math.PI/2)),'PULLBACK');
 const top=bars(()=>10000);
 top[283].high=10450;top[296].high=10300;
 assert.equal(trendFrame(top,'D').state,'TOP');
 const turning=bars(i=>10000+(i>295?50:0));
 turning[284].low=9800;turning[294].low=9900;
 assert.equal(trendFrame(turning,'D').state,'TURNING_UP');
 const row=trendFrame(bars(i=>10000+i*30),'D');
 assert.equal(row.ageBars,60);
 assert.equal(row.changedRecently,false);
});
test('TREND-1 · thiếu nến và tính nhất quán khi cắt lịch sử sau ngày chốt',()=>{
 const c=bars(i=>10000+i*30);
 assert.equal(trendFrame(c.slice(0,204),'D').state,'NO_DATA');
 const clock=c[272].time*1000;
 const cut=trendMatrix(c.slice(0,273),clock);
 assert.deepEqual(trendMatrix(c,clock),cut);
 assert.equal(cut.M.state,'NO_DATA');
});
