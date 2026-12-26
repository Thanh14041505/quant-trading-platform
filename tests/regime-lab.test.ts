import {sessionInterval,sleeveDrawdown,walkForward} from "../src/overview/regime-validation";
import type {Strategy,Trade} from "../src/overview/regime-lab";
import test from 'node:test';
import assert from 'node:assert/strict';
import {regimeSeries,simulate,regimeReport} from '../src/overview/regime-lab';

const bars=(n:number)=>Array.from({length:n},(_,i)=>{const close=100+i*.5;return {time:(i+1)*86400,open:close-.2,high:close+.1,low:close-.4,close,volume:i%25===0?5000:1000};});
const quote={symbol:'AAA',industry:'Thép',sessions:bars(320)} as any;

test('gắn nhãn chỉ khi đủ lịch sử và không nhìn trước',()=>{
  const full=regimeSeries(bars(320),[quote]);
  assert.equal(full[203],null);
  assert.equal(full.at(-1),'STRONG_BULL');
  const cut=regimeSeries(bars(260),[{...quote,sessions:bars(260)}]);
  assert.deepEqual(cut,full.slice(0,260));
});
test('lệnh vào sau tín hiệu và thống kê được',()=>{
  const trades=simulate(quote,regimeSeries(bars(320),[quote]));
  assert.ok(trades.length>0&&trades.every(t=>t.entry>204));
  assert.equal(regimeReport(bars(320),[quote]).current,'STRONG_BULL');
  assert.equal(regimeReport(bars(100),[{...quote,sessions:bars(100)}]).current,null);
});

test('lệnh thoát được hoãn qua phiên khóa sàn và ghi nhận sụt vốn trong thời gian chờ',()=>{
  const sessions=bars(85).map(b=>({ ...b,open:30_000,close:30_000,high:30_000,low:30_000,volume:1000 }));
  sessions[52]={...sessions[52],close:30_500,high:30_500,volume:4000};
  sessions[56]={...sessions[56],close:29_000,low:29_000};
  sessions[57]={...sessions[57],open:26_970,close:26_970,high:26_970,low:26_970};
  sessions[58]={...sessions[58],open:27_000,close:27_000};
  const trade=simulate({...quote,sessions},sessions.map(()=>'BULL')).find(t=>t.strategy==='breakout');
  assert.equal(trade?.entry,53);
  assert.equal(trade?.exit,58);
  assert.ok(trade!.marks[4]<0.91);
  assert.ok(sleeveDrawdown([trade!],1)>9);
});

test('walk-forward bỏ lệnh huấn luyện qua ranh giới và trả thiếu nếu ít phiên độc lập',()=>{
  const trade=(strategy:Strategy,signal:number,exit:number,r:number):Trade=>({
    symbol:'AAA',industry:null,strategy,regime:'BULL',signal,entry:signal+1,exit,r,net:r,marks:[1+r/100],
  });
  const resolved=trade('breakout',55,59,1),leaks=trade('pullback',58,65,100);
  const a=trade('breakout',61,66,.2),b=trade('pullback',61,66,1);
  const report=walkForward([resolved,leaks,a,b],'BULL',0,80,1);
  assert.deepEqual(report.tested,[a]);
  assert.equal(sessionInterval(report.tested),null);
  const repeated=Array.from({length:10},(_,i)=>trade('breakout',70+i,82+i,1));
  assert.deepEqual(sessionInterval(repeated),[1,1]);
});
