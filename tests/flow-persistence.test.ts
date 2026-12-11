import test from 'node:test';
import assert from 'node:assert/strict';
import type {Feed} from '../src/model';
import type {Candle} from '../src/quant/types';
import {flowPersistence} from '../src/money-flow/flow-persistence';

const day = 86_400_000;
const start = Date.UTC(2026,9,1);
const date = (i:number) => new Date(start + i * day).toISOString().slice(0,10);
const session = (i:number) => Date.parse(`${date(i)}T17:00:00+07:00`);
const calendar = (n = 21) => Array.from({length:n},(_,i) => date(i));

function bar(i:number, location:number, volume = 100, close = 1_000): Candle {
  const low = close - (location + 1) * 10;
  return {time:(start + i * day) / 1_000,close,open:close,high:low + 20,low,volume};
}

function data(candles:Candle[], end = 20): Feed {
  return {candles,fetchedAt:session(end),frequency:'D1',sessionDate:date(end),cached:false,source:'fixture'};
}

test('5/10/20 use exact same dates and close location weighted by C×V', () => {
  const candles=calendar().map((_,i) => bar(i,.4));
  const reads=flowPersistence(data(candles),calendar(),session(20));
  assert.equal(reads.asOf,date(20));
  assert.equal(reads.basis,'CLOSE_X_VOLUME');
  assert.equal(reads.stage,'PERSISTENT');
  assert.equal(reads.direction,'DEMAND');
  assert.equal(reads.evidence,'REPEATED');
  assert.equal(reads.prior5.to,date(15));
  assert.equal(reads.prior10.to,date(10));
  assert.equal(reads.prior10.from,date(1));
  for (const n of [5,10,20] as const) {
    const w=reads.windows[n];
    assert.equal(w.covered,n);
    assert.equal(w.positive,n);
    assert.equal(w.negative,0);
    assert.equal(w.turnover,n*100_000);
    assert.ok(Math.abs(w.score!-.4)<1e-12);
    assert.ok(Math.abs(w.dominantShare!-1/n)<1e-12);
    assert.ok(Math.abs(w.withoutDominantScore!-.4)<1e-12);
  }
});

test('new buying pressure needs repeated sessions and is separated from one dominant print', () => {
  const neutral=calendar().map((_,i) => bar(i,0));
  const recent=neutral.map((b,i) => i>=16 ? bar(i,.5) : b);
  const newRead=flowPersistence(data(recent),calendar(),session(20));
  assert.equal(newRead.stage,'NEW');
  assert.equal(newRead.reason,'RECENT_DEMAND');
  assert.equal(newRead.prior5.score,0);
  const burst=[...recent.slice(0,-1),bar(20,1,10_000)];
  const onePrint=flowPersistence(data(burst),calendar(),session(20));
  assert.equal(onePrint.stage,'INCONSISTENT');
  assert.equal(onePrint.reason,'DOMINANT_SESSION');
  assert.equal(onePrint.windows[5].positive,5);
  assert.equal(onePrint.windows[5].dominantDay,date(20));
  assert.ok(onePrint.windows[5].positiveDominantShare!>.95);
  assert.ok(Math.abs(onePrint.windows[5].withoutDominantScore!-.50)<1e-12);
});

test('sustained negative pressure, mixed sessions, and flat candles are distinct', () => {
  const read=(location:(i:number)=>number) => flowPersistence(data(calendar().map((_,i) => bar(i,location(i)))),calendar(),session(20));
  const distribute=read(i=>i<=10 ? .2 : -.5);
  assert.equal(distribute.stage,'DISTRIBUTION');
  assert.equal(distribute.direction,'SUPPLY');
  assert.equal(read(i=>i%2 ? .8 : -.8).stage,'INCONSISTENT');
  assert.equal(read(()=>0).stage,'FLAT');
  const noRange=calendar().map((_,i) => ({...bar(i,0),high:1000,low:1000}));
  assert.equal(flowPersistence(data(noRange),calendar(),session(20)).windows[20].score,0);
});

