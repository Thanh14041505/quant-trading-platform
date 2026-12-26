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
