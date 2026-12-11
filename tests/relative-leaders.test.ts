import assert from 'node:assert/strict';
import test from 'node:test';
import type {Feed} from '../src/model';
import {flowContinuity} from '../src/money-flow/continuity';
import {relativeLeaderReport, type RelativeLeaderOptions} from '../src/recommend/relative-leaders';
import {createScanPeerGroups} from '../src/workspace/scan-peer-groups';
import {scanRelative} from '../src/workspace/scan-relative';
import {sectorWave} from '../src/workspace/sector-wave';

const allDates = Array.from({length: 70}, (_, i) => new Date(Date.UTC(2026, 8, 1 + i)))
  .filter(day => ![0, 6].includes(day.getUTCDay()))
  .map(day => day.toISOString().slice(0, 10));
const names = ['AAA', 'BBB', 'CCC', 'DDD', 'EEE', 'FFF', 'GGG'];
const sector = {
  AAA: {id: 'bank', name: 'Ngân hàng'},
  BBB: {id: 'bank', name: 'Ngân hàng'},
  CCC: {id: 'bank', name: 'Ngân hàng'},
  DDD: {id: 'tech', name: 'Công nghệ'},
  EEE: {id: 'tech', name: 'Công nghệ'},
  FFF: {id: 'power', name: 'Điện'},
};
const near = (actual: number | null, expected: number) => {
  assert.ok(actual !== null && Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);
};

function feed(lastClose: number, dates = allDates): Feed {
  const day = dates.at(-1)!;
  return {
    source: 'VNDirect', cached: false, frequency: 'D1', sessionDate: day,
    fetchedAt: Date.parse(`${day}T17:00:00+07:00`),
    candles: dates.map((date, i) => {
      const close = i === dates.length - 1 ? lastClose : 10_000;
      return {
        time: Date.parse(`${date}T07:00:00+07:00`) / 1000,
        close, open: close, high: close + 1, low: close - 1, volume: 100,
      };
    }),
  };
}

function data() {
  return {
    VNINDEX: feed(10_000), AAA: feed(15_000), BBB: feed(11_000), CCC: feed(9_000),
    DDD: feed(10_000), EEE: feed(10_500), FFF: feed(10_200), GGG: feed(10_100),
  };
}

function setActivity(item: Feed, currentValue = 3_000_000, currentVolume = 80) {
  const result = {
    source: 'VNDirect stock_prices', fetchedAt: item.fetchedAt,
    rows: allDates.map((date, i) => ({
      date, matchedValue: i >= allDates.length - 5 ? currentValue : 1_000_000,
      matchedVolume: i >= allDates.length - 5 ? currentVolume : 100,
      putThroughVolume: 5_000_000, putThroughValue: 50_000_000_000,
    })),
  };
  item.activity = result;
  return result.rows;
}

function report(feeds: Record<string, Feed>, options: Partial<RelativeLeaderOptions> = {}, scope = names) {
  return relativeLeaderReport(feeds, scope, scanRelative(feeds, scope), sector, {
    period: 5, minimumValue: 2_000_000, ...options,
  });
}

test('the exact market and sector windows use separate ex-self peers at all three horizons', () => {
  const feeds = data();
  const market = report(feeds, {period: 20});
  assert.equal(market.status, 'ready');
  assert.equal(report(feeds, {sectorId: ''}).comparison, 'SCAN');
  assert.deepEqual(market.sessions, allDates.slice(-21));
  assert.equal(market.coverage.requested, 7);
  assert.equal(market.rows[0].symbol, 'AAA');
  const leader = market.rows[0];
  assert.equal(leader.market?.peers, 6);
  assert.equal(leader.industry?.peers, 2);
  near(leader.market?.read.excessPp ?? null, 50 - 8 / 6);
  near(leader.industry?.read.excessPp ?? null, 50);
  assert.equal(leader.marketHorizons[5]?.read.from, allDates.at(-6));
  assert.equal(leader.industryHorizons[10]?.read.from, allDates.at(-11));
  assert.equal(leader.industryHorizons[20]?.read.to, allDates.at(-1));
  assert.equal(market.rows.find(row => row.symbol === 'DDD')?.industry?.peers, 1);
  assert.equal(market.rows.find(row => row.symbol === 'GGG')?.industry, null);

  const bank = report(feeds, {period: 10, sectorId: 'bank'});
  assert.equal(bank.comparison, 'SECTOR');
  assert.equal(bank.coverage.priceEligible, 3);
  assert.deepEqual(bank.rows.map(row => row.symbol), ['AAA', 'BBB', 'CCC']);
  near(bank.rows[0].industry?.read.excessPp ?? null, 50);
  assert.equal(bank.rows[1].aboveBenchmark, false);
  assert.equal(report(feeds, {sectorId: 'tech'}).status, 'insufficient-cohort');
  assert.equal(report(feeds, {sectorId: 'power'}).status, 'insufficient-cohort');
  assert.equal(report(feeds, {sectorId: 'none'}).status, 'unknown-sector');
});

