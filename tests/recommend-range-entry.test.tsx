import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {defaults} from '../src/model';
import {netRewardRisk} from '../src/execution';
import {rangeEntry} from '../src/recommend/range-entry';
import {RangeEntryDetails} from '../src/recommend/RangeEntryDetails';

test('BVB 11/12 quote has no qualifying buy price in the observed base', () => {
  const stop=10250*.97;
  const read=rangeEntry([10250,10570.07],stop,10400,[{price:10650,source:'Đỉnh nền tích lũy'}],defaults);
  assert.equal(read.state,'THIN_REWARD');
  assert.equal(read.resistance?.price,10650);
  assert.equal(read.entry,null);
  assert.equal(Math.floor(read.maxEntry!),10188);
  assert.equal(read.economics?.netRR.toFixed(2),'0.36');
  assert.equal(read.economics?.netGainPct.toFixed(2),'1.79');
  assert.equal(read.economics?.netLossPct.toFixed(2),'4.97');
  const screen=renderToStaticMarkup(<RangeEntryDetails read={read} stop={stop}/>);
  for (const expected of ['Cản gần','10.65','9.94','0.36','1.30','10.188 đ','dưới vùng quan sát']) {
    assert.ok(screen.includes(expected),expected);
  }
  assert.ok(!screen.includes('Vùng giá đủ biên'));
});

test('A feasible pullback is capped by the nearest known barrier and fees', () => {
  const overhead=[{price:12400,source:'Đỉnh xa'},{price:11100,source:'Cản gần'}];
  const zone:[number,number]=[10000,10900];
  const read=rangeEntry(zone,9500,10600,overhead,defaults);
  assert.equal(read.state,'WAIT_PULLBACK');
  assert.equal(read.resistance?.price,11100);
  assert.ok(read.entry);
  assert.equal(read.entry[0],zone[0]);
  assert.ok(netRewardRisk(read.entry[1],9500,11100,defaults)>=defaults.minRR);
  assert.ok(netRewardRisk(read.entry[1]+1,9500,11100,defaults)<defaults.minRR);
  assert.equal(rangeEntry(zone,9500,read.entry[1],overhead,defaults).state,'IN_RANGE');
  const passed=rangeEntry(zone,9500,11100,overhead,defaults);
  assert.equal(passed.state,'TARGET_PASSED');
  assert.equal(passed.entry,null);
  assert.equal(rangeEntry(zone,9500,9400,overhead,defaults).state,'INVALIDATED');
  assert.equal(rangeEntry(zone,9500,10500,[],defaults).state,'NO_LEVELS');
});
