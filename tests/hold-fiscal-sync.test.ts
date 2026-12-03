import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {hydrateCompanies,loadFiscalDetails,syncFundamentals,valuationHistory} from '../src/hold/client.mjs';
import {metricAvailability,returnCoverage} from '../src/hold/availability.mjs';
import {historyStart,historyStats,readValuationHistory} from '../src/hold/history.mjs';

const fixture=JSON.parse(fs.readFileSync('tests/fixtures/finfo-2026-10-25.json','utf8'));
const reply=(data:any[],complete=true)=>Response.json({schema:1,data,complete,source:'fixture',fetchedAt:0,expiresAt:0});
test('fiscal catalog matches the requested date, retains zero and flags conflicts',async()=>{
 const original=globalThis.fetch;
 const sample=fixture.responses.find((r:any)=>r.input.symbols==='FPT'&&r.input.date);
 const prototype=sample.data.find((r:any)=>r.ratioCode==='NET_MARGIN_TR');
 const data=[...sample.data.filter((r:any)=>r.ratioCode!=='CFO_YD'),{...prototype,value:0},{...prototype,ratioCode:'CFO_YD',value:0}];
 globalThis.fetch=async url=>{const q=new URL(String(url),'http://localhost').searchParams;assert.equal(q.get('date'),sample.input.date);return reply(data);};
 try{
  const b=await loadFiscalDetails({symbol:'FPT',fiscalDate:sample.input.date},{});
  const d=b.fiscalDetails;
  assert.equal(d.values.revenue,63698471786157);assert.equal(d.values.cfo,0);assert.ok(d.conflicts.includes('margin'));assert.equal(d.values.margin,undefined);
  assert.equal((await hydrateCompanies(['FPT'])).FPT.fiscalDetails.date,sample.input.date);
 }finally{globalThis.fetch=original;}
});
test('batch keeps valid first page and prior evidence for a symbol missing after transport failure',async()=>{
 const original=globalThis.fetch;
 const old={value:7,date:'2026-08-21',ratioCode:'PRICE_TO_EARNINGS'};
 globalThis.fetch=async url=>{
  const q=new URL(String(url),'http://localhost').searchParams;
  if(q.get('metric')!=='pe')return reply([]);
  if(q.get('page')==='2')throw Error('temporary disconnect');
  return reply([{code:'AAA',ratioCode:old.ratioCode,reportDate:'2026-10-23',value:9}],false);
 };
 try{
  const out=await syncFundamentals(['AAA','BBB'],{BBB:{symbol:'BBB',ratios:{pe:old,pb:old},provenance:{daily:{pe:[{source:'prior'}]}}}},{});
  assert.equal(out.AAA.ratios.pe.value,9);assert.deepEqual(out.BBB.ratios.pe,old);
  assert.deepEqual(out.BBB.provenance.daily.pe,[{source:'prior'}]);assert.equal(out.BBB.ratios.pb,null);
  assert.ok(out.BBB.warnings.some((v:string)=>v.includes('Giữ bản đã lưu')));
 }finally{globalThis.fetch=original;}
});

test('ROE/ROA fall back to observed 4Q ratios independently and preserve zero',async()=>{
 const original=globalThis.fetch;
 const codes:Record<string,string>={eps:'EPS_TR',roe:'ROAE_TR_AVG5Q',roe4:'ROAE_TR_AVG4Q',roa4:'ROAA_TR_AVG4Q'};
 globalThis.fetch=async url=>{
  const metric=new URL(String(url),'http://localhost').searchParams.get('metric')||'';
  if(!codes[metric])return reply([]);
  const symbols=metric==='roe'?['FPT']:['FPT','HPG'];
  return reply(symbols.map(code=>({code,ratioCode:codes[metric],value:metric==='roa4'?0:.2,reportDate:'2026-06-30'})));
 };
 try{
  const out=await syncFundamentals(['FPT','HPG'],{},{});
  assert.equal(out.FPT.ratios.roe.ratioCode,codes.roe);
  assert.equal(out.HPG.ratios.roe.ratioCode,codes.roe4);
  assert.equal(out.HPG.ratios.roa.value,0);
 }finally{globalThis.fetch=original;}
});

test('historical PE and PB survive a later quarterly endpoint failure',async()=>{
 const {valuationHistory}=await import('../src/hold/client.mjs');
 const {historyStats}=await import('../src/hold/engine.mjs');
 const original=globalThis.fetch;
 globalThis.fetch=async url=>{
  const q=new URL(String(url),'http://localhost').searchParams;
  if(q.get('metric')==='roe')throw Error('quarter endpoint unavailable');
  const record=fixture.responses.find((x:any)=>x.input.symbols==='FPT'&&x.input.metric===q.get('metric')&&x.input.page===q.get('page'));
  if(!record)throw Error('quarter endpoint unavailable');
  return reply(record.data,false);
 };
 try{
  const b=await valuationHistory({symbol:'FPT',ratios:{pe:{date:'2026-10-23'},pb:{date:'2026-10-23'}}},{});
  for(const metric of ['pe','pb'])for(const years of [3,5]){
   const stats=historyStats(b.history[metric].rows,'FPT',metric,10,years,'2026-10-23');
   assert.ok(stats.ready && stats.median!=null && stats.median>0);
  }
  assert.ok(b.history.roe.error);
 }finally{globalThis.fetch=original;}
});

