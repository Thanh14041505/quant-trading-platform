import assert from 'node:assert/strict';
import test from 'node:test';
import {buildFinfoQuery,loadFinfo,validateFinfoPayload} from '../server/finfo.mjs';
import {historyReady,syncValuationHistory} from '../src/hold/valuation-batch.mjs';
import {historyRows,historyStart,historyStats,valuationWindows} from '../src/hold/history.mjs';
import {hydrateCompanies} from '../src/hold/client.mjs';
import {METRICS} from '../src/hold/catalog.mjs';
import {FULL_WATCHLIST} from '../src/quant/config';

const day='2026-12-11',from=historyStart(day,10);
const fields=['pe','pb'] as const;
const source=(symbol:string,date=day)=>({symbol,ratios:{pe:{date,value:10},pb:{date,value:1}}});
const series=(code:string,metric:'pe'|'pb',dates=[day],values=[1])=>({
  code,ratioCode:METRICS[metric][0],dates,values,
});
const previous=(symbol:string,date=day)=>({...source(symbol,date),history:Object.fromEntries(fields.map(key=>[
  key,{asOf:date,from:historyStart(date,10),completion:'source-end',truncated:false,rows:[
    {code:symbol,ratioCode:METRICS[key][0],value:1,reportDate:date},
    {code:symbol,ratioCode:METRICS[key][0],value:2,reportDate:'2019-06-03'},
  ]}
]))});
const params=(url:string)=>new URL(url,'http://localhost').searchParams;
const ids=(url:string)=>params(url).get('symbols')!.split(',');
const both=(url:string)=>ids(url).flatMap(s=>fields.map(k=>series(s,k)));
const reply=(data:ReturnType<typeof series>[],overrides:object={})=>Response.json({
  schema:1,currentPage:1,totalElements:data.reduce((n,r)=>n+r.dates.length,0),complete:true,data,fetchedAt:Date.now(),...overrides,
});

test('valuation query is bounded, allowlisted, paginated and packed without losing precision or duplicating the raw rows',async()=>{
  const input={action:'valuation',symbols:'GEX,FTS,HCM',from,asOf:day};
  const query=buildFinfoQuery(input),url=new URL(query.url);
  assert.equal(url.searchParams.get('size'),'50000');
  assert.equal(url.searchParams.get('q'),'code:GEX,FTS,HCM~ratioCode:PRICE_TO_EARNINGS,PRICE_TO_BOOK~reportDate:gte:'+from+'~reportDate:lte:'+day);
  for(const bad of [{symbols:FULL_WATCHLIST.slice(0,11).join(',')},{from:'2001-01-01'},{asOf:'3000-12-11'},{from:'2026-12-12'},{page:'9'}])
    assert.throws(()=>buildFinfoQuery({...input,...bad}));
  const row={code:'FTS',reportDate:day,ratioCode:METRICS.pe[0],value:27.58514724091195};
  for(const bad of [{code:'FPT'},{ratioCode:'EPS_TR'},{reportDate:'2010-01-01'},{value:NaN}])
    assert.throws(()=>validateFinfoPayload({currentPage:1,data:[{...row,...bad}]},query));
  const data=[row,{...row,ratioCode:METRICS.pb[0],value:0}];
  const packet=await loadFinfo(input,{fetcher:async()=>Response.json({data,currentPage:1,totalPages:1,totalElements:2})});
  assert.equal('raw' in packet,false);
  assert.deepEqual(packet.data,[series('FTS','pe',[day],[row.value]),series('FTS','pb',[day],[0])]);
});

test('the full list uses batches of ten with at most two in flight and reload uses completed snapshots',async t=>{
  let active=0,peak=0;
  const requested:string[]=[];
  t.mock.method(globalThis,'fetch',async(url:string,options:RequestInit)=>{
    active++;peak=Math.max(peak,active);
    assert.equal(new Headers(options.headers).get('x-market-key'),'local');
    assert.equal(params(url).get('action'),'valuation');assert.equal(params(url).get('from'),from);
    assert.ok(ids(url).length<=10);requested.push(...ids(url));
    await new Promise(resolve=>setTimeout(resolve,1));active--;
    return reply(both(url));
  });
  const stocks=FULL_WATCHLIST.map(s=>source(s)),updates:Record<string,any>={};
  const run=await syncValuationHistory([...stocks,stocks[0]],{apiKey:'local'},(_,patch)=>Object.assign(updates,patch));
  assert.equal(peak,2);assert.equal(run.requests,Math.ceil(FULL_WATCHLIST.length/10));assert.equal(run.loaded,FULL_WATCHLIST.length);
  assert.deepEqual(requested,FULL_WATCHLIST);
  const second=await syncValuationHistory(Object.values(updates));
  assert.equal(second.requests,0);assert.equal(second.reused,FULL_WATCHLIST.length);
  assert.equal((await hydrateCompanies([FULL_WATCHLIST.at(-1)!]))[FULL_WATCHLIST.at(-1)!].history.pe.series.values[0],1);
});

test('resume 77 complete legacy stocks, keeping incomplete ones visible and allowing single-name refresh',async t=>{
  const requested:string[]=[];
  t.mock.method(globalThis,'fetch',async(url:string)=>{
    requested.push(...ids(url));
    return reply(both(url).filter(r=>r.code!==FULL_WATCHLIST[78]||r.ratioCode!==METRICS.pb[0]));
  });
  const stocks=FULL_WATCHLIST.map((s,i)=>i<77?previous(s):source(s));
  const run=await syncValuationHistory(stocks);
  assert.equal(run.reused,77);assert.equal(run.requests,Math.ceil((FULL_WATCHLIST.length-77)/10));assert.equal(run.missing,1);
  assert.equal(run.loaded,FULL_WATCHLIST.length-78);assert.deepEqual(requested,FULL_WATCHLIST.slice(77));
  assert.match(run.issues[0],/PB/);
  assert.equal((await syncValuationHistory([stocks[0]],{force:true})).requests,1);
});

