import test from 'node:test';
import assert from 'node:assert/strict';
import {factorsAt,summary} from '../scripts/study-factor-ic';
import {spearman} from '../src/validation/statistics';
import {vnDateFromUnix as day} from '../src/quant/dates';
import type {Feed} from '../src/model';

test('IC-1 · cắt tương lai giữ nguyên mọi yếu tố',()=>{
 const candles=Array.from({length:310},(_,i)=>({time:1600000000+i*86400,open:20000+i,close:20001+i,high:20200+i,low:19800+i,volume:1e6}));
 const f={source:'VNDirect',candles,fetchedAt:1700000000000,priceBasis:'ADJUSTED_OHLC',unit:'VND'} as Feed;
 const cut={...f,candles:candles.slice(0,280)},date=day(candles[279].time);
 const actual=factorsAt(f,f,date,5e9);
 assert.ok(actual);
 assert.deepEqual(actual,factorsAt(cut,cut,date,5e9));
});
test('IC-1 · quy luật tăng, ngẫu nhiên có seed và độ lệch mẫu',()=>{
 let seed=19;
 const x=Array.from({length:5000},(_,i)=>i),noise=x.map(()=>seed=seed*16807%2147483647);
 assert.equal(spearman(x,x.map(i=>i*i)),1);
 assert.ok(Math.abs(spearman(x,noise)!)<.05);
 assert.equal(summary([1,2,3],5)?.sd,1);
});
