import assert from 'node:assert/strict';
import test from 'node:test';
import {createInstitutionalLoader} from '../server/institutional.mjs';
import {createInstitutionalRateGate} from '../server/institutional-rate.mjs';

const now=Date.parse('2026-12-04T20:00:00+07:00');
const day=(number:number)=>`2026-12-${String(number).padStart(2,'0')}`;
const cafeRow=(date:string,value:number,vol=value>0?10:0)=>({Symbol:'ELC',Date:date.split('-').reverse().join('/'),
  GtMua:value,GtBan:0,KLcpMua:vol,KlcpBan:0});
const cafe=(rows:unknown[])=>Response.json({Success:true,Data:{TotalCount:rows.length,Data:{ListDataTudoanh:rows}}});
const crtRow=(date:string,value:number,vol=value>0?10:0)=>({date,buyValue:value,sellValue:0,netValue:value,buyVol:vol,sellVol:0,netVol:vol});
const crt=(days:unknown[],code='ELC')=>Response.json({code,days});
const foreign=()=>Response.json({currentPage:1,totalElements:1,data:[{code:'ELC',tradingDate:day(4),buyVal:50,sellVal:0,buyVol:10,sellVol:0,netVal:50}]});
const gate=()=>createInstitutionalRateGate({minIntervalMs:0});

test('adds only coherent CRT gaps, prefers the base on agreement, and withholds two-source conflict',async()=>{
  const load=createInstitutionalLoader({clock:()=>now,crtGate:gate(),fetcher:async url=>{
    if(url.hostname==='crtrading.io.vn')return crt([
      crtRow(day(4),10),crtRow(day(3),55),crtRow(day(2),8),crtRow(day(1),0),crtRow('2026-11-30',9,0),
      crtRow('2026-12-05',100),
    ]);
    if(url.hostname==='cafef.vn')return cafe([cafeRow(day(4),10),cafeRow(day(3),55,0),cafeRow(day(2),7),cafeRow('2026-11-28',12)]);
    return foreign();
  }});
  const result=await load('ELC');
  assert.deepEqual(result.rows.map(row=>[row.date,row.f,row.p,row.pSource?.source]),[
    ['2026-11-28',null,12,'CafeF'],[day(3),null,55,'CRQuant'],[day(4),50,10,'CafeF'],
  ]);
  assert.deepEqual(result.invalidDays.p,['2026-11-30',day(2)]);
  assert.deepEqual(result.coverage.p.disputedDays,[day(2)]);
  assert.deepEqual(result.coverage.p.agreedDays,[day(4)]);
  assert.equal(result.coverage.p.crtAdded,1);
  assert.equal(result.coverage.p.source,'CafeF + CRQuant');
  assert.equal(result.coverage.p.crtCheckedAt,now);
  assert.match(result.errors.p!,/hai nguồn lệch/);
});

test('reuses CRT history for exact as-of views, retains CafeF dates absent at CRT',async()=>{
  const paths:string[]=[];
  const load=createInstitutionalLoader({clock:()=>now,crtGate:gate(),fetcher:async url=>{
    if(url.hostname==='crtrading.io.vn'){
      paths.push(url.href);
      return crt([crtRow(day(4),10),crtRow(day(2),8)]);
    }
    if(url.hostname==='cafef.vn')return cafe([cafeRow(day(3),17)]);
    return foreign();
  }});
  const latest=await load('ELC',{sessions:3});
  const past=await load('ELC',{through:day(3),sessions:2});
  assert.deepEqual(latest.rows.map(row=>row.p),[8,17,10]);
  assert.deepEqual(past.rows.filter(row=>row.p!==null).map(row=>row.p),[8,17]);
  assert.deepEqual(paths,['https://crtrading.io.vn/api/institutional-flow?code=ELC&sessions=60']);
});

test('invalid CRT schema preserves CafeF and exposes only checked rows',async()=>{
  const load=createInstitutionalLoader({clock:()=>now,crtGate:gate(),fetcher:async url=>{
    if(url.hostname==='crtrading.io.vn')return crt([crtRow(day(4),99)],'TCB');
    if(url.hostname==='cafef.vn')return cafe([cafeRow(day(4),10)]);
    return foreign();
  }});
  const result=await load('ELC');
  assert.equal(result.rows[0].p,10);
  assert.equal(result.rows[0].pSource?.source,'CafeF');
  assert.equal(result.coverage.p.crtCheckedAt,null);
  assert.match(result.errors.p!,/sai mã/);
});

test('429 returns partial data with a retry time and does not cache a deferred CRT result',async()=>{
  let requests=0;
  const load=createInstitutionalLoader({clock:()=>now,crtGate:gate(),fetcher:async url=>{
    if(url.hostname==='crtrading.io.vn')return requests++===0
      ? new Response(null,{status:429,headers:{'Retry-After':'0'}}):crt([crtRow(day(3),55)]);
    if(url.hostname==='cafef.vn')return cafe([cafeRow(day(4),10)]);
    return foreign();
  }});
  const delayed=await load('ELC');
  assert.equal(delayed.rows[0].p,10);
  assert.ok(delayed.retryAt!>0);
  const ready=await load('ELC');
  assert.equal(ready.retryAt,undefined);
  assert.equal(ready.rows[0].pSource?.source,'CRQuant');
  assert.equal(requests,2);
});
