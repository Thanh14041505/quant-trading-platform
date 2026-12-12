import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {assertSnapshotBasis,fetchFeeds} from '../src/data';
import {createMarketReader} from '../src/market-feed';
import type {Feed} from '../src/model';
import {loadOne} from '../server/market.mjs';
import {readPriceCache,writePriceCache} from '../server/price-cache.mjs';

const day=86_400_000;
const end=Date.parse('2026-12-11T00:00:00Z');
const now=end+10*3_600_000; // 17:00 in Viet Nam
const digest=(code:string,i:number)=>({
  code,date:new Date(end-day*i).toISOString().slice(0,10),
  open:100,high:102,low:98,close:101,adOpen:50,adHigh:51,adLow:49,adClose:50.5,nmVolume:123456,
});
const feed:Feed={
  source:'VNDirect',cached:false,fetchedAt:now,sessionDate:'2026-12-11',
  candles:Array.from({length:80},(_,i)=>({time:(end-(79-i)*day)/1000,open:11000,high:12000,low:10000,close:11000,volume:123})),
};
const page=(code:string,currentPage=1,count=400)=>({
  schema:1,source:'VNDirect Finfo',action:'pricehistory',fetchedAt:now,currentPage,complete:false,
  data:Array.from({length:count},(_,i)=>digest(code,(currentPage-1)*400+i)),
});
const signal=()=>new AbortController().signal;
test.beforeEach(t=>{if('mock' in t)t.mock.method(Date,'now',()=>now);});

test('normal adjusted, raw, index and VPS data go straight to the scanner',async t=>{
  const series={VNINDEX:feed,AAA:{...feed,priceBasis:'ADJUSTED_OHLC'},BBB:{...feed,priceBasis:'RAW_OHLC'},
    CCC:{...feed,source:'VPS',priceBasis:'UNVERIFIED'}};
  const request=t.mock.method(globalThis,'fetch',async()=>Response.json({series}));
  const result=await fetchFeeds(['AAA','BBB','CCC'],400,'',signal(),()=>{});
  assert.deepEqual(result,{series,errors:{}});
  assert.equal(request.mock.callCount(),1);
});

test('legacy candles are replaced from all pages, never relabelled or restored as trusted data',async t=>{
  const old={VNINDEX:feed,FPT:feed,HPG:{...feed,priceBasis:'UNVERIFIED' as const}};
  assert.throws(()=>assertSnapshotBasis(old),/Snapshot VNDirect cũ/);
  const calls:string[]=[];
  t.mock.method(globalThis,'fetch',async(url:string,options:RequestInit)=>{
    assert.equal(new Headers(options.headers).get('x-market-key'),'test');
    calls.push(url);
    if(url.startsWith('/api/market?'))return Response.json({series:old});
    const q=new URL(url,'http://localhost').searchParams;
    return Response.json(page(q.get('symbols')!,Number(q.get('page'))));
  });
  const notify=t.mock.fn();
  const result=await fetchFeeds(['FPT','HPG'],800,'test',signal(),(done,total,series)=>{
    assert.equal(done,3);assert.equal(total,3);assert.equal(series.FPT.priceBasis,'ADJUSTED_OHLC');
  },{feeds:old,errors:{}},notify);
  assert.deepEqual(result.errors,{});
  assert.equal(calls[0],'/api/market?symbols=FPT,HPG&bars=800');
  assert.equal(calls.length,5);
  assert.equal(notify.mock.callCount(),1);
  assertSnapshotBasis(result.series);
  for(const symbol of ['FPT','HPG']){
    const recovered=result.series[symbol];
    assert.equal(recovered.candles.length,800);
    assert.equal(recovered.candles.at(-1)?.close,50500);
    assert.equal(recovered.activity?.rows.length,60);
    assert.equal(recovered.activity?.rows[0].matchedVolume,123456);
    assert.equal(recovered.unit,'VND');
  }
  assert.throws(()=>assertSnapshotBasis(old),/Snapshot VNDirect cũ/);
});

