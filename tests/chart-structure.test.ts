import test from 'node:test';
import assert from 'node:assert/strict';
import {candlePatternsAt} from '../src/quant/candle-patterns';
import {approximateVolumeZone,closedChartFrame,trendLines} from '../src/quant/chart-structure';
import type {Candle} from '../src/quant/types';

const start=Date.parse('2026-11-01')/1000;
const bar=(i:number,open:number,high:number,low:number,close:number,volume=1000):Candle=>
  ({time:start+i*86400,open,high,low,close,volume});
const directionBefore=(side:number)=>Array.from({length:5},(_,i)=>{
  const price=100+i*side*2;
  return bar(i,price-side,price+2,price-2,price);
});
const mirror=(bars:Candle[])=>bars.map(b=>({...b,open:250-b.open,close:250-b.close,high:250-b.low,low:250-b.high}));

test('reversal patterns require prior direction and become known only after the second candle',()=>{
  const history=[...directionBefore(-1),bar(5,94,95,88,89),bar(6,88.5,96,87.5,95)];
  assert.equal(candlePatternsAt(history).find(p=>p.id==='BULL_ENGULFING')?.group,'BULL_REVERSAL');
  assert.equal(candlePatternsAt(mirror(history)).find(p=>p.id==='BEAR_ENGULFING')?.group,'BEAR_REVERSAL');
  assert.deepEqual(candlePatternsAt(history,5),[]);
  assert.deepEqual(candlePatternsAt(history.slice(-2)),[]);
  const future=bar(7,120,500,5,9);
  assert.deepEqual(candlePatternsAt([...history,future],6),candlePatternsAt(history));
  const wrongTrend=[...directionBefore(1),...history.slice(5)];
  assert.ok(!candlePatternsAt(wrongTrend).some(p=>p.id==='BULL_ENGULFING'));
  const hammer=[...directionBefore(-1),bar(5,92,94.5,85,94),bar(6,93,99,92,98)];
  assert.ok(candlePatternsAt(hammer).some(p=>p.id==='HAMMER_CONFIRMED'));
  assert.ok(candlePatternsAt(mirror(hammer)).some(p=>p.id==='SHOOTING_STAR_CONFIRMED'));
  assert.ok(!candlePatternsAt([...hammer.slice(0,6),bar(6,92,95,91,94)]).some(p=>p.id==='HAMMER_CONFIRMED'));
});

test('continuation patterns require a close beyond resistance and have a mirrored bearish case',()=>{
  const three=[...directionBefore(1),bar(5,108,120,107,118),bar(6,117,118,114,115),
    bar(7,115,116,112,113),bar(8,114,116,111,112),bar(9,113,124,112,123)];
  const read=candlePatternsAt(three).find(p=>p.id==='RISING_THREE');
  assert.deepEqual(read&&[read.group,read.start,read.time],['BULL_CONTINUATION',three[5].time,three[9].time]);
  assert.ok(candlePatternsAt(mirror(three)).some(p=>p.id==='FALLING_THREE'));
  assert.ok(!candlePatternsAt(three,8).some(p=>p.id==='RISING_THREE'));
  const inside=[...three.slice(0,7),bar(7,115,123,114,122)];
  assert.ok(candlePatternsAt(inside).some(p=>p.id==='INSIDE_UP'));
  assert.ok(candlePatternsAt(mirror(inside)).some(p=>p.id==='INSIDE_DOWN'));
  assert.ok(!candlePatternsAt([...inside.slice(0,-1),bar(7,115,123,114,119)]).some(p=>p.id==='INSIDE_UP'));
});

test('closed chart excludes forming candles and only releases a short week at following closed session',()=>{
  const make=(date:string)=>({...bar(0,100,105,97,101),time:Date.parse(date)/1000});
  const data=['2026-11-09','2026-11-10','2026-11-11','2026-11-12','2026-11-16','2026-11-17'].map(make);
  const asOf=(date:string,hour:number)=>Date.parse(`${date}T${hour}:00:00+07:00`);
  const intraday=asOf('2026-11-16',14);
  assert.equal(closedChartFrame(data,'D',intraday).bars.length,4);
  assert.equal(closedChartFrame(data,'W',intraday).bars.length,0);
  const closed=closedChartFrame(data,'W',asOf('2026-11-16',17));
  assert.equal(closed.bars.length,1);
  assert.equal(closed.bars[0].time,data[3].time);
  assert.deepEqual(closed.knownAt,[data[4].time]);
  assert.equal(closed.pending,true);
  assert.equal(closedChartFrame(data,'M',asOf('2026-11-17',17)).bars.length,0);
});

test('trend line uses two confirmed anchors, then audits test, break, reverse retest and reclaim',()=>{
  const input=Array.from({length:13},(_,i)=>bar(i,120,124,115,121));
  input[3]=bar(3,120,124,90,121);
  input[9]=bar(9,120,124,96,121);
  assert.deepEqual(trendLines(input.slice(0,-1)),[]);
  const read=(bars:Candle[])=>trendLines(bars).find(line=>line.side==='RISING')!;
  const known=read(input);
  assert.deepEqual([known.first.index,known.second.index,known.confirmedIndex,known.value],[3,9,12,99]);
  const near=[...input,bar(13,105,106,104.5,105)];
  const testBar=bar(13,101,106,99.5,105);
  const touched=[...input,testBar];
  assert.equal(read(touched).status,'TESTED');
  assert.equal(read(touched).tests,1);
  const broke=[...touched,bar(14,100,101,87,90)];
  assert.equal(read(broke).status,'BROKEN');
  assert.equal(read(broke).breakTime,broke[14].time);
  const retested=[...broke,bar(15,90,103,89,91)];
  assert.equal(read(retested).status,'RETESTED');
  assert.equal(read(retested).retestTime,retested[15].time);
  const reclaimed=[...retested,bar(16,100,120,98,119),bar(17,116,124,113,120)];
  assert.equal(read(reclaimed).status,'RECLAIMED');
  assert.equal(read(reclaimed).reclaimTime,reclaimed[16].time);
  assert.equal(trendLines(mirror(retested)).find(line=>line.side==='FALLING')?.status,'RETESTED');
  assert.equal(read(near).status,'NEAR');
});

test('volume area uses only the frame window and splits up/down activity as proxies',()=>{
  const bars=Array.from({length:25},(_,i)=>i%2===0?bar(i,110,122,108,119,1400):bar(i,93,95,85,87,500));
  const zone=approximateVolumeZone(bars)!;
  assert.ok(zone.val<=zone.poc && zone.poc<=zone.vah);
  assert.ok(zone.up!.poc>zone.down!.poc);
  assert.equal(zone.bars,25);
  assert.equal(approximateVolumeZone(bars.slice(0,19)),null);
  assert.equal(approximateVolumeZone(bars.map(b=>({...b,volume:0}))),null);
});
