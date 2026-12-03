import assert from 'node:assert/strict';
import test from 'node:test';
import {defaults} from '../src/model';
import {prepareFrame} from '../src/research';
import {vnDateFromUnix as day} from '../src/quant/dates';
import type {Candle} from '../src/quant/types';
import {vsaSequence, type VsaSequenceId} from '../src/strategy-lab/vsa-sequence';

const candle=(i:number,close:number,levels:Partial<Omit<Candle,'time'|'close'>>={}):Candle=>({
  time:1704067200+i*86400,close,open:close-10,low:close-100,high:close+100,volume:100_000,...levels,
});
const linear=(length:number,base:number,slope:number)=>Array.from({length},(_,i)=>candle(i,base+i*slope));
const pack=(c:Candle[])=>prepareFrame(c,'D',defaults);
const stopId='VSA_STOP_TEST_SOS';
const pullbackId='VSA_PULLBACK_NS';
const springId='WYCKOFF_SPRING_TEST';
const breakoutId='VSA_BREAKOUT_RETEST';

function stopSetup() {
  const bars=linear(70,12000,-80);
  bars.push(candle(70,6430,{open:6500,low:6190,high:6590,volume:240_000}));
  bars.push(candle(71,6590,{low:6300,high:6620,volume:120_000}));
  bars.push(candle(72,6320,{low:6210,high:6350,volume:50_000}));
  bars.push(candle(73,6580,{open:6330,low:6290,high:6600,volume:140_000}));
  return bars;
}

function pullbackSetup() {
  const bars=linear(70,10000,60);
  const ema=pack(bars).features.ema20[69]!;
  bars.push(candle(70,ema+75,{low:ema-35,high:ema+95,volume:50_000}));
  bars.push(candle(71,ema+315,{open:ema+90,low:ema+20,high:ema+340,volume:150_000}));
  return bars;
}

function springSetup() {
  const bars=Array.from({length:53},(_,i)=>candle(i,10000+Math.min(i%18,18-i%18)*200));
  bars.push(candle(53,10180,{open:9900,low:9790,high:10300,volume:150_000}));
  bars.push(candle(54,10400,{low:10040,high:10540,volume:110_000}));
  bars.push(candle(55,10050,{low:9940,high:10080,volume:50_000}));
  bars.push(candle(56,10320,{open:10060,low:10020,high:10340,volume:150_000}));
  return bars;
}

function breakoutSetup() {
  const bars=Array.from({length:62},(_,i)=>candle(i,10000+Math.min(i%18,18-i%18)*200));
  bars.push(candle(62,12150,{open:11480,low:11440,high:12220,volume:150_000}));
  bars.push(candle(63,12130,{low:12020,high:12230,volume:110_000}));
  bars.push(candle(64,11950,{low:11860,high:12000,volume:50_000}));
  bars.push(candle(65,12280,{open:11970,low:11955,high:12320,volume:150_000}));
  return bars;
}

test('stopping volume first creates a setup, then only a higher low test and strength confirm',()=>{
  const c=stopSetup(),p=pack(c);
  const setup=vsaSequence(p,70,stopId),testRead=vsaSequence(p,72,stopId),trigger=vsaSequence(p,73,stopId);
  assert.equal(setup.phase,'SETUP');
  assert.equal(setup.anchor,null);
  assert.equal(setup.trigger,false);
  assert.equal(vsaSequence(p,71,stopId).phase,'SETUP');
  assert.equal(testRead.phase,'TEST');
  assert.equal(testRead.anchor,c[72].high);
  assert.equal(testRead.trigger,false);
  assert.equal(trigger.phase,'TRIGGER');
  assert.equal(trigger.trigger,true);
  assert.equal(trigger.anchor,c[72].high);
  assert.equal(trigger.stop,setup.stop);
  assert.ok(trigger.stop!<c[70].low);
  assert.equal(trigger.setupDate,day(c[70].time));
  assert.equal(trigger.testDate,day(c[72].time));
  assert.equal(trigger.triggerDate,day(c[73].time));
  assert.equal(vsaSequence(p,73,pullbackId).trigger,false);
});

test('trend pullback needs a genuine prior uptrend, no-supply test and later demand',()=>{
  const c=pullbackSetup(),p=pack(c),testRead=vsaSequence(p,70,pullbackId);
  assert.equal(testRead.phase,'TEST');
  assert.equal(testRead.support,p.features.ema20[69]);
  assert.equal(testRead.anchor,c[70].high);
  assert.equal(testRead.trigger,false);
  assert.equal(vsaSequence(p,71,pullbackId).trigger,true);
  assert.equal(vsaSequence(p,71,stopId).trigger,false);
  const down=stopSetup();
  assert.equal(vsaSequence(pack(down),72,pullbackId).buy,false);
  const lowVolumeWithoutRecovery=pullbackSetup();
  lowVolumeWithoutRecovery[71].volume=75_000;
  const noDemand=vsaSequence(pack(lowVolumeWithoutRecovery),71,pullbackId);
  assert.equal(noDemand.phase,'INVALIDATED');
  assert.equal(noDemand.trigger,false);
  assert.match(noDemand.reason,/thiếu spread, volume/);
});

