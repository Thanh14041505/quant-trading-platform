import assert from 'node:assert/strict';
import test from 'node:test';
import type {Feed} from '../src/model';
import {scanRelative,scanRelativeInCalendar} from '../src/workspace/scan-relative';

const dates = Array.from({length: 30}, (_, i) => Date.parse('2026-10-05') + i * 86_400_000)
  .filter(timestamp => ![0, 6].includes(new Date(timestamp).getUTCDay()))
  .map(timestamp => new Date(timestamp).toISOString().slice(0, 10));
const window = dates.slice(0, 11);
const benchmark = [100, 90, 95, 95, 105, 110, 99, 110, 110, 100, 110];
const primary = [100, 95, 103, 102, 112, 115, 110, 108, 120, 119, 121];
const secondary = [200, 180, 192, 190, 188, 200, 180, 200, 220, 200, 200];
const names = ['AAA', 'BBB', 'CCC'];
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

function feed(closes: number[], sessions = window, localHour = '17:00:00', source = 'VNDirect'): Feed {
  const sessionDate = sessions.at(-1)!;
  return {
    source, sessionDate, cached: false, frequency: 'D1',
    fetchedAt: Date.parse(`${sessionDate}T${localHour}+07:00`),
    candles: sessions.map((session, index) => ({
      time: Date.parse(`${session}T07:00:00+07:00`) / 1_000,
      open: closes[index], close: closes[index], high: closes[index] + 1, low: closes[index] - 1, volume: 1_000,
    })),
  };
}

const feeds = () => ({
  VNINDEX: feed(Array(11).fill(1_000)),
  AAA: feed(primary),
  BBB: feed(benchmark),
  CCC: feed(secondary),
});

test('equal initial weights leave the focal symbol out at both independently rebased horizons', () => {
  const data = feeds();
  const report = scanRelative(data, [...names, 'AAA', 'VNINDEX', 'VN30']);
  assert.equal(report.status, 'ready');
  assert.equal(report.calendarSource, 'VNINDEX');
  assert.equal(report.requested, 3);
  assert.equal(report.count, 3);
  assert.deepEqual(report.sessions, window);

  const row = report.rows.AAA;
  assert.equal(row.peers, 2);
  const week = row.horizons[5], twoWeeks = row.horizons[10];
  assert.equal(week.from, window[5]);
  assert.equal(twoWeeks.from, window[0]);
  assert.equal(twoWeeks.to, window[10]);
  near(week.stockReturnPct, (121 / 115 - 1) * 100);
  near(week.universeReturnPct, 0);
  near(week.excessPp, week.stockReturnPct);
  near(twoWeeks.stockReturnPct, 21);
  near(twoWeeks.universeReturnPct, 5);
  near(twoWeeks.excessPp, 16);

  data.AAA.candles.at(-1)!.close = 240;
  const changed = scanRelative(data, names);
  near(changed.rows.AAA.horizons[10].universeReturnPct, twoWeeks.universeReturnPct);
  assert.notEqual(changed.rows.BBB.horizons[10].universeReturnPct, report.rows.BBB.horizons[10].universeReturnPct);
});

test('down-day resilience compounds only the sessions when the focal peer basket fell', () => {
  const week = scanRelative(feeds(), names).rows.AAA.horizons[5];
  assert.equal(week.beatingDays, 3);
  assert.equal(week.downDays.count, 2);
  assert.equal(week.downDays.nonNegative, 0);
  assert.equal(week.downDays.beating, 2);
  const ownCompound = (110 / 115) * (119 / 120);
  const peerCompound = .9 * ((100 / 110 + 1) / 2) / 1.05;
  near(week.downDays.stockReturnPct!, 100 * (ownCompound - 1));
  near(week.downDays.universeReturnPct!, 100 * (peerCompound - 1));
  near(week.downDays.excessPp!, 100 * (ownCompound - peerCompound));
});

test('equal returns do not count as beating and a horizon with no down days has null down returns', () => {
  const rise = window.map((_, i) => 100 * 1.01 ** i);
  const report = scanRelative({
    AAA: feed(rise), BBB: feed(rise.map(close => 2 * close)), CCC: feed(rise.map(close => 3 * close)),
  }, names);
  const read = report.rows.AAA.horizons[10];
  assert.equal(report.calendarSource, 'scan-mode');
  assert.equal(report.calendarSupport, 3);
  near(read.excessPp, 0);
  assert.equal(read.beatingDays, 0);
  assert.deepEqual(read.downDays, {
    count: 0, nonNegative: 0, beating: 0, stockReturnPct: null, universeReturnPct: null, excessPp: null,
  });
});

