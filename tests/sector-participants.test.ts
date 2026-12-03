import test from 'node:test';
import assert from 'node:assert/strict';
import { sectorParticipantFlows } from '../src/recommend/sector-participants';

const session = '2026-12-03';

test('CafeF sides retain a reported zero and distinguish unavailable data from old data', () => {
  const flows = sectorParticipantFlows([
    { symbol:'AAA', date:session, f:0, p:null },
    { symbol:'AAA', date:'2026-12-02', f:300, p:-50 },
    { symbol:'BBB', date:'2026-12-01', f:null, p:100 },
    { symbol:'BBB', date:session, f:null, p:NaN },
    { symbol:'BBB', date:'2026-12-04', f:300, p:35 },
    { symbol:'CCC', date:session, f:500, p:700 },
  ], ['AAA','BBB'], session);

  assert.deepEqual(flows, {
    scope:2,
    foreign:{ net:0, covered:1, latest:session },
    proprietary:{ net:null, covered:0, latest:'2026-12-02' },
  });
});

test('CafeF sides sum exact-day, in-scope values with one observation per ticker', () => {
  const flows = sectorParticipantFlows([
    { symbol:'AAA', date:session, f:100, p:0 },
    { symbol:'AAA', date:session, f:100, p:null },
    { symbol:'BBB', date:session, f:-25, p:null },
    { symbol:'BBB', date:session, f:null, p:-30 },
    { symbol:'CCC', date:session, f:Infinity, p:50 },
  ], ['BBB','AAA','BBB','CCC'], session);

  assert.deepEqual(flows, {
    scope:3,
    foreign:{ net:75, covered:2, latest:session },
    proprietary:{ net:20, covered:3, latest:session },
  });
});

test('a conflicting ticker and session is omitted independently per CafeF side in either input order', () => {
  const rows = [
    { symbol:'AAA', date:session, f:25, p:-12 },
    { symbol:'AAA', date:session, f:30, p:-12 },
    { symbol:'AAA', date:session, f:25, p:null },
    { symbol:'AAA', date:'2026-12-01', f:0, p:null },
    { symbol:'AAA', date:'2026-12-02', f:17, p:null },
    { symbol:'AAA', date:'2026-12-02', f:30, p:null },
  ];
  const expected = {
    scope:1,
    foreign:{ net:null, covered:0, latest:'2026-12-01' },
    proprietary:{ net:-12, covered:1, latest:session },
  };

  assert.deepEqual(sectorParticipantFlows(rows,['AAA'],session), expected);
  assert.deepEqual(sectorParticipantFlows([...rows].reverse(),['AAA'],session), expected);
});

test('malformed dates and unavailable as-of cannot produce a reported zero', () => {
  const rows = [
    { symbol:'AAA', date:'2026-11-31', f:0, p:0 },
    { symbol:'AAA', date:'2026-12-02T00:00:00Z', f:10, p:10 },
  ];
  const empty = { net:null, covered:0, latest:null };

  for (const day of [session, '2026-11-31', null]) {
    assert.deepEqual(sectorParticipantFlows(rows,['AAA'],day), {
      scope:1, foreign:empty, proprietary:empty,
    });
  }
});
