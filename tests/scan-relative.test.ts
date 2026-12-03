import assert from 'node:assert/strict';
import test from 'node:test';
import type {Feed} from '../src/model';
import {scanRelative} from '../src/workspace/scan-relative';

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
