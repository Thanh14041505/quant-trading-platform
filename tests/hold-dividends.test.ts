import test from 'node:test';
import assert from 'node:assert/strict';
import {buildFinfoQuery,validateFinfoPayload} from '../server/finfo.mjs';
import {dividendMatch,dividendRead,loadDividends,priceDay,usableQuote} from '../src/hold/dividends.mjs';
import {today} from '../src/hold/catalog.mjs';
import {FULL_WATCHLIST} from '../src/quant/config';

const asOf='2026-12-13',symbol='VNM';
const quote={basis:'UNADJUSTED_CLOSE',unit:'VND',price:50000,date:'2026-12-11'};
const cash=(d:string,n=2000)=>({code:symbol,type:'DIVIDEND',effectiveDate:d,disclosureDate:d,
  group:'investorRight',locale:'VN',dividend:n,ratio:n/100,divYear:Number(d.slice(0,4))});
const stock=(d:string,ratio=20)=>({...cash(d),type:'STOCKDIV',ratio});
const filter={kind:'all',query:'',regular:false,minCash:0,minYield:0,value:false};

test('only investor rights for the requested symbols, date range, language and types can pass the server',()=>{
  const input={action:'dividends',symbols:FULL_WATCHLIST.slice(0,50).join(','),asOf:today()};
  const q=buildFinfoQuery(input),url=new URL(q.url);
  assert.equal(url.pathname,'/v4/events');
  assert.match(url.searchParams.get('q')!,/~locale:VN~group:investorRight~type:DIVIDEND,STOCKDIV,KINDDIV~/);
  assert.throws(()=>buildFinfoQuery({...input,symbols:FULL_WATCHLIST.slice(0,51).join(',')}));
  assert.throws(()=>buildFinfoQuery({...input,asOf:'2099-01-01'}));
  const row={...cash(today()),code:FULL_WATCHLIST[0]};
  for(const bad of [{code:'INVALID'},{locale:'EN_GB'},{group:'schedEvent'},{type:'meetingRight'},{effectiveDate:'2010-01-01'}]){
    assert.throws(()=>validateFinfoPayload({currentPage:1,data:[{...row,...bad}]},q));
  }
});

test('upcoming and pending dates are separate, future reports and expected dividends never enter the yield',()=>{
  const rows=[{...cash('2026-12-17',1500),disclosureDate:'2026-11-27',actualDate:'2027-03-25'},
    {...cash('2026-11-11',2500),actualDate:'2026-12-21'},cash('2026-06-26',1850),
    cash('2026-12-14'),cash('2025-12-11'),{...cash('2026-07-01'),type:'schedDiv'}];
  const r=dividendRead(rows,symbol,quote,asOf);
  assert.equal(r.next?.date,'2026-12-17');
  assert.equal(r.upcoming,4);
  assert.equal(r.pending.length,1);
  assert.equal(r.next?.paidOn,'2027-03-25');
  assert.equal(r.cash12,4350);
  assert.equal(r.yieldPct,8.7);
  assert.equal(dividendMatch({read:r,symbol},{...filter,kind:'soon',minCash:4000,minYield:8}),true);
  assert.equal(dividendMatch({read:r,symbol},{...filter,kind:'pay',minYield:9}),false);
});

test('separate installments survive, duplicate notices do not inflate yield, conflicting amounts withhold it',()=>{
  const a=cash('2026-09-14',3000),b={...cash('2026-09-14',5000),divYear:2025};
  const r=dividendRead([a,b,{...b,actualDate:'2026-09-28'}],symbol,quote,asOf);
  assert.equal(r.cash12,8000);
  assert.equal(r.events.length,2);
  assert.equal(r.warnings.length,1);
  const ambiguous=dividendRead([a,b,{...b,dividend:6000}],symbol,quote,asOf);
  assert.equal(ambiguous.yieldPct,null);
  assert.equal(ambiguous.cash12,null);
});