test('a sector cannot substitute its own missing-date calendar or mixed mode', () => {
  const feeds = data();
  feeds.BBB = feed(15_000, allDates.filter(date => date !== allDates.at(-15)));
  const week = report(feeds, {sectorId: 'bank'});
  assert.equal(week.status, 'ready');
  assert.equal(week.coverage.priceEligible, 3);

  const month = report(feeds, {sectorId: 'bank', period: 20});
  assert.equal(month.status, 'insufficient-cohort');
  assert.equal(month.coverage.priceEligible, 2);
  assert.deepEqual(month.sessions, allDates.slice(-21));
  assert.deepEqual(month.rows, []);
  feeds.BBB.source = 'DEMO';
  assert.equal(report(feeds, {sectorId: 'bank'}).coverage.priceEligible, 2);
});

test('Money Flow and Relative Leaders reuse identical sector readings and coverage on one scan day', () => {
  const feeds=data();
  feeds.BBB=feed(11_000,allDates.filter(date=>date!==allDates.at(-15)));
  const scan=scanRelative(feeds,names);
  const peerGroups=createScanPeerGroups(feeds,[...names,' AAA ','VNINDEX'],scan,sector);
  assert.equal(peerGroups.scope.length,names.length);
  assert.equal(peerGroups.reportFor('unknown'),undefined);
  assert.strictEqual(peerGroups.reportFor('bank'),peerGroups.reportFor('bank'));

  const wave=sectorWave(feeds,names,[{...sector.AAA,symbols:['AAA','BBB','CCC']}]);
  const industry={...sector.AAA,taxonomy:'Finlens',level:'2'};
  const sectorContext={wave,bySymbol:{AAA:{industry,sector:wave.byGroup.bank}}};
  const first=relativeLeaderReport(feeds,names,scan,sector,{period:5,minimumValue:0},peerGroups).rows[0];
  const flow=flowContinuity({symbol:'AAA',asOf:feeds.AAA.candles.at(-1)!.time,scan,peerGroups,sectorContext});
  assert.strictEqual(flow.horizons[5].market?.read,first.market?.read);
  assert.strictEqual(flow.horizons[5].industry?.read,first.industry?.read);
  assert.equal(flow.horizons[5].industry?.peers,2);
  assert.equal(flow.horizons[20].industry?.peers,1);
  assert.equal(flow.horizons[20].industryCoverage?.count,2);
  assert.equal(flow.horizons[20].industryCoverage?.requested,3);
  assert.equal(flow.horizons[20].marketCoverage?.count,6);
  assert.equal(flow.horizons[20].marketCoverage?.requested,7);
  assert.strictEqual(flow.industryWave,wave.byGroup.bank);
});

test('Money Flow refuses to attach newer context to stale candles and preserves missing sector coverage', () => {
  const feeds=data();
  const scan=scanRelative(feeds,names);
  const peerGroups=createScanPeerGroups(feeds,names,scan,sector);
  const wave=sectorWave(feeds,names,[{...sector.AAA,symbols:['AAA','BBB','CCC']}]);
  const industry={...sector.AAA,taxonomy:'Finlens',level:'2'};
  const sectorContext={wave,bySymbol:{AAA:{industry,sector:wave.byGroup.bank}}};
  const older=flowContinuity({symbol:'AAA',asOf:feeds.AAA.candles.at(-2)!.time,scan,peerGroups,sectorContext});
  assert.strictEqual(older.industry,industry);
  assert.equal(older.industryWave,null);
  assert.equal(older.horizons[5].market,null);
  assert.equal(older.horizons[20].industryCoverage,null);
  const unclassified=flowContinuity({symbol:'GGG',asOf:feeds.GGG.candles.at(-1)!.time,scan,peerGroups,sectorContext});
  assert.equal(unclassified.industry,null);
  assert.ok(unclassified.horizons[10].market);
  assert.equal(unclassified.horizons[10].industry,null);
});