test('missing and stale return ratios cross-check a single source catalog by exact period',async()=>{
 const original=globalThis.fetch,requested:string[]=[];
 const period='2026-06-30',previous='2026-03-31';
 const row=(code:string,ratioCode:string,value:number,reportDate=period)=>({code,ratioCode,reportDate,value});
 globalThis.fetch=async url=>{
  const q=new URL(String(url),'http://localhost').searchParams;
  if(q.get('action')!=='ratios')return reply([]);
  requested.push(`${q.get('metric')||q.get('date')}:${q.get('symbols')}`);
  if(q.get('metric')==='eps')return reply([row('AAA','EPS_TR',500),row('BBB','EPS_TR',500)]);
  if(q.get('metric')==='roe')return reply([row('AAA','ROAE_TR_AVG5Q',.18,previous),row('BBB','ROAE_TR_AVG5Q',.13)]);
  if(q.get('metric')==='roa')return reply([row('AAA','ROAA_TR_AVG5Q',.05),row('AAA','ROAA_TR_AVG5Q',.07),row('BBB','ROAA_TR_AVG5Q',.03)]);
  if(q.get('date')===period)return reply([row('AAA','ROAE_TR_AVG5Q',-.1),row('AAA','ROAA_TR_AVG5Q',.05),row('AAA','ROAA_TR_AVG5Q',.07),row('AAA','ROAA_TR_AVG4Q',0)]);
  return reply([]);
 };
 try{
  const out=await syncFundamentals(['AAA','BBB'],{},{});
  assert.deepEqual(requested.filter(x=>/^(roe4|roa4|2026)/.test(x)),['roe4:AAA','roa4:AAA','2026-06-30:AAA']);
  assert.equal(out.AAA.ratios.roe.value,-.1);
  assert.equal(out.AAA.ratios.roa.value,0);
  const covered=returnCoverage(['AAA','BBB','CCC'],out,'2026-07-01');
  assert.equal(covered.fields[0].counts.preferred,2);
  assert.equal(covered.fields[1].counts.fallback,1);
  assert.equal(covered.fields[1].counts.unknown,1);
  assert.equal(metricAvailability(out.AAA,'roa','2026-07-01').detail.length>0,true);
  assert.equal(metricAvailability(out.AAA,'roa','2027-01-17').status,'stale');
 }finally{globalThis.fetch=original;}
});

test('multiple paging detects repeated pages and retains the better prior window on an interrupted refresh',async()=>{
 const original=globalThis.fetch;
 const input=fixture.responses.find((r:any)=>r.input.metric==='pe'&&r.input.symbols==='FPT'&&r.input.page==='1');
 const previous=fixture.responses.filter((r:any)=>r.input.metric==='pe'&&r.input.symbols==='FPT').flatMap((r:any)=>r.data);
 globalThis.fetch=async url=>{
  const page=Number(new URL(String(url),'http://localhost').searchParams.get('page'));
  return Response.json({schema:1,data:input.data,currentPage:page,complete:false,fetchedAt:100});
 };
 try{
  const prior={asOf:'2026-10-23',rows:previous,fetchedAt:50,completion:'window-covered'};
  const updated=await valuationHistory({symbol:'FPT',ratios:{pe:{date:'2026-10-23'}},history:{pe:prior}},{},undefined,['pe']);
  assert.equal(updated.history.pe.rows,previous);
  assert.match(updated.history.pe.error,/lặp/);
  assert.equal(updated.history.pe.fetchedAt,50);
  assert.equal(updated.history.pe.attempt.pages,1);
  assert.equal(historyStats(updated.history.pe.rows,'FPT','pe',10,5,'2026-10-23').ready,true);
 }finally{globalThis.fetch=original;}
});

test('multiple windows expose positive-day coverage and clamp leap-day cutoffs',async()=>{
 assert.equal(historyStart('2024-02-29',5),'2019-02-28');
 const rows=fixture.responses.filter((r:any)=>r.input.metric==='pb'&&r.input.symbols==='FPT').flatMap((r:any)=>r.data);
 const stat=historyStats(rows,'FPT','pb',10,5,'2026-10-23');
 assert.equal(stat.ready,true);
 assert.ok(stat.last&&stat.last<'2026-10-23');
 const older=historyStats(rows.filter((r:any)=>r.reportDate<'2026-07-01'),'FPT','pb',10,5,'2026-10-23');
 assert.equal(older.ready,false);
 assert.ok(older.reasons.some((reason:string)=>reason.includes('45 ngày cuối')));
 const blocked=await readValuationHistory('ABC','pb','2026-10-23',async()=>{throw Error('temporary disconnect');});
 assert.equal(blocked.completion,'interrupted');
 assert.equal(blocked.fetchedAt,null);
});

test('sync treats a non-JSON rate limit as a terminal transport response',async()=>{
 const original=globalThis.fetch;
 let calls=0;
 globalThis.fetch=async()=>{calls++;return new Response('<html>Rate limited</html>',{status:429,headers:{'retry-after':'90'}});};
 try{
  await assert.rejects(()=>syncFundamentals(['FPT'],{},{}),(error:Error&{status?:number;retryAfter?:string})=>error.status===429&&error.retryAfter==='90');
  assert.equal(calls,1);
 }finally{globalThis.fetch=original;}
});