test('spring comes after a known swing range and keeps its original floors through confirmation',()=>{
  const c=springSetup(),p=pack(c);
  const setup=vsaSequence(p,53,springId),testRead=vsaSequence(p,55,springId),trigger=vsaSequence(p,56,springId);
  assert.equal(setup.phase,'SETUP');
  assert.equal(setup.support,9900);
  assert.equal(setup.rangeHigh,11900);
  assert.equal(setup.floor,c[53].low);
  assert.equal(testRead.phase,'TEST');
  assert.equal(trigger.trigger,true);
  assert.equal(trigger.stop,setup.stop);
  assert.equal(trigger.rangeHigh,setup.rangeHigh);
  assert.equal(trigger.anchor,testRead.anchor);
  const noRange=[...linear(53,9900,2),...c.slice(53)];
  assert.equal(vsaSequence(pack(noRange),56,springId).buy,false);
});

test('effort/result breakout holds a prior ceiling, retests on lower volume, and then confirms',()=>{
  const c=breakoutSetup(),p=pack(c);
  const setup=vsaSequence(p,62,breakoutId),hold=vsaSequence(p,63,breakoutId);
  const retest=vsaSequence(p,64,breakoutId),confirmed=vsaSequence(p,65,breakoutId);
  assert.equal(setup.phase,'SETUP');
  assert.equal(setup.support,11900);
  assert.equal(hold.phase,'SETUP');
  assert.equal(retest.phase,'TEST');
  assert.equal(retest.anchor,c[64].high);
  assert.equal(confirmed.phase,'TRIGGER');
  assert.equal(confirmed.anchor,retest.anchor);
  assert.equal(confirmed.stop,setup.stop);
  assert.equal(confirmed.support,setup.support);
});

test('breakout retest rejects an intraday-only break, low volume or loss of the frozen ceiling',()=>{
  const wick=breakoutSetup();
  wick[62].close=11830;
  assert.equal(vsaSequence(pack(wick),62,breakoutId).buy,false);
  const lowVolume=breakoutSetup();
  lowVolume[62].volume=100_000;
  assert.equal(vsaSequence(pack(lowVolume),62,breakoutId).buy,false);
  const fail=breakoutSetup();
  fail[64].close=11890;
  fail[64].open=11890;
  const p=pack(fail),cancel=vsaSequence(p,64,breakoutId);
  assert.equal(cancel.phase,'INVALIDATED');
  assert.match(cancel.reason,/đóng lại dưới đỉnh nền gốc/);
  assert.equal(vsaSequence(p,65,breakoutId).trigger,false);
  const noHold=breakoutSetup();
  noHold.splice(63,1);
  assert.equal(vsaSequence(pack(noHold),63,breakoutId).phase,'SETUP');
  assert.equal(vsaSequence(pack(noHold),64,breakoutId).trigger,false);
});

test('floor breach, missing trades, weak first break and expiry cannot become later confirmation',()=>{
  const breach=stopSetup();
  breach[73].low=breach[70].low;
  breach.push(candle(74,6800,{open:6580,low:6500,high:6830,volume:180_000}));
  const failed=pack(breach);
  assert.equal(vsaSequence(failed,73,stopId).phase,'INVALIDATED');
  assert.equal(vsaSequence(failed,74,stopId).trigger,false);
  const missing=stopSetup();
  missing[71].volume=0;
  assert.equal(vsaSequence(pack(missing),71,stopId).phase,'INVALIDATED');
  assert.equal(vsaSequence(pack(missing),73,stopId).trigger,false);
  const expired=pullbackSetup().slice(0,71);
  const n=expired.at(-1)!,resting=n.close+5;
  for(let i=71;i<=75;i++)expired.push(candle(i,resting,{low:n.low+10,high:n.high-1}));
  expired.push(candle(76,n.high+220,{low:n.low+10,high:n.high+250,volume:150_000}));
  const older=pack(expired);
  assert.equal(vsaSequence(older,74,pullbackId).remaining,1);
  assert.equal(vsaSequence(older,75,pullbackId).phase,'EXPIRED');
  assert.equal(vsaSequence(older,76,pullbackId).trigger,false);
  const lastDay=pack([...expired.slice(0,75),{...expired[76],time:expired[75].time}]);
  assert.equal(vsaSequence(lastDay,75,pullbackId).trigger,true);
});

test('sequences are unchanged by future bars, query order and independent frame packs',()=>{
  const samples:[VsaSequenceId,Candle[],number][]=[
    [stopId,stopSetup(),70],[pullbackId,pullbackSetup(),70],[springId,springSetup(),53],[breakoutId,breakoutSetup(),62],
  ];
  for(const [id,c,start] of samples){
    const future=candle(c.length,15000,{volume:1_000_000});
    const full=pack([...c,future]);
    vsaSequence(full,c.length,id);
    for(let i=start;i<c.length;i++)assert.deepEqual(vsaSequence(full,i,id),vsaSequence(pack(c.slice(0,i+1)),i,id));
    assert.equal(vsaSequence(prepareFrame(c,'W',defaults),c.length-1,id).ready,false);
  }
});
