import assert from 'node:assert/strict';
import test from 'node:test';
import type { Feed } from '../src/model';
import { vnDateFromUnix } from '../src/quant/dates';
import type { Candle } from '../src/quant/types';
import { compareShortRadar, shortRadar } from '../src/recommend/short-radar';

const start = Date.parse('2025-10-01T00:00:00+07:00') / 1000;

function bar(i: number,close: number,volume = 60_000,open = close): Candle {
  return {time:start + i * 86400,open,close,high:Math.max(open,close) + 60,low:Math.min(open,close) - 60,volume};
}

function background() {
  return Array.from({length:34},(_,i) => {
    const close = [9900,10300,10100,10400][i % 4] + 5 * i;
    return {...bar(i,close,100_000),high:close + 380,low:close - 380};
  });
}

function compressed() {
  const before = background();
  return [...before,...[10370,10420,10460,10410].map((close,i) => bar(before.length + i,close))];
}

function feed(candles: Candle[],hour = 17): Feed {
  const sessionDate = vnDateFromUnix(candles.at(-1)!.time);
  return {candles,sessionDate,source:'TEST',cached:false,fetchedAt:Date.parse(`${sessionDate}T${hour}:00:00+07:00`)};
}

test('only a closed prospective prefix can move a compressed radar candidate into a breakout', () => {
  const before = compressed();
  const beforeFeed = feed(before);
  const full = [...before,bar(before.length,10680,180_000,10540)];
  const setup = shortRadar(beforeFeed,undefined);
  assert.equal(setup.state,'PREPARING');
  assert.equal(setup.trigger,10520);
  assert.equal(setup.eventDay,null);
  assert.equal(setup.baseVolumeRatio,.6);
  assert.ok(setup.rangeRatio! < .5);
  assert.deepEqual(shortRadar(feed(full),undefined,{asOf:beforeFeed.sessionDate}), setup);
  assert.deepEqual(shortRadar(feed(full,13),undefined), setup);

  const observed = shortRadar(feed(full),undefined);
  assert.equal(observed.state,'HEATING');
  assert.equal(observed.trigger,setup.trigger);
  assert.equal(observed.eventDay,feed(full).sessionDate);
  assert.ok(observed.rvol! >= 1.3);
});

test('non-base breakout uses the prior high and prior volume, and stops chasing after extension', () => {
  const before = background();
  const previousHigh = Math.max(...before.slice(-20).map(x => x.high));
  const quiet = shortRadar(feed([...before,bar(before.length,previousHigh + 80,75_000,previousHigh - 40)]),undefined);
  assert.equal(quiet.state,'UNCONFIRMED');
  assert.equal(quiet.source,'PRIOR_20_HIGH');
  assert.equal(quiet.trigger,previousHigh);
  assert.equal(quiet.rvol,.75);

  const higher = [...before,bar(before.length,previousHigh + 100,180_000,previousHigh - 25)];
  const heating = shortRadar(feed(higher),undefined,{relative5Pct:-1});
  assert.equal(heating.state,'HEATING');
  assert.equal(heating.trigger,previousHigh);
  assert.equal(heating.rvol,1.8);
  assert.ok(heating.warnings.some(text => text.includes('còn âm')));
  assert.equal(shortRadar(feed([...higher,bar(higher.length,previousHigh + 500,200_000,previousHigh + 420)]),undefined).state,'EXTENDED');
  assert.equal(shortRadar(feed([...higher,bar(higher.length,previousHigh - 150,160_000,previousHigh + 25)]),undefined).state,'BROKEN');
});

test('a high-volume rebound below a prior high gets a resistance caveat independent of scan strength', () => {
  const before = Array.from({length:34},(_,i) => {
    const close = 10_000 + i * 5 + (i % 2 ? 40 : -40);
    return {...bar(i,close,100_000),low:close - 100,high:i === 18 ? 10_800 : close + 100};
  });
  const last = before.at(-1)!.close;
  const c = [...before,bar(before.length,last + 200,175_000,last + 35)];
  const rebound = shortRadar(feed(c),undefined,{relative5Pct:-0.4});
  assert.equal(rebound.state,'HEATING');
  assert.equal(rebound.source,'PRICE_VOLUME_PROGRESS');
  assert.equal(rebound.trigger,10_800);
  assert.equal(rebound.rvol,1.75);
  assert.ok(rebound.warnings.some(text => text.includes('nhịp hồi')));
  assert.ok(rebound.warnings.some(text => text.includes('Cản theo đỉnh 20 phiên')));
});

test('liquidity prefers exact same-session matched value and leaves incomplete windows as estimates', () => {
  const raw = feed(compressed());
  const activity = {
    source:'VNDirect stock_prices', fetchedAt:raw.fetchedAt,
    rows:raw.candles.map(item => ({
      date:vnDateFromUnix(item.time),matchedValue:200_000_000,
      matchedVolume:item.volume,putThroughValue:900_000_000,putThroughVolume:null,
    })),
  };
  const thin = shortRadar({...raw,activity},undefined);
  assert.equal(thin.state,'THIN');
  assert.equal(thin.valueBasis,'MATCHED');
  assert.equal(thin.avgValue20,200_000_000);
  const estimated = shortRadar({...raw,activity:{...activity,rows:activity.rows.slice(0,-1)}},undefined);
  assert.equal(estimated.state,'PREPARING');
  assert.equal(estimated.valueBasis,'ESTIMATED');
});

test('scan-relative override preserves missing values and orders observations without modifying state', () => {
  const c = compressed(), s = feed(c);
  const benchmark = feed(c.map((item,i) => bar(i,10_000, item.volume)));
  const marketRelative = shortRadar(s,benchmark);
  assert.ok(Number.isFinite(marketRelative.relative5Pct));
  const missing = shortRadar(s,benchmark,{relative5Pct:null});
  assert.equal(missing.relative5Pct,null);
  assert.equal(missing.accelerationPp,null);
  const positive = shortRadar(s,benchmark,{relative5Pct:1.8,accelerationPp:0.4});
  assert.equal(positive.relative5Pct,1.8);
  assert.equal(positive.accelerationPp,0.4);
  assert.equal(positive.state,missing.state);
  assert.ok(compareShortRadar(positive,missing) < 0);
  const incomplete = shortRadar(feed(c.filter((_,i) => i !== c.length - 3)),benchmark,{asOf:s.sessionDate});
  assert.equal(incomplete.state,'NO_DATA');
  assert.match(incomplete.reason,/cùng lịch/);
});