test('calendar-only VNINDEX excludes its open tail and stock closures beyond that calendar', () => {
  const sessions = dates.slice(0, 12);
  const data = {
    VNINDEX: feed(Array(12).fill(NaN), sessions, '15:59:59'),
    AAA: feed([...primary, 10_000], sessions),
    BBB: feed(benchmark),
    CCC: feed(secondary),
    MISSED: feed(primary, [dates[0], ...dates.slice(2, 12)]),
  };
  const report = scanRelative(data, [...names, 'MISSED']);
  assert.equal(report.status, 'ready');
  assert.equal(report.calendarSource, 'VNINDEX');
  assert.equal(report.asOf, window[10]);
  assert.equal(report.count, 3);
  assert.deepEqual(report.excludedSymbols, ['MISSED']);
  near(report.rows.AAA.horizons[10].stockReturnPct, 21);
});

test('the fallback modal calendar never fills holes or mixes demo and live closes', () => {
  const {VNINDEX: _index, ...data} = feeds();
  const report = scanRelative({
    ...data,
    OTHER: feed(primary, [dates[0], ...dates.slice(2, 12)]),
    DEMO_PEER: feed(primary, window, '17:00:00', 'DEMO tổng hợp'),
    INVALID: feed(primary.map((v, i) => i === 2 ? 0 : v)),
  }, [...names, 'OTHER', 'DEMO_PEER', 'INVALID']);
  assert.equal(report.status, 'ready');
  assert.equal(report.calendarSource, 'scan-mode');
  assert.equal(report.calendarSupport, 3);
  assert.equal(report.count, 3);
  assert.deepEqual(report.excludedSymbols, ['OTHER', 'DEMO_PEER', 'INVALID']);
  assert.deepEqual(Object.keys(report.rows), names);
});

test('equal modal support selects a later end date but rejects two conflicting calendars ending together', () => {
  const later = dates.slice(1, 12);
  const split = [dates[0], ...dates.slice(2, 12)];
  const community = (sessions: string[], prefix: string) => Object.fromEntries(
    names.map((symbol, index) => [prefix + symbol, feed([primary, benchmark, secondary][index], sessions)]),
  );
  const choose = {...community(window, 'A'), ...community(later, 'B')};
  const report = scanRelative(choose, Object.keys(choose));
  assert.equal(report.status, 'ready');
  assert.equal(report.asOf, later.at(-1));
  assert.equal(report.calendarSupport, 3);
  assert.deepEqual(report.excludedSymbols, ['AAAA', 'ABBB', 'ACCC']);

  const ambiguous = {...community(split, 'C'), ...community(later, 'D')};
  const unresolved = scanRelative(ambiguous, Object.keys(ambiguous));
  assert.equal(unresolved.status, 'ambiguous-calendar');
  assert.equal(unresolved.calendarSupport, 3);
  assert.equal(unresolved.asOf, null);
  assert.deepEqual(unresolved.rows, {});
});

test('thin and wholly invalid scans cannot establish a peer benchmark', () => {
  const data = feeds();
  const single = scanRelative(data, ['AAA']);
  assert.equal(single.status, 'insufficient-cohort');
  assert.equal(single.count, 1);
  assert.deepEqual(single.rows, {});
  const two = scanRelative({AAA: data.AAA, BBB: data.BBB}, ['AAA', 'BBB']);
  assert.equal(two.status, 'missing-calendar');
  assert.equal(two.calendarSupport, 2);
  const invalid = scanRelative({
    AAA: feed(Array(11).fill(0)),
    BBB: feed(benchmark, [...window].reverse()),
    CCC: {...data.CCC, fetchedAt: Date.parse(`${dates[9]}T17:00:00+07:00`)},
  }, names);
  assert.equal(invalid.status, 'missing-calendar');
  assert.equal(invalid.calendarSupport, 0);
  assert.deepEqual(invalid.rows, {});
});

const longWindow = dates.slice(0,21);
const longCloses = {
  AAA: [...Array(10).fill(80),...primary],
  BBB: [...Array(10).fill(100),...benchmark],
  CCC: [...Array(10).fill(250),...secondary],
};
function longFeeds(sessions = longWindow) {
  return {
    VNINDEX: feed(Array(sessions.length).fill(1000),sessions),
    ...Object.fromEntries(Object.entries(longCloses).map(([symbol,closes])=>[symbol,feed(closes,sessions)])),
  } as Record<string,Feed>;
}

