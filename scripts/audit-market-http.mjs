// Run with node --import tsx scripts/audit-market-http.mjs. Uses local HTTP and
// deterministic OHLCV. No provider credentials or live requests.
import http from 'node:http';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {FULL_WATCHLIST} from '../src/quant/config.ts';
import {demoSeries} from '../src/quant/demo-data.ts';
import {fetchFeeds} from '../src/data.ts';
import {marketHandler} from '../server/market.mjs';

const symbols=[...FULL_WATCHLIST],missing=symbols[0],short=symbols[1];
const originalFetch=globalThis.fetch;
let recovering=false;
const requests=[];
const server=http.createServer(marketHandler);
server.listen(0,'127.0.0.1');
await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
globalThis.fetch=async(input,options)=>{
 const url=new URL(String(input),origin);
 if(url.origin===origin){
  requests.push(url.searchParams.get('symbols'));
  return originalFetch(url,options);
 }
 if(url.hostname==='histdatafeed.vps.com.vn')return Response.json({s:'no_data'});
 assert.equal(url.hostname,'api-finfo.vndirect.com.vn');
 const code=url.searchParams.get('q').slice(5);
 if(code===missing&&!recovering)return new Response('',{status:503});
 const candles=demoSeries(code,code===short?100:400);
 const factor=code==='VNINDEX'?1:1000;
 return Response.json({data:candles.reverse().map(b=>({
  code,date:new Date(b.time*1000).toISOString().slice(0,10),open:b.open/factor,close:b.close/factor,
  high:b.high/factor,low:b.low/factor,nmVolume:b.volume
 }))});
};
try{
 const signal=new AbortController().signal;
 const initial=await fetchFeeds(symbols,400,'',signal,()=>{});
 assert.deepEqual(Object.keys(initial.errors),[missing]);
 assert.equal(initial.series[short].candles.length,100);
 assert.ok(initial.series.VNINDEX);
 const before=requests.length;recovering=true;
 const retry=await fetchFeeds(symbols,400,'',signal,()=>{},{feeds:initial.series,errors:initial.errors});
 assert.deepEqual(requests.slice(before),[missing]);
 assert.deepEqual(retry.errors,{});assert.equal(retry.series[short],initial.series[short]);
 assert.equal(Object.keys(retry.series).length,symbols.length+1);
 console.log(JSON.stringify({symbols:symbols.length,firstRequests:before,retryRequests:requests.slice(before),short,loaded:Object.keys(retry.series).length-1,benchmark:true}));
}finally{globalThis.fetch=originalFetch;await new Promise(resolve=>server.close(resolve));}
