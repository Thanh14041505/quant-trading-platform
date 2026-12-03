import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chartZones} from '../src/quant/chart-zones';
import type {Candle} from '../src/quant/types';

const eod=(date:string)=>Date.parse(date+'T16:15:00+07:00');
const bar=(date:string,low:number,high:number):Candle=>({time:Date.parse(date)/1000,low,high,open:low,close:high,volume:10000});
const gap=[bar('2024-01-02',95,100),bar('2024-01-03',98,106),bar('2024-01-04',105,110)];
test('three-bar FVG uses confirmed candles and retires only when filled',()=>{
 const before=Date.parse('2024-01-04T14:00:00+07:00');
 assert.deepEqual(chartZones(gap,'D',before,.065),[]);
 const [z]=chartZones(gap,'D',eod('2024-01-04'),.065);
 assert.deepEqual([z.kind,z.side,z.low,z.high,z.known,z.touched],['FVG','tăng',100,105,gap[2].time,false]);
 const partial=[...gap,bar('2024-01-05',103,108)];
 assert.ok(chartZones(partial,'D',eod('2024-01-05'),.065).some(v=>v.origin===z.origin&&v.touched));
 assert.ok(!chartZones([...partial,bar('2024-01-08',100,109)],'D',eod('2024-01-08'),.065).some(v=>v.origin===z.origin));
});
test('holiday-short week zone first appears at next available daily close',()=>{
 const c=[bar('2024-03-08',95,100),bar('2024-03-15',98,106),bar('2024-03-21',105,110),bar('2024-03-25',110,115)];
 assert.deepEqual(chartZones(c,'W',eod('2024-03-21'),.065),[]);
 assert.equal(chartZones(c,'W',eod('2024-03-25'),.065)[0].known,c[3].time);
});
test('historical VSC OB forms on the breakout and expires on a close under its low',()=>{
 const c:Candle[]=JSON.parse(fs.readFileSync('docs/entry-audit/provider-sample.json','utf8')).feeds.VSC.candles;
 const date='2024-01-04',prefix=c.filter(b=>b.time<=Date.parse(date)/1000);
 for(const f of ['D','W','M'] as const){
  const zones=chartZones(c,f,eod(date),.065);
  assert.deepEqual(zones,chartZones(prefix,f,eod(date),.065));
  for(const kind of ['OB','FVG'])for(const side of ['tăng','giảm'])assert.ok(zones.filter(z=>z.kind===kind&&z.side===side).length<=3);
 }
 const same=(z:{origin:number;kind:string;side:string})=>z.kind==='OB'&&z.side==='tăng'&&z.origin===Date.parse('2024-01-02')/1000;
 assert.ok(!chartZones(c,'D',eod('2024-01-03'),.065).some(same));
 const ob=chartZones(c,'D',eod(date),.065).find(same)!;assert.deepEqual([ob.low,ob.high],[14087,14649]);
 assert.ok(!chartZones([...prefix,bar('2024-01-05',13800,14000)],'D',eod('2024-01-05'),.065).some(same));
});
