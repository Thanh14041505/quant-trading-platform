import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from '../src/model';
import type {Candle} from '../src/quant/types';
import {prepareFrame} from '../src/research';
import {buildSmartSnapshot, type RuleContext} from '../src/strategy-lab/rules';
import {technicalPriceState} from '../src/strategy-lab/technical-states';

function series(n: number, close = (i: number) => 10000): Candle[] {
  return Array.from({length:n},(_,i) => {
    const p = close(i);
    return {time:1_700_000_000+i*86400,open:p,high:p+30,low:p-30,close:p,volume:100_000};
  });
}

function context(daily: Candle[]): RuleContext {
  return {settings:defaults,daily,d:prepareFrame(daily,'D',defaults),w:prepareFrame([],'W',defaults),m:prepareFrame([],'M',defaults),
    wIndex:[],mIndex:[],dayBench:new Map(),weekBench:new Map()};
}

test('Kijun D filters the actual low with inclusive ±1%, independent of W/M and candle direction', () => {
  const ctx = context(series(40)), i = 39;
  ctx.d.kijun[i] = 10000;
  Object.assign(ctx.daily[i],{open:10100,high:10130,low:9900,close:10050});
  const onBoundary = technicalPriceState(ctx,i,'KIJUN_NEAR','D');
  assert.equal(onBoundary.buy,true);
  assert.equal(onBoundary.stop,null);
  assert.equal(onBoundary.sell,false);
  ctx.daily[i].low = 9899;
  assert.equal(technicalPriceState(ctx,i,'KIJUN_NEAR','D').buy,false);
  assert.equal(technicalPriceState(ctx,i,'KIJUN_NEAR','W').ready,false);
});

test('Daggers need sustained close proximity to one line and respect daily W/M availability indexes', () => {
  const ctx = context(series(5,i => [10050,9950,10250,10040,10040][i]));
  for (const frame of ['W','M'] as const) {
    const pack = frame === 'W' ? ctx.w : ctx.m;
    pack.dg65 = [10000,14000];
    if (frame === 'W') ctx.wIndex = Array(5).fill(0);
    else ctx.mIndex = Array(5).fill(0);
  }
  for (const id of ['DG_ZONE_W','DG_ZONE_M'] as const) {
    const signal = technicalPriceState(ctx,4,id,'D');
    assert.equal(signal.buy,true);
    assert.equal(signal.anchor,10000);
    assert.match(signal.reason,/4\/5/);
  }
  ctx.daily.slice(0,4).forEach(b => { b.close = 11500; });
  assert.equal(technicalPriceState(ctx,4,'DG_ZONE_W','D').buy,false);
  assert.equal(technicalPriceState(ctx,4,'DG_ZONE_D','D').ready,false);
});

test('rising Tenkan requires continuing proximity and a rising line, not one test of a flat line', () => {
  const ctx = context(series(5,i => 10000+i*25));
  ctx.d.tenkan = ctx.daily.map(bar => bar.close-10);
  assert.equal(technicalPriceState(ctx,4,'TENKAN_RISING_RIDE','D').buy,true);
  ctx.d.tenkan.fill(10000);
  assert.equal(technicalPriceState(ctx,4,'TENKAN_RISING_RIDE','D').buy,false);
});

test('MA direction and compression remain independent, while long MAs need the exact history and touch', () => {
  const trend = context(series(250,i => 10000+i*10));
  assert.equal(technicalPriceState(trend,249,'MA9_ABOVE_MA20','D').buy,true);
  assert.equal(technicalPriceState(trend,249,'PRICE_ABOVE_MA200','D').buy,true);
  assert.equal(technicalPriceState(trend,249,'MA_STACK','D').buy,true);
  assert.equal(technicalPriceState(trend,249,'EMA_TREND','D').buy,true);
  trend.d.ma[9][249] = trend.d.ma[20][249]! * .995;
  assert.equal(technicalPriceState(trend,249,'MA9_ABOVE_MA20','D').buy,false);
  assert.equal(technicalPriceState(trend,249,'MA_FAST_COIL','D').buy,true);

  const flat = context(series(2000));
  assert.equal(technicalPriceState(flat,998,'MA1000_TOUCH','D').ready,false);
  assert.equal(technicalPriceState(flat,999,'MA1000_TOUCH','D').buy,true);
  assert.equal(technicalPriceState(flat,1998,'MA2000_TOUCH','D').ready,false);
  assert.equal(technicalPriceState(flat,1999,'MA2000_TOUCH','D').buy,true);
  Object.assign(flat.daily[1999],{low:10001,open:10040,close:10040,high:10060});
  flat.d.features.close[1999] = 10040;
  assert.equal(technicalPriceState(flat,1999,'MA2000_TOUCH','D').buy,false);
});

test('BB compression and position in the prior price range distinguish high and low groups', () => {
  const candles = series(141,i => i===140 ? 10100 : 10000 + (i%2)*3000);
  const ctx = context(candles), i = 140;
  ctx.d.features.bbWidth = Array(i+1).fill(.06);
  ctx.d.features.bbWidth[i] = .02;
  assert.equal(technicalPriceState(ctx,i,'BB_SQUEEZE_LOW','D').buy,true);
  assert.equal(technicalPriceState(ctx,i,'BB_SQUEEZE_HIGH','D').buy,false);
  Object.assign(candles[i],{open:12900,high:12930,low:12870,close:12900});
  assert.equal(technicalPriceState(ctx,i,'BB_SQUEEZE_HIGH','D').buy,true);
  ctx.d.features.bbWidth[i] = .05;
  assert.equal(technicalPriceState(ctx,i,'BB_SQUEEZE_HIGH','D').buy,false);
});

test('Scanner exposes a matching Kijun condition separately from executable trigger timing', () => {
  const candles = series(251), last = candles.at(-1)!;
  const close = buildSmartSnapshot(candles,[],defaults,undefined,(last.time + 16*3600)*1000).reads.D.KIJUN_NEAR;
  assert.equal(close.ready,true);
  assert.equal(close.buy,true);
  assert.equal(close.stage,'CONTEXT');
  assert.equal(close.trigger,false);
  assert.equal(close.timing.signalDate,null);
  assert.equal(close.stop,null);
});