test('same-window statistics equal the legacy series, including missing days, zero values and conflicts',()=>{
  const dates=Array.from({length:1095},(_,i)=>new Date(Date.parse(day)-i*864e5).toISOString().slice(0,10));
  const values=dates.map((_,i)=>i%32);
  dates.push(dates[5]);values.push(6);
  const history={series:{dates,values}},rows=historyRows(history,'HPG','pe');
  const actual=valuationWindows(history,'HPG','pe',15,day);
  assert.deepEqual(actual[3],historyStats(rows,'HPG','pe',15,3,day));
  assert.equal(actual[3].conflicts,1);
  assert.notEqual(valuationWindows(history,'HPG','pe',20,day)[3].percentile,actual[3].percentile);
  assert.equal(valuationWindows(history,'HPG','pe',20,'2026-12-10')[3].asOf,'2026-12-10');
});

test('a newer day reads only the overlap, verifies it and refreshes only the revised issuer in full',async t=>{
  const stocks=['GEX','FTS'].map(s=>({...previous(s,'2026-12-10'),...source(s)}));
  const updates:Record<string,any>={},requests:string[]=[];
  t.mock.method(globalThis,'fetch',async(url:string)=>{
    const start=params(url).get('from')!;
    requests.push(start+'/'+ids(url).join(','));
    return reply(ids(url).flatMap(s=>fields.map(k=>series(s,k,[day,'2026-12-10'],[2,s==='FTS'?3:1]))));
  });
  const run=await syncValuationHistory(stocks,{},(_,patch)=>Object.assign(updates,patch));
  assert.equal(run.done,2);assert.equal(run.loaded,2);
  assert.deepEqual(requests,['2026-12-03/GEX,FTS',from+'/FTS']);
  assert.deepEqual(updates.GEX.history.pe.series.values,[2,1,2]);
  assert.deepEqual(updates.FTS.history.pe.series.values,[2,3]);
  assert.ok(historyReady(updates.GEX));assert.ok(historyReady(updates.FTS));
});

test('the cycle view keeps earlier history and never satisfies a wider window with a shorter one',async t=>{
  t.mock.method(globalThis,'fetch',async(url:string)=>{
    assert.equal(params(url).get('from'),'2020-01-01');
    return reply(both(url));
  });
  const out:Record<string,any>={};
  await syncValuationHistory([previous('HCM'),source('GEX')],{historyFrom:'2020-01-01',force:true},(_,patch)=>Object.assign(out,patch));
  assert.ok(historyReady(out.HCM));assert.equal(historyReady(out.GEX),false);
  assert.ok(historyReady(out.GEX,'2020-01-01'));
  assert.equal(out.HCM.history.pe.series.dates.at(-1),'2019-06-03');
});

test('only follow a reported next page, never replace good evidence with incomplete pages or failures',async t=>{
  let failure='duplicate';
  t.mock.method(globalThis,'fetch',async(url:string)=>{
    if(failure==='network')throw new TypeError('offline');
    const page=Number(params(url).get('page'));
    const dates=page===2&&failure!=='duplicate'?['2026-12-10']:[day];
    return reply(fields.map(k=>series('FTS',k,dates)),{totalElements:failure==='missing'?5:4,currentPage:page,complete:page===2});
  });
  const stock=previous('FTS');
  for(failure of ['duplicate','missing','network','none']){
    const out:Record<string,any>={};
    const r=await syncValuationHistory([stock],{force:true},(_,patch)=>Object.assign(out,patch));
    assert.equal(r.requests,failure==='network'?1:2);
    if(failure!=='none'){assert.equal(r.failed,1);assert.deepEqual(out,{});}
    else assert.deepEqual(out.FTS.history.pe.series.dates,[day,'2026-12-10']);
  }
});

test('cancel stops the queue, leaves completed issuers available, and the next run resumes',async t=>{
  const ctrl=new AbortController(),stocks=FULL_WATCHLIST.slice(0,34).map(s=>source(s));
  const updated:Record<string,any>={};
  const request=t.mock.method(globalThis,'fetch',async(url:string,options:RequestInit)=>{
    if(!ctrl.signal.aborted&&ids(url)[0]===stocks[10].symbol)
      await new Promise((_,reject)=>options.signal!.addEventListener('abort',()=>reject(options.signal!.reason)));
    return reply(both(url));
  });
  await assert.rejects(syncValuationHistory(stocks,{signal:ctrl.signal},(state,patch)=>{
    Object.assign(updated,patch);
    if(state.loaded===10)ctrl.abort();
  }),{name:'AbortError'});
  assert.equal(request.mock.callCount(),2);
  assert.equal(Object.keys(updated).length,10);
  const next=await syncValuationHistory(stocks.map(s=>updated[s.symbol]??s));
  assert.equal(next.reused,10);assert.equal(next.requests,3);
});

test('401, 403, 429 and an unsupported server stop work without a serial fallback',async t=>{
  let status=429;
  const call=t.mock.method(globalThis,'fetch',async()=>Response.json({error:status===400?'action không hợp lệ.':'stop'},{status}));
  for(status of [401,403,429,400]){
    const count=call.mock.callCount();
    await assert.rejects(syncValuationHistory(FULL_WATCHLIST.map(s=>source(s))),status===400?/Node cũ/:/stop/);
    assert.ok(call.mock.callCount()-count<=2);
  }
});
