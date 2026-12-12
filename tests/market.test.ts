import test from 'node:test';
import assert from 'node:assert/strict';
import {symbolsFrom,normalize,fromVndirect,fromVps,marketHandler} from '../server/market.mjs';
const today=Math.floor(Date.now()/86400000)*86400;
const bars=Array.from({length:80},(_,i)=>({time:today-(79-i)*86400,open:10,high:12,low:9,close:11,volume:12345}));
test('API symbol validation caps batches and rejects arbitrary hosts',()=>{assert.deepEqual(symbolsFrom('fpt,hpg,FPT'),['FPT','HPG']);assert.throws(()=>symbolsFrom('http://evil'));assert.throws(()=>symbolsFrom('A1,A2,A3,A4,A5,A6,A7'));});
test('normalize sorts/dedups, validates OHLCV and converts stock units once',()=>{const c=normalize('FPT',[...bars].reverse().concat([bars[0],{...bars[1],high:1}]));assert.equal(c.length,80);assert.equal(c[0].close,11000);assert.equal(c[0].volume,12345);assert.equal(normalize('VNINDEX',bars)[0].close,11);assert.throws(()=>normalize('FPT',bars.map(c=>({...c,time:c.time-60*86400}))));});
test('VNDirect requests latest descending rows and uses consistent adjusted OHLC',async()=>{let called='';const fetcher=async(url:RequestInfo|URL)=>{called=String(url);return new Response(JSON.stringify({data:bars.map((c:any)=>({date:new Date(c.time*1000).toISOString().slice(0,10),adOpen:20,adHigh:24,adLow:18,adClose:22,open:10,high:12,low:9,close:11,nmVolume:c.volume})).reverse()}));};const c=await fromVndirect('FPT',800,fetcher);assert.equal(new URL(called).searchParams.get('sort'),'date:desc');assert.equal(c.at(-1).close,22000);assert.equal(c.at(-1).open,20000);});
test('VPS validates all arrays instead of synthesizing missing OHLC',async()=>{const d={s:'ok',t:bars.map(c=>c.time),o:bars.map(c=>c.open),h:bars.map(c=>c.high),l:bars.map(c=>c.low),c:bars.map(c=>c.close),v:bars.map(c=>c.volume)};const c=await fromVps('FPT',400,async()=>new Response(JSON.stringify(d)));assert.equal(c.length,80);await assert.rejects(()=>fromVps('FPT',400,async()=>new Response(JSON.stringify({...d,h:undefined}))));});
function response(){return {statusCode:200,headers:{} as Record<string,string>,body:'',setHeader(k:string,v:string){this.headers[k]=v;},end(b:string){this.body=b;}};}
test('API rejects invalid input, method, and unauthorized request before loading',async()=>{let r=response();await marketHandler({method:'POST',url:'/api/market',headers:{}},r);assert.equal(r.statusCode,405);r=response();await marketHandler({method:'GET',url:'/api/market?symbols=FPT&bars=9999',headers:{}},r);assert.equal(r.statusCode,400);const previous=process.env.MARKET_API_KEY;process.env.MARKET_API_KEY='test-key';try{r=response();await marketHandler({method:'GET',url:'/api/market?symbols=FPT',headers:{}},r);assert.equal(r.statusCode,401);}finally{if(previous===undefined)delete process.env.MARKET_API_KEY;else process.env.MARKET_API_KEY=previous;}});

test('VNDirect loads the full window once and returns actual available bars without inventing missing months',async()=>{
 const calls:string[]=[];const long=Array.from({length:2400},(_,i)=>({date:new Date((today-i*86400)*1000).toISOString().slice(0,10),open:10,high:12,low:9,close:11,nmVolume:12345}));
 const c=await fromVndirect('OCB',3000,async(url:RequestInfo|URL)=>{calls.push(String(url));const u=new URL(String(url)),page=Number(u.searchParams.get('page')),size=Number(u.searchParams.get('size'));return new Response(JSON.stringify({data:long.slice((page-1)*size,page*size)}));});
 assert.equal(c.length,2400);assert.equal(calls.length,1);assert.ok(calls[0].includes('size=3000'));assert.equal(c.at(-1).close,11000);
});

test('VNDirect follows a server-enforced smaller page size when the response says there is more',async()=>{
 const rows=Array.from({length:800},(_,i)=>({date:new Date((today-i*86400)*1000).toISOString().slice(0,10),code:'FPT',open:10,high:12,low:9,close:11,nmVolume:12345}));
 const calls:number[]=[];
 const prices=await fromVndirect('FPT',800,async url=>{
  const page=Number(new URL(String(url)).searchParams.get('page'));calls.push(page);
  return Response.json({currentPage:page,totalPages:2,data:rows.slice((page-1)*400,page*400)});
 });
 assert.equal(prices.length,800);assert.deepEqual(calls,[1,2]);
});
