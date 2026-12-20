import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectFeed} from '../scripts/study-universe';
import {vnDateFromUnix as day} from '../src/quant/dates';
import type {Feed} from '../src/model';

test('UNIVERSE-1 · chốt lịch, giữ khoảng trống và loại lịch sử không đủ điều kiện',()=>{
 const time=Date.parse('2026-12-18T00:00:00Z')/1000;
 const candles=Array.from({length:251},(_,i)=>({time:time-(250-i)*86400,open:10,low:9,high:11,close:10,volume:100}));
 const f:Feed={source:'VNDirect',unit:'VND',priceBasis:'ADJUSTED_OHLC',frequency:'D1',cached:false,
  sessionDate:day(time),fetchedAt:(time+36000)*1000,candles};
 assert.equal(inspectFeed(f).feed?.sessionDate,'2026-12-17');
 assert.equal(inspectFeed(f,false,new Set(candles.slice(1).map(b=>day(b.time)))).reason,'SHORT');
 assert.equal(inspectFeed({...f,priceBasis:'UNVERIFIED'}).reason,'SOURCE');
 assert.equal(inspectFeed({...f,source:'DEMO'}).reason,'SOURCE');
 assert.equal(inspectFeed({...f,candles:[candles[0],...candles]}).reason,'INVALID');
});
