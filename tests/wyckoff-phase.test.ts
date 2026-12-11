import test from 'node:test';
import assert from 'node:assert/strict';
import type {Candle} from '../src/quant/types';
import {readWyckoffPhase} from '../src/strategy-lab/wyckoff-phase';

type BarValues=[low:number,high:number,close:number,volume:number];
const first=Date.parse('2026-01-01T00:00:00Z')/1000;
function make(values:BarValues[]):Candle[] {
  return values.map(([low,high,close,volume],i)=>({time:first+i*86_400,low,high,open:(low+high)/2,close,volume}));
}
const before:BarValues[]=Array.from({length:29},(_,i)=>{
  const close=11400-i*65;
  return [close-65,close+65,close,1000];
});
const accumulation:BarValues[]=[
  ...before,
  [9140,9910,9500,2200], // SC
  [9500,9950,9800,1000],
  [9800,10090,10000,1000], // AR, confirmed two sessions later
  [9660,9900,9750,1000],
  [9400,9670,9500,1000],
  [9180,9300,9260,700], // ST, B
  [9320,9430,9410,1000],
  [9090,9350,9290,1200], // Spring, C
  [9370,9510,9480,1000],
  [9170,9270,9245,500], // Test
  [9780,10300,10250,2000], // SOS, D
  [10190,10290,10270,1000],
  [10055,10165,10150,700], // LPS
  [10168,10510,10470,1200], // E reacceleration
];
const readAt=(bars:Candle[],i:number)=>readWyckoffPhase(bars,(bars[i].time+10*3600)*1000);

test('accumulation tracks A–E with causal event confirmation and frozen reaction edges',()=>{
  const bars=make(accumulation);
  assert.equal(readAt(bars,28).phase,null);
  assert.deepEqual(readAt(bars,31).events.map(e=>e.kind),['SC']);
  assert.equal(readAt(bars,33).phase,'A');
  const ar=readAt(bars,33).events.at(-1)!;
  assert.deepEqual([ar.kind,ar.time,ar.knownAt],['AR',bars[31].time,bars[33].time]);
  const b=readAt(bars,34);
  assert.deepEqual([b.phase,b.bias,b.status],['B','ACCUMULATION','ACTIVE']);
  assert.deepEqual([b.range?.low,b.range?.high], [9140,10090]);
  assert.deepEqual(readAt(bars,34).events.map(e=>e.kind),['SC','AR','ST','RANGE']);
  assert.equal(readAt(bars,36).phase,'C');
  assert.deepEqual(readAt(bars,36).events.slice(-1).map(e=>e.kind),['SPRING']);
  assert.deepEqual(readAt(bars,38).events.slice(-1).map(e=>e.kind),['TEST']);
  assert.equal(readAt(bars,39).phase,'D');
  assert.deepEqual(readAt(bars,41).events.slice(-2).map(e=>e.kind),['SOS','LPS']);
  const e=readAt(bars,42);
  assert.equal(e.phase,'E');
  assert.equal(e.events.at(-1)?.kind,'MARKUP');
  assert.deepEqual(e.range,b.range);
  for(let i=20;i<bars.length;i++)assert.deepEqual(readAt(bars,i),readAt(bars.slice(0,i+1),i));
});

test('mirror distribution records UTAD/SOW/LPSY and confirms markdown without opening long positions',()=>{
  const bars=make(accumulation.map(([low,high,close,volume])=>[25000-high,25000-low,25000-close,volume]));
  assert.equal(readAt(bars,29).events[0]?.kind,'BC');
  assert.equal(readAt(bars,36).events.at(-1)?.kind,'UTAD');
  const e=readAt(bars,42);
  assert.equal(e.phase,'E');
  assert.equal(e.bias,'DISTRIBUTION');
  assert.equal(e.invalidation?.direction,'ABOVE');
  assert.deepEqual(e.events.slice(-3).map(x=>x.kind),['SOW','LPSY','MARKDOWN']);
});

test('forming D candle and future bars cannot alter a phase; failed support or breakout invalidates',()=>{
  const invalidated=make([...accumulation.slice(0,40),[9900,10000,9920,1300]]);
  const preClose=(invalidated[40].time+8*3600)*1000;
  assert.equal(readWyckoffPhase(invalidated,preClose).asOf,invalidated[39].time);
  assert.equal(readWyckoffPhase(invalidated,preClose).status,'ACTIVE');
  const lost=readAt(invalidated,40);
  assert.equal(lost.status,'INVALIDATED');
  assert.equal(lost.endedAt,invalidated[40].time);
  assert.equal(lost.phase,'D');
  assert.deepEqual(lost.range,readAt(invalidated,39).range);
  assert.equal(lost.events.at(-1)?.kind,'SOS');
});

test('C sweep remains provisional and expires after eight bars with no test',()=>{
  const bars=make([...accumulation.slice(0,37),...Array.from({length:9},():BarValues=>[9500,9650,9610,1000])]);
  const failed=readAt(bars,bars.length-1);
  assert.equal(failed.phase,'C');
  assert.equal(failed.status,'EXPIRED');
  assert.equal(failed.endedAt,bars.at(-1)?.time);
  assert.equal(failed.events.at(-1)?.kind,'SPRING');
});

test('a genuine SOS can skip C, and elapsed time outside the range alone cannot produce E',()=>{
  const beforeC=accumulation.slice(0,36);
  const breakout=accumulation[39];
  const bars=make([...beforeC,breakout,...Array.from({length:8},():BarValues=>[10120,10240,10200,1000])]);
  const result=readAt(bars,bars.length-1);
  assert.equal(result.phase,'D');
  assert.equal(result.status,'ACTIVE');
  assert.equal(result.events.some(e=>e.phase==='C'),false);
  assert.equal(result.events.some(e=>e.kind==='SOS'),true);
});

test('pushing out of the range twice without spread and relative volume cannot qualify as a sign of strength',()=>{
  const beforeC=accumulation.slice(0,36);
  const bars=make([...beforeC,[10070,10145,10135,700],[10120,10190,10175,800]]);
  assert.equal(readAt(bars,36).phase,'B');
  const result=readAt(bars,37);
  assert.equal(result.phase,'B');
  assert.equal(result.status,'INVALIDATED');
  assert.equal(result.events.some(e=>e.kind==='SOS'),false);
});

test('a repeated range without a prior trend does not manufacture a directional cycle',()=>{
  const neutral=Array.from({length:66},(_,i):BarValues=>{
    const close=10500+Math.round(600*Math.sin(i*Math.PI/6));
    return [close-70,close+70,close,1000];
  });
  const bars=make(neutral);
  const read=readAt(bars,bars.length-1);
  assert.equal(read.phase,'B');
  assert.equal(read.bias,'UNCLASSIFIED');
  assert.deepEqual(read.events.map(x=>x.kind),['RANGE']);
  assert.equal(readAt(bars,10).status,'UNAVAILABLE');
});

test('range detection uses a stable calendar when identical recent bars arrive with different history lengths',()=>{
  const long=Array.from({length:420},(_,i):BarValues=>{
    const close=i<355?9000+i*5:10775+Math.round(600*Math.sin((i-355)*Math.PI/6));
    return [close-70,close+70,close,1000];
  });
  const bars=make(long),i=bars.length-1;
  const phase=readAt(bars,i);
  assert.equal(phase.phase,'B');
  assert.deepEqual(readAt(bars.slice(1),i-1),phase);
  assert.deepEqual(readAt(bars.slice(2),i-2),phase);
});
