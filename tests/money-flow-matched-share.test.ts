import assert from 'node:assert/strict';
import test from 'node:test';
import {moneyFlowMatchedShares} from '../src/money-flow/matched-share';
import type {Feed} from '../src/model';

const days=Array.from({length:10},(_,i)=>`2026-11-${String(i+16).padStart(2,'0')}`);
function feed(values:(number|null)[]):Feed {
  const fetchedAt=Date.parse(days.at(-1)+'T17:00:00+07:00');
  return {candles:[],source:'VNDirect',fetchedAt,sessionDate:days.at(-1)!,cached:false,
    activity:{source:'VNDirect stock_prices',fetchedAt,rows:days.map((date,i)=>({date,matchedValue:values[i],
      matchedVolume:null,putThroughValue:1000,putThroughVolume:null}))}};
}
const steady=Array<number>(10).fill(100);

test('matched turnover share uses the same covered cohort and separates one peak day from persistent share gains',()=>{
  const feeds={SPIKE:feed([100,100,100,100,100,75,75,500,75,75]),
    EVEN:feed([100,100,100,100,100,175,175,175,175,175]),PEER:feed(steady),HOLE:feed([...steady.slice(0,-1),null])};
  const read=moneyFlowMatchedShares(feeds,Object.keys(feeds),days);
  assert.equal(read.covered,3);
  assert.equal(read.expected,4);
  assert.equal(read.bySymbol.HOLE,undefined);
  assert.ok(read.bySymbol.SPIKE.deltaPp>0&&read.bySymbol.SPIKE.exPeakDeltaPp<0);
  assert.equal(read.bySymbol.SPIKE.aboveBaseline,1);
  assert.equal(read.bySymbol.SPIKE.peakDay,days[7]);
  assert.ok(read.bySymbol.EVEN.deltaPp>0&&read.bySymbol.EVEN.exPeakDeltaPp>0);
  assert.equal(read.bySymbol.EVEN.dailyAverage,175);
});

test('matched turnover never substitutes agreements or OHLCV for absent dates and keeps explicit zero',()=>{
  const feeds={A:feed([...steady.slice(0,-1),0]),B:feed(steady),C:feed(steady)};
  assert.equal(moneyFlowMatchedShares(feeds,['A','B','C'],days).bySymbol.A.dailyAverage,80);
  assert.deepEqual(moneyFlowMatchedShares(feeds,['A','B'],days).bySymbol,{});
  assert.deepEqual(moneyFlowMatchedShares(feeds,['A','B','C'],days.slice(1)).bySymbol,{});
});
