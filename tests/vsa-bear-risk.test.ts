import assert from 'node:assert/strict';
import test from 'node:test';
import {defaults} from '../src/model';
import {prepareFrame} from '../src/research';
import {vnDateFromUnix as day} from '../src/quant/dates';
import type {Candle} from '../src/quant/types';
import {vsaBearRisk} from '../src/strategy-lab/vsa-sequence';

const candle=(i:number,close:number,levels:Partial<Omit<Candle,'time'|'close'>>={}):Candle=>({
  time:1704067200+i*86400,close,open:close-10,low:close-100,high:close+100,volume:100_000,...levels,
});
const pack=(c:Candle[])=>prepareFrame(c,'D',defaults);

function episode() {
  const c=Array.from({length:62},(_,i)=>candle(i,10000+Math.min(i%18,18-i%18)*200));
  c.push(candle(62,11550,{open:12030,low:11350,high:12230,volume:170_000}));
  c.push(candle(63,11480,{low:11390,high:11640,volume:110_000}));
  c.push(candle(64,11700,{open:11690,low:11670,high:11790,volume:50_000}));
  c.push(candle(65,11130,{open:11720,low:11000,high:11780,volume:90_000}));
  c.push(candle(66,10620,{open:11120,low:10540,high:11250,volume:95_000}));
  c.push(candle(67,10130,{open:10620,low:10050,high:10750,volume:110_000}));
  c.push(candle(68,9800,{open:10100,low:9750,high:10220,volume:150_000}));
  return c;
}

test('upthrust, a separate low-volume rebound and subsequent SOW form a risk warning only',()=>{
  const c=episode(),p=pack(c);
  const setup=vsaBearRisk(p,62),testRead=vsaBearRisk(p,64),confirmation=vsaBearRisk(p,68);
  assert.equal(setup.phase,'SETUP');
  assert.equal(setup.warning,true);
  assert.equal(setup.confirmed,false);
  assert.equal(setup.rangeLow,9900);
  assert.equal(setup.rangeHigh,11900);
  assert.equal(testRead.phase,'TEST');
  assert.equal(testRead.testDate,day(c[64].time));
  assert.equal(testRead.confirmed,false);
  assert.equal(confirmation.phase,'TRIGGER');
  assert.equal(confirmation.confirmed,true);
  assert.equal(confirmation.confirmationDate,day(c[68].time));
  assert.equal(confirmation.rangeLow,setup.rangeLow);
  assert.equal(confirmation.rangeHigh,setup.rangeHigh);
  assert.equal(confirmation.invalidation,c[62].high);
  for(const read of [setup,testRead,confirmation]){
    assert.equal('buy' in read,false);assert.equal('sell' in read,false);assert.equal('trigger' in read,false);
  }
});

test('a break without No Demand or expanded spread and volume declines confirmation',()=>{
  const c=episode();
  c[64].volume=105_000;
  const skipped=vsaBearRisk(pack(c),68);
  assert.equal(skipped.confirmed,false);
  assert.match(skipped.reason,/trước khi có nhịp No Demand/);
  const lowVol=episode();
  lowVol[68].volume=75_000;
  const weak=vsaBearRisk(pack(lowVol),68);
  assert.equal(weak.phase,'INVALIDATED');
  assert.equal(weak.confirmed,false);
  assert.match(weak.reason,/thiếu nến giảm/);
});

test('reclaimed ceiling, missing trades and elapsed windows invalidate a bearish episode',()=>{
  const c=episode();
  c[65]=candle(65,11900,{low:11620,high:12060});
  const reclaimed=pack(c);
  assert.equal(vsaBearRisk(reclaimed,65).phase,'INVALIDATED');
  assert.equal(vsaBearRisk(reclaimed,68).confirmed,false);
  const lost=episode();
  lost[63].volume=0;
  assert.equal(vsaBearRisk(pack(lost),63).phase,'INVALIDATED');
  const longWait=episode().slice(0,65);
  for(let i=65;i<=75;i++)longWait.push(candle(i,11200));
  const expired=pack(longWait);
  assert.equal(vsaBearRisk(expired,73).remaining,1);
  assert.equal(vsaBearRisk(expired,74).phase,'EXPIRED');
  assert.equal(vsaBearRisk(expired,75).warning,false);
});

test('bearish phases use only the completed prefix and published swing range',()=>{
  const c=episode(),full=pack([...c,candle(69,13000,{volume:1_000_000})]);
  vsaBearRisk(full,69);
  for(let i=62;i<c.length;i++)assert.deepEqual(vsaBearRisk(full,i),vsaBearRisk(pack(c.slice(0,i+1)),i));
  const noRange=[...Array.from({length:62},(_,i)=>candle(i,9900+i*27)),...c.slice(62)];
  assert.equal(vsaBearRisk(pack(noRange),68).warning,false);
  assert.equal(vsaBearRisk(prepareFrame(c,'W',defaults),68).ready,false);
});