test('convert earlier cash to current shares without counting share or bonus issues as money',()=>{
  const rows=[cash('2026-03-04',1500),stock('2026-03-04',40),
    {...stock('2026-03-04',10),type:'KINDDIV'},cash('2026-10-10',2000),
    {...stock('2026-12-19'),disclosureDate:'2026-12-05'}];
  const d=dividendRead(rows,symbol,quote,asOf);
  assert.equal(d.cash12,3000);
  assert.equal(d.yieldPct,6);
  assert.equal(d.stock,true);
  assert.equal(dividendRead([rows[2]],symbol,quote,asOf).stock,false);
  assert.equal(dividendRead([rows[2]],symbol,quote,asOf).yieldPct,null);
  assert.equal(dividendRead([...rows,stock('2026-06-02',0)],symbol,quote,asOf).yieldPct,null);
});

test('regular cash rights require three completed calendar years, verified price and sector checks are independent',()=>{
  const rows=['2023','2024','2025','2026'].map(y=>cash(y+'-05-11'));
  const r=dividendRead(rows,symbol,quote,asOf);
  assert.equal(r.regular,true);
  assert.equal(dividendRead(rows.slice(1),symbol,quote,asOf).regular,false);
  assert.equal(dividendMatch({read:r,symbol,value:false},{...filter,regular:true,value:true}),false);
  for(const bad of [{date:'2026-12-14'},{date:'2026-11-30'},{basis:'ADJUSTED_OHLC'},{unit:'USD'},{price:0}]){
    assert.equal(usableQuote({...quote,...bad},asOf),false);
    assert.equal(dividendRead(rows,symbol,{...quote,...bad},asOf).yieldPct,null);
  }
  assert.equal(priceDay(Date.parse(asOf+'T15:59:00+07:00')),'2026-12-12');
  assert.equal(priceDay(Date.parse(asOf+'T16:00:00+07:00')),asOf);
});

test('the full list shares batched event requests, cached repeat, enrichment only where needed',async t=>{
  const calls:string[]=[];
  t.mock.method(globalThis,'fetch',async(url:string,init:RequestInit)=>{
    const q=new URL(url,'http://local').searchParams,symbols=q.get('symbols')!.split(',');
    assert.equal(new Headers(init.headers).get('x-market-key'),'key');
    assert.ok(symbols.length<=50);
    const action=q.get('action')!;
    calls.push(action);
    const data=symbols.includes('FPT')?[action==='dividends'?{...cash(priceDay()),code:'FPT'}:{code:'FPT',date:priceDay(),close:50}]:[];
    return Response.json({schema:1,data,complete:true,currentPage:1,totalElements:data.length,
      expiresAt:Date.now()+1e6,fetchedAt:Date.now()});
  });
  const out:Record<string,any>={};
  for(let i=0;i<2;i++)await loadDividends(FULL_WATCHLIST,{}, {signal:new AbortController().signal,apiKey:'key'},
    (batch:object)=>Object.assign(out,batch));
  assert.equal(calls.filter(c=>c==='dividends').length,Math.ceil(FULL_WATCHLIST.length/50));
  assert.equal(calls.filter(c=>c==='quote').length,1);
  assert.equal(out.FPT.quote.price,50000);
  assert.equal(Object.keys(out).length,FULL_WATCHLIST.length);
});

test('incomplete events and cancelled scans cannot publish a false empty calendar',async t=>{
  const controller=new AbortController();
  const call=t.mock.method(globalThis,'fetch',async()=>Response.json({schema:1,data:[],complete:true,currentPage:1,totalElements:3}));
  const run=()=>loadDividends(['AAA'],{}, {signal:controller.signal},()=>assert.fail('unverified batch'));
  await assert.rejects(run(),/Thiếu sự kiện/);
  controller.abort();
  await assert.rejects(run(),/abort/i);
  assert.equal(call.mock.callCount(),1);
});
