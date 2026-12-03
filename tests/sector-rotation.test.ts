import assert from 'node:assert/strict';
import test from 'node:test';
import type {Feed} from '../src/model';
import {sectorRotation} from '../src/recommend/sector-rotation';

const D = 86_400_000;
const dates = Array.from({length: 40}, (_, i) => Date.parse('2026-10-05') + i * D)
  .filter(timestamp => ![0, 6].includes(new Date(timestamp).getUTCDay()))
  .map(timestamp => new Date(timestamp).toISOString().slice(0, 10));
const repeated = (value: number) => Array.from({length: 5}, () => value);
const industry = (id: string) => ({id, name: `Sector ${id}`});
const close = (date: string) => Date.parse(`${date}T17:00:00+07:00`);
const approximate = (actual: number, expected: number) => assert.ok(
  Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`,
);

function feed(previous: number[], current: number[], length = 25): Feed {
  const sessionDate = dates[length - 1];
  return {
    source: 'VNDirect',
    fetchedAt: close(sessionDate),
    sessionDate,
    cached: false,
    frequency: 'D1',
    candles: dates.slice(0, length).map(date => ({
      time: Date.parse(`${date}T07:00:00+07:00`) / 1000,
      open: 100, high: 105, low: 95, close: 100, volume: 1_000,
    })),
    activity: {
      source: 'VNDirect stock_prices',
      fetchedAt: close(sessionDate),
      rows: [...previous, ...current].map((value, index) => ({
        date: dates[index + length - 10],
        matchedVolume: 1_000,
        matchedValue: value,
        putThroughVolume: 1_000_000,
        putThroughValue: 1_000_000_000,
      })),
    },
  };
}

const steady = (previous: number, current = previous) => feed(repeated(previous), repeated(current));

test('rotation uses one audited cohort, exact matched values, and the unclassified denominator', () => {
  const missingPrice = steady(10);
  missingPrice.candles.splice(6, 1);
  const missingTurnover = steady(10);
  missingTurnover.activity!.rows[2].matchedValue = null;
  const wrongSource = steady(10);
  wrongSource.activity!.source = 'VPS fallback';
  const reports = sectorRotation({
    VNINDEX: steady(0), AAA: steady(100, 200), ABB: steady(50), BAA: steady(200, 100), UNKNOWN: steady(50),
    MISSING_PRICE: missingPrice, MISSING_TURNOVER: missingTurnover, WRONG_SOURCE: wrongSource,
  }, {
    AAA: industry('A'), ABB: industry('A'), BAA: industry('B'),
    MISSING_PRICE: industry('A'), MISSING_TURNOVER: industry('A'), WRONG_SOURCE: industry('C'),
  }, ['VNINDEX', 'VN30', 'AAA', 'ABB', 'BAA', 'UNKNOWN', 'AAA', 'MISSING_PRICE', 'MISSING_TURNOVER', 'WRONG_SOURCE']);

  assert.equal(reports.status, 'ready');
  assert.deepEqual(reports.sources, ['VNDirect stock_prices']);
  assert.deepEqual(reports.windows, {
    previous: {from: dates[15], to: dates[19]}, current: {from: dates[20], to: dates[24]},
  });
  assert.deepEqual(reports.coverage, {
    requested: 7, priceAligned: 6, matched: 4, classified: 3, unclassified: 1,
    missingPrice: 1, missingActivity: 2, zeroTurnover: 0,
    sectors: [
      {...industry('A'), requested: 4, matched: 2},
      {...industry('B'), requested: 1, matched: 1},
      {...industry('C'), requested: 1, matched: 0},
    ],
  });
  assert.deepEqual(reports.market, {previous: 400, current: 400, changePct: 0});
  const a = reports.sectors[0];
  assert.equal(a.id, 'A');
  assert.equal(a.scopeCount, 4);
  assert.deepEqual(a.share, {previous: 37.5, current: 62.5, changePp: 25});
  assert.equal(a.avgValue.current, 250);
  approximate(a.avgValue.changePct!, 200 / 3);
  assert.deepEqual(a.leaders, [{symbol: 'AAA', value: 1_000, share: 80}, {symbol: 'ABB', value: 250, share: 20}]);
  assert.equal(a.excludingLeaders, null);
  assert.equal(a.memberRows[1].previousValue, 250);
  approximate(a.memberRows[1].previousShare!, 100 / 3);
});

test('reported zero is retained while an all-zero ticker and an undefined market day are counted separately', () => {
  const result = sectorRotation({
    VNINDEX: steady(0),
    AAA: feed(repeated(10), [15, 15, 0, 15, 15]),
    BBB: feed(repeated(10), [5, 5, 0, 5, 5]),
    ZERO: steady(0),
  }, {AAA: industry('A'), BBB: industry('B'), ZERO: industry('A')}, ['AAA', 'BBB', 'ZERO']);

  assert.equal(result.coverage.matched, 2);
  assert.equal(result.coverage.zeroTurnover, 1);
  assert.equal(result.coverage.missingActivity, 0);
  const a = result.sectors[0];
  assert.deepEqual(a.persistence, {above: 4, observed: 4});
  assert.deepEqual(a.dailyShare.map(day => day.share), [75, 75, null, 75, 75]);
  assert.deepEqual(a.dailyShare.map(day => day.date), dates.slice(20, 25));
  assert.deepEqual(a.share, {previous: 50, current: 75, changePp: 25});
  assert.equal(a.avgValue.current, 12);
});

test('fixed leaders are removed from both five-day numerators and the whole market denominators', () => {
  const membership = {AAA: industry('A'), AAB: industry('A'), AAC: industry('A'), AAD: industry('A'), BBB: industry('B')};
  const symbols = Object.keys(membership);
  const result = sectorRotation({
    VNINDEX: steady(0), AAA: steady(10, 60), AAB: steady(20, 40),
    AAC: steady(10, 5), AAD: steady(10, 5), BBB: steady(50, 60),
  }, membership, symbols);
  const a = result.sectors[0];
  assert.deepEqual(a.members, ['AAA', 'AAB', 'AAC', 'AAD']);
  assert.equal(a.remainingCount, 2);
  approximate(a.share.changePp, 100 * 110 / 170 - 50);
  approximate(a.leaderShare!, 100 * 100 / 110);
  approximate(a.excludingLeaders!.previous, 100 * 20 / 70);
  approximate(a.excludingLeaders!.current, 100 * 10 / 70);
  assert.ok(a.excludingLeaders!.changePp < 0);

  const broad = sectorRotation({
    VNINDEX: steady(0), AAA: steady(10, 12), AAB: steady(10, 12),
    AAC: steady(10, 12), AAD: steady(10, 12), BBB: steady(50),
  }, membership, symbols).sectors[0];
  assert.deepEqual(broad.leaders.map(member => member.symbol), ['AAA', 'AAB']);
  assert.ok(broad.excludingLeaders!.changePp > 0);
});

test('a gain in turnover share can coincide with falling sector turnover', () => {
  const result = sectorRotation({
    VNINDEX: steady(0), AAA: steady(20, 10), BBB: steady(80, 10),
  }, {AAA: industry('A'), BBB: industry('B')}, ['AAA', 'BBB']);

  const a = result.sectors[0];
  assert.equal(a.share.changePp, 30);
  assert.equal(a.avgValue.changePct, -50);
  assert.equal(result.market?.changePct, -80);
});

test('cutoff excludes the unclosed benchmark and rejects preclose turnover independently', () => {
  const benchmark = feed(repeated(0), repeated(0), 26);
  benchmark.fetchedAt = Date.parse(`${dates[25]}T15:00:00+07:00`);
  const fresher = steady(10);
  fresher.candles.push({
    ...fresher.candles.at(-1)!,
    time: Date.parse(`${dates[25]}T07:00:00+07:00`) / 1_000,
  });
  fresher.sessionDate = dates[25];
  fresher.fetchedAt = close(dates[25]);
  fresher.activity!.rows.push({...fresher.activity!.rows.at(-1)!, date: dates[25], matchedValue: 999_999});
  const earlyTape = steady(10);
  earlyTape.activity!.fetchedAt = Date.parse(`${dates[24]}T15:59:59+07:00`);
  const duplicateTape = steady(10);
  duplicateTape.activity!.rows.push(duplicateTape.activity!.rows[1]);
  const result = sectorRotation({
    VNINDEX: benchmark, AAA: fresher, EARLY: earlyTape, DUPLICATE: duplicateTape,
  }, {AAA: industry('A'), EARLY: industry('A'), DUPLICATE: industry('A')}, ['AAA', 'EARLY', 'DUPLICATE']);

  assert.equal(result.asOf, dates[24]);
  assert.equal(result.coverage.missingActivity, 2);
  assert.equal(result.coverage.matched, 1);
  assert.deepEqual(result.market, {previous: 10, current: 10, changePct: 0});
});

test('CMF breadth uses valid rolling volume denominators and index-relative return uses aligned closes', () => {
  const growing = steady(0, 10);
  for (const [i, bar] of growing.candles.entries()) {
    bar.volume = i < 20 ? 0 : 1_000;
    bar.close = i < 20 ? 100 : 105;
  }
  const losing = steady(20);
  for (const bar of losing.candles) bar.close = 95;
  const benchmark = steady(0);
  benchmark.candles.at(-1)!.close = 104;
  const group = sectorRotation({VNINDEX: benchmark, AAA: growing, AAB: losing}, {
    AAA: industry('A'), AAB: industry('A'),
  }, ['AAA', 'AAB']).sectors[0];

  assert.deepEqual(group.breadth, {previous: {positive: 0, count: 1}, current: {positive: 1, count: 2}});
  const row = group.memberRows.find(member => member.symbol === 'AAA')!;
  assert.equal(row.cmf20, 1);
  approximate(row.relativeReturnPct, 100 * (105 / 104 - 1));
  approximate(group.relativeReturnPct, 100 * (1.025 / 1.04 - 1));
});

test('missing calendar, missing exact observations and a zero market denominator have distinct outcomes', () => {
  const membership = {AAA: industry('A')};
  assert.equal(sectorRotation({}, membership, ['AAA']).status, 'missing-benchmark');
  const short = steady(0);
  short.candles.shift();
  assert.equal(sectorRotation({VNINDEX: short}, membership, ['AAA']).status, 'insufficient-sessions');

  const missing = steady(10);
  missing.activity!.rows[0].date = '2026-01-01';
  assert.equal(sectorRotation({VNINDEX: steady(0), AAA: missing}, membership, ['AAA']).status, 'no-cohort');

  const zero = sectorRotation({VNINDEX: steady(0), AAA: steady(0, 20)}, membership, ['AAA']);
  assert.equal(zero.status, 'no-turnover');
  assert.equal(zero.coverage.matched, 1);
  assert.deepEqual(zero.market, {previous: 0, current: 20, changePct: null});
  assert.deepEqual(zero.sectors, []);
});
