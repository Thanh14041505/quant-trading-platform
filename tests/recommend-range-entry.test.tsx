import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {defaults} from '../src/model';
import {netRewardRisk} from '../src/execution';
import {rangeEntry} from '../src/recommend/range-entry';
import {RangeEntryDetails} from '../src/recommend/RangeEntryDetails';

test('BVB 11/12 quote has no qualifying buy price in the observed base', () => {
  const stop=10250*.97;
  const read=rangeEntry([10250,10570.07],stop,10400,[{price:10650,source:'Đỉnh nền tích lũy'}],defaults);
  assert.equal(read.state,'THIN_REWARD');
  assert.equal(read.resistance?.price,10650);
  assert.equal(read.entry,null);
  assert.equal(Math.floor(read.maxEntry!),10188);
  assert.equal(read.economics?.netRR.toFixed(2),'0.36');
  assert.equal(read.economics?.netGainPct.toFixed(2),'1.79');
  assert.equal(read.economics?.netLossPct.toFixed(2),'4.97');
  const screen=renderToStaticMarkup(<RangeEntryDetails read={read} stop={stop}/>);
  for (const expected of ['Cản gần','10.65','9.94','0.36','1.30','10.188 đ','dưới vùng quan sát']) {
    assert.ok(screen.includes(expected),expected);
  }
  assert.ok(!screen.includes('Vùng giá đủ biên'));
});

test('A feasible pullback is capped by the nearest known barrier and fees', () => {
  const overhead=[{price:12400,source:'Đỉnh xa'},{price:11100,source:'Cản gần'}];
  const zone:[number,number]=[10000,10900];
  const read=rangeEntry(zone,9500,10600,overhead,defaults);
  assert.equal(read.state,'WAIT_PULLBACK');
  assert.equal(read.resistance?.price,11100);
  assert.ok(read.entry);
  assert.equal(read.entry[0],zone[0]);
  assert.ok(netRewardRisk(read.entry[1],9500,11100,defaults)>=defaults.minRR);
  assert.ok(netRewardRisk(read.entry[1]+1,9500,11100,defaults)<defaults.minRR);
  assert.equal(rangeEntry(zone,9500,read.entry[1],overhead,defaults).state,'IN_RANGE');
  const passed=rangeEntry(zone,9500,11100,overhead,defaults);
  assert.equal(passed.state,'TARGET_PASSED');
  assert.equal(passed.entry,null);
  assert.equal(rangeEntry(zone,9500,9400,overhead,defaults).state,'INVALIDATED');
  assert.equal(rangeEntry(zone,9500,10500,[],defaults).state,'NO_LEVELS');
});

import {rangePlan} from '../src/recommend/range-plan';
import {heldRetest,retestStop,supportStop} from '../src/risk-levels';
import type {Feed} from '../src/model';

const quoteDate='2026-12-11',at=Date.parse(quoteDate+'T17:00:00+07:00');
const sample:Feed={source:'VNDirect',sessionDate:quoteDate,cached:false,fetchedAt:at,
 candles:Array.from({length:32},(_,i)=>({time:Date.parse(quoteDate)/1000-(31-i)*86400,
   open:19800,low:19600,high:20000,close:19800,volume:1234}))};
const settings={...defaults,minRR:1.25,minProfitPct:5.5};

test('HPG-style range keeps TP1 and separates R:R on the actual pullback from R:R at the quote',()=>{
 const plan=rangePlan({feed:sample,price:19800,reference:[19350,20478],settings,
   barriers:[{price:20500,source:'base'},{price:21500,source:'swing'}],projection:21650});
 assert.equal(plan.stop,19150);
 const {read}=plan;
 assert.equal(read.state,'WAIT_PULLBACK');
 assert.equal(read.resistance?.price,20500);
 assert.equal(read.next?.price,21500);
 assert.deepEqual(read.entry,[19350,19431]);
 assert.ok(read.economics!.netRR<1&&read.atEntry!.netRR>2);
 const text=renderToStaticMarkup(<RangeEntryDetails read={read} stop={plan.stop}/>);
 assert.match(text,/TP2 tham khảo/);assert.match(text,/Tại giá vào tối đa/);
 const thin=rangePlan({feed:sample,price:19800,reference:[19350,20100],settings,
   barriers:[{price:20100,source:'wall'}],projection:50000});
 assert.equal(thin.read.state,'THIN_REWARD');assert.equal(thin.read.entry,null);
 assert.equal(thin.stop,plan.stop);
});

test('a valid retest must hold from above and cannot lift a stop through its latest low',()=>{
 const bars=structuredClone(sample.candles);
 const last=bars.at(-1)!;
 assert.equal(heldRetest(bars,19700,400),null);
 last.close=20000;
 assert.equal(heldRetest(bars,19700,400),19600);
 assert.equal(retestStop(bars,19700,19650,400,18000),19400);
 assert.equal(retestStop(bars,19700,19650,400,19200),19200);
 bars.at(-2)!.close=19690;
 assert.equal(retestStop(bars,19700,19650,400,18000),18000);
 assert.ok(supportStop(19700,1200)<supportStop(19700,400));
 const provisional=rangePlan({feed:{...sample,candles:bars,fetchedAt:at-3 * 3600000},price:20000,reference:[18000,19700],settings,
   confirmedReclaim:19700,barriers:[{price:21000,source:'wall'}]});
 assert.equal(provisional.read.reference![0],18000);
});