test('apparent persistence must survive removing the strongest same-side contribution', () => {
  const pattern=[.6,.6,.8,-.5,-.8];
  const candles=calendar().map((_,i)=>bar(i,pattern[i%5]));
  const read=flowPersistence(data(candles),calendar(),session(20));
  assert.equal(read.stage,'INCONSISTENT');
  assert.ok(read.windows[5].positiveDominantShare!<.55);
  assert.ok(read.windows[5].score!>.1);
  assert.ok(read.windows[5].withoutLargestPositiveScore!<0);
});

test('gaps, duplicate sessions, invalid OHLC, and zero trades do not become evidence', () => {
  const candles=calendar().map((_,i) => bar(i,.5));
  const hole=flowPersistence(data(candles.filter((_,i)=>i!==13)),calendar(),session(20));
  assert.equal(hole.stage,'MISSING');
  assert.equal(hole.windows[5].covered,5);
  assert.ok(hole.windows[5].score!>0);
  assert.equal(hole.windows[10].covered,9);
  assert.equal(hole.windows[10].score,null);
  const duplicate=flowPersistence(data([...candles,candles[20]]),calendar(),session(20));
  assert.equal(duplicate.windows[5].score,null);
  const malformed=flowPersistence(data([...candles.slice(0,-1),{...candles[20],high:1}]),calendar(),session(20));
  assert.equal(malformed.windows[5].covered,4);
  const noTrade=flowPersistence(data(candles.map((b,i)=>i>=19 ? {...b,volume:0} : b)),calendar(),session(20));
  assert.equal(noTrade.stage,'MISSING');
  assert.equal(noTrade.windows[5].covered,5);
  assert.equal(noTrade.windows[5].positive,3);
  assert.equal(noTrade.windows[5].traded,3);
  const noVolume=flowPersistence(data(candles.map(b=>({...b,volume:0}))),calendar(),session(20));
  assert.equal(noVolume.windows[20].score,null);
  assert.equal(noVolume.upDown10,null);
});

test('up/down close turnover uses only exactly aligned current sessions and remains separate', () => {
  const history=calendar().map((_,i)=>bar(i,.3,100,i>=11 && i%2 ? 1_100 : 1_000));
  const read=flowPersistence(data(history),calendar(),session(20));
  assert.deepEqual(read.upDown10,{up:550_000,down:500_000,flat:0,upShare:550_000/1_050_000,ratio:1.1});
  const missingPrior=flowPersistence(data(history.filter((_,i)=>i!==10)),calendar(),session(20));
  assert.equal(missingPrior.upDown10,null);
  const onlyUp=calendar().map((_,i)=>bar(i,.3,100,1_000+i));
  const up=flowPersistence(data(onlyUp),calendar(),session(20));
  assert.equal(up.upDown10?.upShare,1);
  assert.equal(up.upDown10?.ratio,null);
});

test('results are prefix causal for appended price and calendar data and honor feed clock', () => {
  const days=calendar(60);
  const candles=days.map((_,i)=>bar(i,i<=20?.5:-.6));
  const prefix=flowPersistence(data(candles.slice(0,21)),days.slice(0,21),session(20));
  const extended=flowPersistence(data(candles,59),days,session(20));
  assert.deepEqual(extended,prefix);
  const sameDayBeforeClose=Date.parse(`${date(21)}T14:00:00+07:00`);
  assert.deepEqual(flowPersistence(data(candles,59),days,sameDayBeforeClose),prefix);
  const stale=flowPersistence({...data(candles,59),fetchedAt:sameDayBeforeClose},days,session(21));
  assert.equal(stale.asOf,date(21));
  assert.equal(stale.windows[5].covered,4);
  assert.equal(stale.stage,'MISSING');
  assert.equal(flowPersistence(undefined,calendar(),session(20)).stage,'MISSING');
  assert.equal(flowPersistence({...data(candles),frequency:'5m'},calendar(),session(20)).stage,'MISSING');
});
