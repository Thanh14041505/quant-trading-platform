import test from 'node:test';import assert from 'node:assert/strict';
import {buildFinfoQuery,validateFinfoPayload} from '../server/finfo.mjs';
import {normalizeHoldPrices,readHoldPriceHistory,hasRequestedHistory} from '../src/hold/prices.mjs';
import {today} from '../src/hold/catalog.mjs';
const start=Date.parse(today()+'T12:00:00Z');
const raw=(i:number,code='FPT')=>({code,date:new Date(start-i*86400000).toISOString().slice(0,10),open:100,high:102,low:98,close:101,adOpen:50,adHigh:51,adLow:49,adClose:50.5,nmVolume:100000});
const page=(n:number,count=400,code='FPT')=>({data:Array.from({length:count},(_,i)=>raw((n-1)*400+i,code)),currentPage:n,totalElements:null,totalPages:null,fetchedAt:Date.now(),sourceUrl:'https://api-finfo.vndirect.com.vn/v4/stock_prices',cached:false,complete:count<400});
test('Hold price action is one symbol, fixed page size and fixed allowlisted endpoints',()=>{
 const a=buildFinfoQuery({action:'pricehistory',symbols:'FPT'}),b=buildFinfoQuery({action:'pricehistory',symbols:'VNINDEX'});assert.equal(a.size,400);assert.ok(a.url.includes('/stock_prices?'));assert.ok(b.url.includes('/vnmarket_prices?'));assert.throws(()=>buildFinfoQuery({action:'pricehistory',symbols:'FPT,HPG'}));assert.throws(()=>buildFinfoQuery({action:'pricehistory',symbols:'https://evil'}));
});
test('adjusted stock prices scale once to VND; index points never scale by 1000',()=>{
 const stock=normalizeHoldPrices('FPT',page(1).data),index=normalizeHoldPrices('VNINDEX',page(1,400,'VNINDEX').data);assert.equal(stock.candles.at(-1)?.close,50500);assert.equal(index.candles.at(-1)?.close,101);assert.equal(stock.candles.at(-1)?.volume,100000);assert.equal(stock.priceBasis,'ADJUSTED_OHLC');assert.equal(index.unit,'INDEX_POINTS');
});
test('missing adjustments, conflicting duplicate dates and wrong symbols never become a chart',()=>{
 const rows:any[]=page(1).data;assert.throws(()=>normalizeHoldPrices('FPT',[{...rows[0],adClose:undefined},...rows.slice(1)]));assert.throws(()=>normalizeHoldPrices('FPT',[...rows,{...rows[0],adHigh:53,adClose:52}]));assert.throws(()=>normalizeHoldPrices('FPT',rows.map(r=>({...r,code:'HPG'}))));const identical=normalizeHoldPrices('FPT',[...rows,rows[0]]);assert.equal(identical.candles.length,400);
});
test('real source exhaustion is distinguished from a transport failure partway through history',async()=>{
 const full=await readHoldPriceHistory('FPT',3000,async (input:any)=>page(Number(input.page),Number(input.page)===1?400:100));assert.equal(full.receivedBars,500);assert.equal(full.requestComplete,true);assert.equal(full.sourceHistoryComplete,true);assert.equal(hasRequestedHistory(full,3000),true);
 const partial=await readHoldPriceHistory('FPT',3000,async (input:any)=>{if(input.page==='2')throw Error('network timeout');return page(1);});assert.equal(partial.receivedBars,400);assert.equal(partial.requestComplete,false);assert.equal(partial.historyPartial,true);assert.equal(hasRequestedHistory(partial,3000),false);assert.equal(hasRequestedHistory(partial,400),true);
});
test('deep history pages are sorted, truncated to request and never replaced by a short scan cache',async()=>{
 let calls=0;const r=await readHoldPriceHistory('FPT',3000,async (input:any)=>{calls++;return page(Number(input.page));});assert.equal(calls,8);assert.equal(r.candles.length,3000);assert.equal(r.requestComplete,true);assert.ok(r.candles[0].time<r.candles.at(-1)!.time);assert.equal(r.provenance.length,8);
});
test('page repetition, cancellation and provider rate limits are propagated without publishing partial backtest data',async()=>{
 await assert.rejects(()=>readHoldPriceHistory('FPT',800,async (input:any)=>({...page(1),currentPage:Number(input.page)})),/lặp\/chồng/);
 const c=new AbortController();await assert.rejects(()=>readHoldPriceHistory('FPT',800,async()=>{c.abort();return page(1);},()=>{},c.signal));
 await assert.rejects(()=>readHoldPriceHistory('FPT',800,async()=>{throw Object.assign(Error('rate limit'),{status:429});}),e=>(e as any).status===429);
});
test('price API rejects future records and incomplete close records before returning page evidence',()=>{
 const q=buildFinfoQuery({action:'pricehistory',symbols:'FPT'}),r=validateFinfoPayload({data:[raw(0),{...raw(1),date:'2099-01-01'},{...raw(2),close:NaN}],currentPage:1,totalElements:3,totalPages:1},q);assert.equal(r.data.length,1);assert.equal(r.rejected,2);
});

test('Hold asks for one full window, validates the bound and can reuse adjusted Scanner prices',async t=>{
 const {loadHoldFeeds}=await import('../src/hold/client.mjs');
 assert.equal(buildFinfoQuery({action:'pricehistory',symbols:'FPT',bars:'3000'}).size,3000);
 assert.throws(()=>buildFinfoQuery({action:'pricehistory',symbols:'FPT',bars:'9000'}));
 const f={...normalizeHoldPrices('FPT',page(1).data),source:'VNDirect',fetchedAt:Date.now(),cached:false};
 const request=t.mock.method(globalThis,'fetch',async()=>{throw Error('unexpected request');});
 const got=await loadHoldFeeds(['FPT'],400,{feeds:{FPT:f}});
 assert.equal(Reflect.get(got,'FPT'),f);assert.equal(request.mock.callCount(),0);
});