test('top 10 keeps stable price ties and original ranks after a cash or source filter', () => {
  const symbols = ['L', 'K', 'J', 'I', 'H', 'G', 'F', 'E', 'D', 'C', 'B', 'A'];
  const feeds = Object.fromEntries(symbols.map(symbol => [symbol, feed(12_000)]));
  setActivity(feeds.L);
  setActivity(feeds.K, 500_000);
  const raw = report(feeds, {}, symbols);
  assert.deepEqual(raw.rows.map(row => row.symbol), ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J']);
  assert.ok(raw.rows.every(row => row.rank === 1 && !row.aboveBenchmark));
  assert.equal(raw.coverage.passingFilter, 12);

  const sourceOnly = report(feeds, {liquidityFilter: 'MATCHED'}, symbols);
  assert.deepEqual(sourceOnly.rows.map(row => row.symbol), ['K', 'L']);
  assert.equal(sourceOnly.rows[0].liquidity.context, 'BELOW_FLOOR');
  const filtered = report(feeds, {liquidityFilter: 'MATCHED', applyFloor: true}, symbols);
  assert.equal(filtered.coverage.ranked, 12);
  assert.deepEqual(filtered.rows.map(row => [row.symbol, row.rank]), [['L', 1]]);

  const ranked = data();
  setActivity(ranked.BBB);
  assert.deepEqual(report(ranked, {applyFloor: true}).rows.map(row => [row.symbol, row.rank]), [['BBB', 2]]);
});

test('cash excludes put-through, while share volume uses its own same-basis period and baseline', () => {
  const feeds = data();
  const rows = setActivity(feeds.AAA, 3_000_000, 70);
  rows.at(-6)!.matchedVolume = 100_000;
  rows.at(-6)!.matchedValue = 1_000_000_000;
  const read = report(feeds).rows[0].liquidity;
  assert.deepEqual(
    [read.basis, read.medianValue, read.previousMedianValue, read.ratio, read.tradedDays, read.context],
    ['MATCHED', 3_000_000, 1_000_000, 3, 5, 'PASS'],
  );
  assert.deepEqual(
    [read.volumeBasis, read.volumeMedian, read.previousVolumeMedian, read.volumeRatio, read.volumeContext],
    ['MATCHED', 70, 100, .7, 'LOW'],
  );

  // Incomplete preceding matched metadata must never be compared with a D1 value or share proxy.
  assert.deepEqual(report(feeds, {volumeFilter: 'LOW', applyFloor: true}).rows.map(row => row.symbol), ['AAA']);
  assert.equal(report(feeds, {volumeFilter: 'NORMAL'}).rows.some(row => row.symbol === 'AAA'), false);
  feeds.AAA.activity!.rows = rows.slice(-5);
  const incomplete = report(feeds).rows[0].liquidity;
  assert.equal(incomplete.basis, 'MATCHED');
  assert.equal(incomplete.medianValue, 3_000_000);
  assert.equal(incomplete.previousMedianValue, null);
  assert.equal(incomplete.ratio, null);
  assert.equal(incomplete.volumeBasis, 'D1');
  near(incomplete.volumeRatio, 1);
  assert.equal(incomplete.volumeContext, 'NORMAL');

  // Duplicated official dates are ambiguous; estimate the whole current and previous cash windows from D1.
  feeds.AAA.activity!.rows.push(rows.at(-1)!);
  const duplicate = report(feeds).rows[0].liquidity;
  assert.equal(duplicate.basis, 'ESTIMATED');
  assert.equal(duplicate.medianValue, 1_000_000);
  assert.equal(duplicate.previousMedianValue, 1_000_000);
});

test('reported zero counts as zero trading and a normal-volume ratio cannot mask a thin window', () => {
  const feeds = data();
  const rows = setActivity(feeds.AAA, 3_000_000, 100);
  rows.at(-4)!.matchedValue = rows.at(-5)!.matchedValue = 0;
  rows.at(-4)!.matchedVolume = rows.at(-5)!.matchedVolume = 0;
  const unfiltered = report(feeds);
  const read = unfiltered.rows[0].liquidity;
  assert.equal(unfiltered.rows[0].symbol, 'AAA');
  assert.equal(read.medianValue, 3_000_000);
  assert.equal(read.tradedDays, 3);
  assert.equal(read.requiredTradedDays, 4);
  assert.equal(read.volumeContext, 'NORMAL');
  assert.equal(read.context, 'THIN');
  assert.deepEqual(report(feeds, {applyFloor: true}).rows, []);
  assert.equal(report(feeds, {applyFloor: true}).coverage.ranked, 7);

  feeds.BBB.candles.at(-2)!.volume = NaN;
  assert.equal(report(feeds).coverage.missingLiquidity, 1);
});

test('a 20-session window with 16 actual trades clears its floor and 15 trades does not', () => {
  const feeds = data();
  const rows = setActivity(feeds.AAA, 3_000_000, 100);
  for (const row of rows.slice(-4)) {
    row.matchedVolume = row.matchedValue = 0;
  }
  const options = {period: 20 as const, minimumValue: 1_000_000};
  const passing = report(feeds, options).rows[0].liquidity;
  assert.equal(passing.tradedDays, 16);
  assert.equal(passing.requiredTradedDays, 16);
  assert.equal(passing.passingFloor, true);
  rows.at(-5)!.matchedValue = rows.at(-5)!.matchedVolume = 0;
  const thin = report(feeds, options).rows[0].liquidity;
  assert.equal(thin.tradedDays, 15);
  assert.equal(thin.context, 'THIN');
});
