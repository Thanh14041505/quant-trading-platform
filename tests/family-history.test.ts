import test from 'node:test';
import assert from 'node:assert/strict';
import type {DecisionRun} from '../src/decision/record';
import type {Feed} from '../src/model';
import {savedUniverse} from '../src/overview/family-history';
import {regimeSeries,simulateSignals,familyReport} from '../src/overview/regime-lab';

const index=Array.from({length:320},(_,i)=>({
  time:(20000+i)*86400,open:100,high:101,low:99,close:100,volume:500,
}));
const date=(i:number)=>new Date(index[i].time*1000).toISOString().slice(0,10);
const run=(i:number,symbol:string,delay=0)=>({
  snapshot:{asOf:date(i),cutoffICT:date(i)+'T16:00:00+07:00',scope:[symbol],mode:'live'},
  observedAt:Date.parse(date(i)+'T16:15:00+07:00')+delay,
}) as DecisionRun;
const feed=(end:number)=>({source:'VNDirect',candles:index.slice(50,end),fetchedAt:Date.parse(date(319)+'T17:00:00+07:00')}) as Feed;

test('chọn rổ sớm nhất, bỏ bản muộn, vẫn chấm mã rời rổ và cho phép thoát sau đó',()=>{
  const data=savedUniverse(index,[run(215,'BBB',100),run(215,'AAA'),run(216,'BBB'),run(217,'BBB',86400000)],{AAA:feed(240),BBB:feed(320)},false);
  assert.deepEqual([data.days,data.expected,data.covered],[2,2,2]);
  const regimes=regimeSeries(index,data.quotes);
  assert.deepEqual(regimes.filter(Boolean),['NEUTRAL','NEUTRAL']);
  const trades=data.quotes.flatMap(q=>simulateSignals(q,regimes,['a'],()=>true).trades);
  assert.deepEqual(trades.map(t=>[t.symbol,t.signal,t.exit]),[['AAA',215,226],['BBB',216,227]]);
  assert.equal(savedUniverse(index,[run(215,'AAA')],{},true).days,0);
});
test('không nối qua phiên mất giá và không coi phiên thiếu rổ là trung tính',()=>{
  const broken=feed(320);
  broken.candles.splice(160,1);
  const data=savedUniverse(index,[run(215,'AAA')],{AAA:broken},false);
  assert.equal(data.covered,0);
  assert.ok(regimeSeries(index,data.quotes).every(r=>r===null));
});
test('kiểm định theo trạng thái đếm phiên vào riêng và chỉ chấm họ đã chọn ở đoạn trước',()=>{
  const trades=Array.from({length:32},(_,i)=>({strategy:'breakout',symbol:String(i),regime:'BULL' as const,
    signal:i<30?1:62,entry:i<30?2:63,exit:i<30?12:73,industry:null,marks:[.9,1.1],r:1,net:10} as const));
  const report=familyReport(index,32,index.map(()=>'BULL'),trades.map(t=>({...t,marks:[...t.marks]})),['breakout']);
  const row=report.validation.find(v=>v.regime==='BULL')!.byStrategy[0];
  assert.equal(row.days,1);
  assert.equal(row.n,2);
  assert.ok(row.drawdown!>0);
  assert.equal(row.interval,null);
  assert.equal(report.qualified.length,0);
});
