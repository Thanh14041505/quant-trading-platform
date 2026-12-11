import test from 'node:test';
import assert from 'node:assert/strict';
import {chartRange, fitChart, panChart, zoomChart} from '../src/chart-viewport';

test('panning stops at each end and retains the number of visible candles', () => {
  const initial = {count:80, offset:0};
  assert.deepEqual(chartRange(300, panChart(300, initial, 13)), {start:207, end:287, count:80, offset:13});
  assert.deepEqual(chartRange(300, panChart(300, initial, 600)), {start:0, end:80, count:80, offset:220});
  assert.deepEqual(panChart(300, {count:80,offset:13}, -90), initial);
  assert.deepEqual(chartRange(7, initial), {start:0, end:7, count:7, offset:0});
});

test('cursor-anchored zoom stays on the same historical candle or fixes the right edge at latest', () => {
  const before = chartRange(300, {count:80,offset:33});
  const anchor = .25;
  const after = chartRange(300, zoomChart(300,before,.5,anchor));
  assert.equal(before.start + before.count * anchor, after.start + after.count * anchor);
  assert.deepEqual(zoomChart(300,{count:80,offset:0},.5,1), {count:40,offset:0});
  assert.deepEqual(zoomChart(300,{count:80,offset:0},.001,1), {count:10,offset:0});
});

test('fitting structure frames older bars without moving the window all the way to the latest candle', () => {
  assert.deepEqual(chartRange(300,fitChart(300,115,145,5)), {start:110, end:151, count:41, offset:149});
  assert.deepEqual(chartRange(300,fitChart(300,290,299,5)), {start:285, end:300, count:15, offset:0});
  assert.deepEqual(chartRange(0,{count:80,offset:0}), {start:0, end:0, count:0, offset:0});
});
