import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchFeeds} from '../src/data';
import {fromVndirect} from '../server/market.mjs';

test('scan accounts for missing and malformed responses, then retries just those tickers before close',async t=>{
 const original=globalThis.fetch;
 const now=Date.parse('2026-11-20T00:00:00Z');
 t.mock.method(Date,'now',()=>now+60_000);
 const feed={source:'fixture',sessionDate:'2026-11-20',fetchedAt:now,cached:false,candles:[{time:now/1000,open:10,low:10,high:11,close:11,volume:200}]};
 let retry=false;const requests:string[]=[];
 globalThis.fetch=async(input)=>{
  requests.push(String(input));
  return Response.json({series:retry?{EEE:feed,DDD:feed}:{VNINDEX:feed,CCC:feed,DDD:{...feed,sessionDate:'2026-10-01'},XXX:feed}});
 };
 try{
  const symbols=['CCC','DDD','EEE'],signal=new AbortController().signal;
  const first=await fetchFeeds(symbols,400,'',signal,()=>{});
  assert.deepEqual(Object.keys(first.series),['VNINDEX','CCC']);assert.deepEqual(Object.keys(first.errors),['DDD','EEE']);
  retry=true;
  const fixed=await fetchFeeds(symbols,400,'',signal,()=>{},{feeds:first.series,errors:first.errors});
  assert.ok(requests.at(-1)?.includes('symbols=DDD,EEE&'));assert.equal(fixed.series.CCC,first.series.CCC);assert.deepEqual(fixed.errors,{});
 }finally{globalThis.fetch=original;}
});
test('VNDirect mismatched symbol invalidates the response',async()=>{
 await assert.rejects(fromVndirect('FPT',400,async()=>Response.json({data:[{code:'HPG'}]})),/sai mã/);
});
