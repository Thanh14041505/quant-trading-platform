import test from 'node:test';
import assert from 'node:assert/strict';
import {exitDates} from '../src/signal-events/exit-horizons';
import {vnDateFromUnix} from '../src/quant/dates';

test('xác nhận ATR và MA từ các nến đã đóng, tương lai không đổi tín hiệu cũ',()=>{
 const bars=Array.from({length:32},(_,i)=>{
  const close=i<25?100+i:90-i;
  return {time:1793000000+i*86400,close,high:close+1,low:close-1,open:close,volume:100};
 });
 const full=exitDates(bars,20,10),early=exitDates(bars.slice(0,26),20,10);
 const end=vnDateFromUnix(bars[25].time);
 assert.deepEqual([...full.ma].filter(d=>d<=end),[...early.ma]);
 assert.deepEqual([...full.atr].filter(d=>d<=end),[...early.atr]);
 assert.equal(early.ma.has(end),true);
 assert.equal(early.atr.has(end),true);
});
