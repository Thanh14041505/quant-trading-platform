import test from 'node:test';
import assert from 'node:assert/strict';
import type {Feed} from '../src/model';
import {demoSeries} from '../src/quant/demo-data';
import {overviewMarket,linePoints} from '../src/overview/market';
import {measureMove} from '../src/chart-values';
import {screenFromHash} from '../src/workspace/ui-state';

const time=Date.parse('2026-12-11T16:30:00+07:00');
function feed(prices:number[],last=time):Feed {
  return {source:'VPS',sessionDate:'2026-12-11',cached:false,fetchedAt:last,
    candles:prices.map((close,i)=>({close,open:close,low:close,high:close,volume:2000,time:(time-6*3600000)/1000-(prices.length-1-i)*86400}))};
}
const VNINDEX=feed([1000,1001,1002]);

test('dashboard uses unique symbols with identical closed VNINDEX dates, no intraday or mixed demo',()=>{
  const gap=feed([50,60,70]);
  gap.candles.splice(1,1);
  const all={VNINDEX,A:feed([20,22]),B:feed([8,6]),C:feed([10,10]),LATE:feed([3,4],time-3600000),GAP:gap,
    ERR:feed([10,NaN]),DEMO:{...feed([2,3]),source:'DEMO tổng hợp'},W:{...feed([5,6]),frequency:'W'}};
  const bank={id:'1',name:'Ngân hàng',level:'2',taxonomy:'test'};
  const m=overviewMarket(all,[...Object.keys(all),'A','MISSING'],{A:bank,B:bank},false);
  assert.deepEqual([m.requested,m.up,m.flat,m.down],[9,1,1,1]);
  assert.deepEqual(m.excluded,['LATE','GAP','ERR','DEMO','W','MISSING']);
  assert.equal(m.asOf,'2026-12-11');
  assert.equal(m.sectors[0].count,2);
  assert.ok(Math.abs(m.sectors[0].change+7.5)<1e-8);
  assert.equal(m.regime,null);
});

test('both feeds roll back together before 16h, stale end dates do not count as a one-day move',()=>{
  const morning=time-3600000;
  const m=overviewMarket({VNINDEX:feed([1,2,3],morning),A:feed([4,2,9],morning),B:feed([4,5,6])},['A','B'],{},false);
  assert.equal(m.asOf,'2026-12-10');
  assert.deepEqual(m.excluded,['B']);
  assert.equal(m.quotes[0].change,-50);
  assert.equal(overviewMarket({A:feed([1,2])},['A'],{},false).quotes.length,0);
});

test('demo only when requested, long history enables the shared regime engine',()=>{
  const demo={...VNINDEX,source:'DEMO',candles:demoSeries('VNINDEX',210,time)};
  assert.equal(overviewMarket({VNINDEX:demo},[],{},false).benchmark.length,0);
  assert.equal(overviewMarket({VNINDEX:demo},[],{},true).regime,null); // demo index has no CMF
  const withVolume={...demo,candles:demo.candles.map(b=>({...b,volume:1000}))};
  assert.ok(overviewMarket({VNINDEX:withVolume},[],{},true).regime);
});

test('flat plots are centered, measurement uses chronological closes across zoom offsets',()=>{
  assert.deepEqual(linePoints([1,1],80,40),[{x:0,y:20},{x:80,y:20}]);
  const data=feed([8,12,6]).candles;
  const move=measureMove(data,2,0)!;
  assert.equal(move.change,-25);
  assert.equal(move.bars,2);
  assert.deepEqual(move,measureMove(data,0,2));
  assert.equal(measureMove(data,1,1)?.change,0);
  assert.equal(measureMove(data,-1,2),null);
});

test('a new visit opens overview, saved screen and explicit routes take precedence',()=>{
  assert.equal(screenFromHash(''),'overview');
  assert.equal(screenFromHash('','flow'),'flow');
  assert.equal(screenFromHash('#overview','scanner'),'overview');
  assert.equal(screenFromHash('#stock-FPT','overview'),'scanner');
  assert.equal(screenFromHash('#scanner-health'),'scanner');
});