test('bad or stale replacement prices cannot unlock analysis',async t=>{
  const rows=page('VCB');
  const mixed=structuredClone(rows);
  Reflect.deleteProperty(mixed.data[1],'adClose');
  let response:unknown;
  t.mock.method(globalThis,'fetch',async()=>Response.json(response));
  const read=createMarketReader(400,'',signal());
  await assert.rejects(read('VCB',{...feed,candles:[]}),/API không hợp lệ/);
  for(const [body,reason] of [
    [mixed,/adjusted/],[page('HPG'),/sai mã/],
    [{...rows,data:rows.data.slice(1),complete:true},/cũ hơn/],
    [{...rows,fetchedAt:now-2*3600000},/chưa chốt/],
    [page('VCB',1,80),/Thiếu trang/],[{...rows,source:'unknown'},/Nguồn/],
  ] as const){
    response=body;
    await assert.rejects(read('VCB',feed),reason);
  }
});

test('an interrupted second page is not cached, retry completes only the missing symbol',async t=>{
  let fail=true;
  const calls:string[]=[];
  t.mock.method(globalThis,'fetch',async(url:string)=>{
    calls.push(url);
    if(url.startsWith('/api/market?'))return Response.json({series:{VNINDEX:feed,SSI:feed}});
    const n=Number(new URL(url,'http://localhost').searchParams.get('page'));
    return fail&&n===2?Response.json({error:'offline'},{status:502}):Response.json(page('SSI',n));
  });
  const first=await fetchFeeds(['SSI'],1000,'',signal(),()=>{});
  assert.equal(first.series.SSI,undefined);
  assert.match(first.errors.SSI,/offline/);
  fail=false;
  const retry=await fetchFeeds(['SSI'],1000,'',signal(),()=>{},{feeds:first.series,errors:first.errors});
  assert.equal(calls[3],'/api/market?symbols=SSI&bars=1000');
  assert.equal(retry.series.SSI.candles.length,1000);
  assert.deepEqual(retry.errors,{});
});

test('unsupported history endpoint is tried just once, verified prices in the batch survive',async t=>{
  const request=t.mock.method(globalThis,'fetch',async(url:string)=>url.startsWith('/api/market?')
    ?Response.json({series:{VNINDEX:feed,GAS:feed,VIC:feed,VNM:{...feed,priceBasis:'RAW_OHLC'}}})
    :new Response('unavailable',{status:404}));
  const result=await fetchFeeds(['GAS','VIC','VNM'],3000,'',signal(),()=>{});
  assert.equal(request.mock.callCount(),2);
  assert.deepEqual(Object.keys(result.series),['VNINDEX','VNM']);
  assert.match(result.errors.GAS,/khởi động lại/);
  assert.doesNotMatch(result.errors.VIC,/Snapshot/);
});

test('auth errors, throttling and cancellation stop further recovery requests',async t=>{
  const controller=new AbortController();
  let status=0;
  const request=t.mock.method(globalThis,'fetch',async(url:string)=>{
    if(url.startsWith('/api/market?'))return Response.json({series:{VNINDEX:feed,VCB:feed,TCB:feed,BID:{...feed,priceBasis:'RAW_OHLC'}}});
    if(!status){controller.abort();return Response.json(page('VCB'));}
    return Response.json({error:'blocked'},{status});
  });
  for(status of [401,403,429,0]){
    let delivered:string[]=[];
    await assert.rejects(fetchFeeds(['VCB','TCB','BID','MWG'],2000,'',controller.signal,(_done,_total,quotes)=>{
      delivered=Object.keys(quotes);
    }),status?{fatal:true}:{name:'AbortError'});
    assert.deepEqual(delivered,status?['VNINDEX','BID']:[]);
  }
  assert.equal(request.mock.callCount(),8);
});

test('server replaces an UNVERIFIED VNDirect disk record and caches the verified result',async t=>{
  const directory=await mkdtemp(join(tmpdir(),'tplus-legacy-'));
  const previous=process.env.MARKET_CACHE_DIR;
  process.env.MARKET_CACHE_DIR=directory;
  try{
    await writePriceCache(directory,'ACB',400,{...feed,priceBasis:'UNVERIFIED'});
    const request=t.mock.method(globalThis,'fetch',async()=>Response.json({data:page('ACB').data}));
    const first=await loadOne('ACB',400);
    assert.equal(first.priceBasis,'ADJUSTED_OHLC');
    assert.equal(first.candles.at(-1)?.close,50500);
    assert.equal((await readPriceCache(directory,'ACB',400)).priceBasis,first.priceBasis);
    assert.ok((await loadOne('ACB',400)).cached);
    assert.equal(request.mock.callCount(),1);
  }finally{
    if(previous===undefined)delete process.env.MARKET_CACHE_DIR;
    else process.env.MARKET_CACHE_DIR=previous;
    await rm(directory,{recursive:true,force:true});
  }
});
