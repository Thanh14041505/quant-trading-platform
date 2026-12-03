import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from '../src/model';
import type {Candle} from '../src/quant/types';
import {prepareFrame} from '../src/research';
import {ichimokuAlpha} from '../src/strategy-lab/ichimoku-alpha';
import type {RuleContext} from '../src/strategy-lab/rules';

const event = 90;
const retest = event + 3;
const recovery = event + 4;

function fixture({bars = 100, chikouObstacle = false, weakVolume = false, stopViolation = false, futureShock = false} = {}): RuleContext {
  const daily: Candle[] = Array.from({length:bars},(_,i) => ({time:1_700_000_000 + 86400*i,open:10000,close:10000,low:9970,high:10030,volume:100_000}));
  if (chikouObstacle) daily[event-defaults.displacement].high = 10200;
  Object.assign(daily[event],{open:10015,low:10005,high:10090,close:10080,volume:weakVolume ? 119_999 : 120_000});
  if (daily[event+1]) Object.assign(daily[event+1],{open:10035,low:stopViolation ? 9900 : 10015,high:10065,close:10045});
  if (daily[event+2]) Object.assign(daily[event+2],{open:10035,low:10010,high:10060,close:10045});
  if (daily[retest]) Object.assign(daily[retest],{open:10055,low:10000,high:10065,close:10040});
  if (daily[recovery]) Object.assign(daily[recovery],{open:10042,low:10022,high:10095,close:10085});
  if (futureShock) Object.assign(daily[recovery+1],{open:75000,low:74000,high:78000,close:77500,volume:900_000});

  const d = prepareFrame(daily,'D',defaults);
  // Isolate entry rules with controlled line positions and real OHLCV-based inputs elsewhere.
  d.cloudTop.fill(10030);
  d.tenkan.fill(10025);
  d.kijun.fill(10020);
  for (let i = event; i < bars; i++) {
    d.tenkan[i] = i === event ? 10045 : i < recovery ? 10040 : 10050;
    d.kijun[i] = 10030;
  }
  return {settings:defaults,daily,d,w:prepareFrame([],'W',defaults),m:prepareFrame([],'M',defaults),
    wIndex:[],mIndex:[],dayBench:new Map(),weekBench:new Map()};
}

test('double Kumo requires a fresh closed breakout, adequate lagged clearance and prior-volume baseline', () => {
  const ctx = fixture();
  const signal = ichimokuAlpha(ctx,event,'ICHI_DOUBLE_KUMO');
  assert.equal(signal.buy,true);
  assert.equal(signal.anchor,10045);
  assert.ok(signal.stop && signal.stop < signal.anchor);
  assert.match(signal.reason,/RVOL 1\.20×/);
  assert.equal(ichimokuAlpha(ctx,event+1,'ICHI_DOUBLE_KUMO').buy,false);
  assert.equal(ichimokuAlpha(fixture({chikouObstacle:true}),event,'ICHI_DOUBLE_KUMO').buy,false);
  assert.equal(ichimokuAlpha(fixture({weakVolume:true}),event,'ICHI_DOUBLE_KUMO').buy,false);
  assert.equal(ichimokuAlpha({...ctx,settings:{...defaults,displacement:0}},event,'ICHI_DOUBLE_KUMO').ready,false);
});

test('attraction only confirms after a later test and recovery holding the prior action stop', () => {
  const ctx = fixture();
  assert.equal(ichimokuAlpha(ctx,event,'ICHI_ATTRACTION').buy,false);
  assert.equal(ichimokuAlpha(ctx,retest,'ICHI_ATTRACTION').buy,false);
  const signal = ichimokuAlpha(ctx,recovery,'ICHI_ATTRACTION');
  assert.equal(signal.buy,true);
  assert.equal(signal.anchor,ctx.daily[retest].high);
  assert.ok(signal.stop && signal.stop < ctx.daily[retest].low);
  assert.equal(ichimokuAlpha(fixture({stopViolation:true}),recovery,'ICHI_ATTRACTION').buy,false);
  assert.equal(ichimokuAlpha(fixture({weakVolume:true}),recovery,'ICHI_ATTRACTION').buy,false);
  const exit = fixture();
  exit.d.tenkan[recovery] = 10000;
  assert.equal(ichimokuAlpha(exit,recovery,'ICHI_ATTRACTION').sell,true);
});

test('future price and volume shocks cannot retroactively change either rule at the same cutoff', () => {
  const prefix = fixture({bars:recovery+1}), longer = fixture({futureShock:true});
  assert.deepEqual(ichimokuAlpha(prefix,event,'ICHI_DOUBLE_KUMO'),ichimokuAlpha(longer,event,'ICHI_DOUBLE_KUMO'));
  assert.deepEqual(ichimokuAlpha(prefix,recovery,'ICHI_ATTRACTION'),ichimokuAlpha(longer,recovery,'ICHI_ATTRACTION'));
});

test('Triple Sword uses each closed higher frame available on the D retest and ignores later W/M bars', () => {
  const ctx = fixture();
  ctx.d.kijun[recovery] = 10035;
  for (const frame of ['W','M'] as const) {
    const bars = ctx.daily.slice(0,3).map(bar => ({...bar,close:10000}));
    const pack = prepareFrame(bars,frame,defaults);
    pack.kijun = [9900,9950,11000];
    if (frame === 'W') { ctx.w = pack; ctx.wIndex[recovery] = 1; }
    else { ctx.m = pack; ctx.mIndex[recovery] = 1; }
  }
  const signal = ichimokuAlpha(ctx,recovery,'ICHI_TRIPLE_SWORD');
  assert.equal(signal.buy,true);
  assert.equal(signal.anchor,ctx.daily[retest].high);
  assert.ok(signal.stop && signal.stop < ctx.daily[retest].low);
  assert.match(signal.reason,/Kijun W 9950/);
  assert.match(signal.reason,/Kijun M 9950/);

  ctx.mIndex[recovery] = 0;
  assert.equal(ichimokuAlpha(ctx,recovery,'ICHI_TRIPLE_SWORD').ready,false);
  ctx.mIndex[recovery] = 2;
  const lostMonth = ichimokuAlpha(ctx,recovery,'ICHI_TRIPLE_SWORD');
  assert.equal(lostMonth.buy,false);
  assert.equal(lostMonth.sell,true);
});

test('fresh Chikou clearance can occur above an already broken D cloud and requires crossing the same historic barrier', () => {
  const ctx = fixture(), lag = event-defaults.displacement;
  ctx.daily[lag-1].high = ctx.d.features.high[lag-1] = 10060;
  Object.assign(ctx.daily[event-1],{high:10055,close:10035});
  assert.equal(ichimokuAlpha(ctx,event,'ICHI_DOUBLE_KUMO').buy,false);
  const signal = ichimokuAlpha(ctx,event,'ICHI_CHIKOU_CLEAR');
  assert.equal(signal.buy,true);
  assert.equal(signal.anchor,10060);
  assert.ok(signal.stop && signal.stop < signal.anchor);

  Object.assign(ctx.daily[event-1],{high:10075,close:10065});
  assert.equal(ichimokuAlpha(ctx,event,'ICHI_CHIKOU_CLEAR').buy,false);
  ctx.daily[lag-1].high = ctx.d.features.high[lag-1] = 10100;
  const lostClearance = ichimokuAlpha(ctx,event,'ICHI_CHIKOU_CLEAR');
  assert.equal(lostClearance.buy,false);
  assert.equal(lostClearance.sell,true);
});