test('RS20 uses its own 21-session cohort without changing any original 5/10 read', () => {
  const data = longFeeds();
  data.RECENT = feed(primary,longWindow.slice(-11));
  data.GAP = feed(longCloses.BBB.filter((_,i)=>i!==3),longWindow.filter((_,i)=>i!==3));
  const scope = [...names,'RECENT','GAP'];
  const shortOnly = Object.fromEntries(Object.entries(data)
    .map(([symbol,d])=>[symbol,{...d,candles:d.candles.slice(-11)}]));
  const before = scanRelative(shortOnly,scope);
  const report = scanRelative(data,scope);

  assert.equal(report.count,5);
  assert.deepEqual(report.sessions,longWindow.slice(-11));
  assert.deepEqual(report.horizonCoverage[5].sessions,longWindow.slice(-6));
  assert.deepEqual(report.horizonCoverage[20],{
    status:'ready',calendarSource:'VNINDEX',sessions:longWindow,requested:5,count:3,calendarSupport:null,
    eligibleSymbols:names,excludedSymbols:['RECENT','GAP'],
  });
  for (const symbol of scope) {
    assert.equal(report.rows[symbol].peers,4);
    for (const period of [5,10] as const) {
      assert.deepEqual(report.rows[symbol].horizons[period],before.rows[symbol].horizons[period]);
    }
  }
  assert.equal(report.rows.RECENT.horizons[20],undefined);
  assert.equal(report.rows.GAP.horizons[20],undefined);
  const read = report.rows.AAA.horizons[20]!;
  assert.equal(read.peers,2);
  assert.equal(read.from,longWindow[0]);
  assert.equal(read.to,report.asOf);
  near(read.stockReturnPct,51.25);
  near(read.universeReturnPct,-5);
  near(read.excessPp,56.25);

  data.CCC.candles[1].close = 0;
  const unavailable = scanRelative(data,scope);
  assert.equal(unavailable.status,'ready');
  assert.equal(unavailable.horizonCoverage[20].status,'insufficient-cohort');
  assert.equal(unavailable.horizonCoverage[20].count,2);
  assert.equal(unavailable.rows.AAA.horizons[20],undefined);
  assert.deepEqual(unavailable.rows.AAA.horizons[10],report.rows.AAA.horizons[10]);
});

test('a 21-session modal vote stays anchored to the short window and rejects conflicting earlier histories', () => {
  const sessions = dates.slice(1,22);
  const alternate = [dates[0],...sessions.slice(1)];
  const data = longFeeds(sessions);
  data.VNINDEX.candles = data.VNINDEX.candles.slice(-11);
  data.DDD = feed(longCloses.AAA,alternate);
  data.EEE = feed(longCloses.BBB,alternate);
  data.FFF = feed(longCloses.CCC,alternate);
  const scope = [...names,'DDD','EEE','FFF'];
  const split = scanRelative(data,scope);
  assert.equal(split.asOf,sessions.at(-1));
  assert.equal(split.count,6);
  assert.equal(split.horizonCoverage[20].status,'ambiguous-calendar');
  assert.equal(split.horizonCoverage[20].calendarSupport,3);
  assert.equal(split.rows.AAA.horizons[20],undefined);

  delete data.VNINDEX;
  const agreed = scanRelative(data,scope.slice(0,-1));
  assert.equal(agreed.calendarSource,'scan-mode');
  assert.equal(agreed.horizonCoverage[20].calendarSource,'scan-mode');
  assert.equal(agreed.horizonCoverage[20].calendarSupport,3);
  assert.deepEqual(agreed.horizonCoverage[20].sessions,sessions);
  assert.deepEqual(agreed.horizonCoverage[20].eligibleSymbols,names);
  assert.equal(agreed.rows.DDD.horizons[20],undefined);
});

test('a sector can have one ex-self peer while retaining both market calendars and their mode', () => {
  const data = longFeeds();
  data.DEMO_PEER = feed(longCloses.CCC,longWindow,'17:00:00','DEMO');
  const market = scanRelative(data,names);
  const sector = scanRelativeInCalendar(data,['AAA','BBB','DEMO_PEER'],market);
  const read = sector.rows.AAA.horizons[20]!;
  assert.equal(sector.mode,'live');
  assert.deepEqual(sector.sessions,market.sessions);
  assert.equal(sector.asOf,market.asOf);
  assert.equal(sector.rows.AAA.peers,1);
  assert.equal(read.peers,1);
  assert.deepEqual(sector.horizonCoverage[20].sessions,market.horizonCoverage[20].sessions);
  assert.deepEqual(sector.horizonCoverage[20].excludedSymbols,['DEMO_PEER']);
  near(read.universeReturnPct,10);
  near(read.excessPp,41.25);

  const alone = scanRelativeInCalendar(data,['AAA','DEMO_PEER'],market);
  assert.equal(alone.status,'insufficient-cohort');
  assert.equal(alone.horizonCoverage[20].status,'insufficient-cohort');
  assert.deepEqual(alone.rows,{});
});

test('only closed dates enter RS20, even if stocks have a fetched close for the index open tail', () => {
  const data = longFeeds();
  const next = dates[21];
  const openIndex = feed(Array(22).fill(1000),[...longWindow,next],'15:59:59');
  data.VNINDEX = openIndex;
  data.AAA = feed([...longCloses.AAA,10_000],[...longWindow,next]);
  const report = scanRelative(data,names);
  assert.equal(report.asOf,longWindow.at(-1));
  assert.deepEqual(report.horizonCoverage[20].sessions,longWindow);
  near(report.rows.AAA.horizons[20]!.stockReturnPct,51.25);
});
