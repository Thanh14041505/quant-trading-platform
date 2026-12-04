import assert from 'node:assert/strict';
import test from 'node:test';
import {createInstitutionalLoader as createLoader, institutionalHandler, latestClosedInstitutionalDay, readRows} from '../server/institutional.mjs';

const msPerDay = 86_400_000;
const createInstitutionalLoader = (deps: Parameters<typeof createLoader>[0])=>createLoader({...deps,proprietaryProvider:'CafeF'});
const time = Date.parse('2026-12-04T09:30:00Z');
const date = (i: number) => new Date(Date.parse('2026-12-04') - i * msPerDay).toISOString().slice(0,10);
const shortDate = (day: string) => day.split('-').reverse().join('/');
function foreign(day: string, value = 20) {
  return {code:'FPT',tradingDate:day,buyVal:value,sellVal:0,buyVol:value>0?10:0,sellVol:0,netVal:value};
}
function foreignCheck(day: string, value = 20) {
  return {Symbol:'FPT',Ngay:shortDate(day),GtMua:value,GtBan:0,KLMua:value>0?10:0,KLBan:0,GTDGRong:value};
}
function proprietor(day: string, value = 20) {
  return {Symbol:'FPT',Date:shortDate(day),GtMua:0,GtBan:value,KLcpMua:0,KlcpBan:value>0?10:0};
}
function payload(side: 'f'|'p'|'check', rows: unknown[], total: number|null = rows.length, page = 1) {
  if(side==='f')return {currentPage:page,size:rows.length,totalElements:total,data:rows};
  return {Success:true,Data:{TotalCount:total,DateIndex:'04/12/2026',
    Data:side==='check'?rows:{ListDataTudoanh:rows}}};
}
const getSide = (url: URL) => url.pathname.endsWith('/foreigns')?'f':url.pathname.includes('GDKhoiNgoai')?'check':'p';
const pageNumber = (url: URL) => Number(url.searchParams.get('page')??url.searchParams.get('PageIndex'));
const pageSize = (url: URL) => Number(url.searchParams.get('size')??url.searchParams.get('PageSize'));

test('records explicit zero, skips missing or inconsistent money, and enforces ticker, date and VND',()=>{
  const packet = payload('f',[
    foreign(date(0),0),
    {...foreign(date(1)),buyVal:null},
    {...foreign(date(2),0),buyVol:10},
    {...foreign(date(3)),netVal:0},
    {...foreign(date(4)),code:'VCB'},
    {...foreign(date(5)),tradingDate:'2026-11-31'},
    foreign(date(6),123),
    {...foreign(date(7),528_020_000),buyVal:528_020_000.00000006,netVal:528_020_000.00000006},
    {...foreign(date(8),100),buyVal:100.1},
  ]);
  const result = readRows(packet,'FPT','f');
  assert.deepEqual([...result],[[date(0),0],[date(6),123],[date(7),528_020_000]]);
  assert.deepEqual([...readRows(payload('p',[proprietor(date(1),0)]),'FPT','p')],[[date(1),0]]);
  assert.throws(()=>readRows(payload('p',[proprietor(date(1)),proprietor(date(1),30)]),'FPT','p'),/mâu thuẫn|trùng/i);
  assert.equal(readRows(payload('p',[]),'FPT','p').size,0);
});

test('queries bounded VNDirect dates, follows the first native total and keeps proprietary gaps and provenance',async()=>{
  const fetched = Date.parse('2026-12-05T02:00:00Z');
  const calls: URL[] = [];
  const f = Array.from({length:90},(_,i)=>foreign(date(i),100+i));
  const p = [proprietor(date(1)),proprietor(date(3))];
  const load = createInstitutionalLoader({clock:()=>fetched,fetcher:async (url: URL)=>{
    calls.push(url);
    const side=getSide(url), page=pageNumber(url);
    if(side==='f')return Response.json(payload(side,f.slice((page-1)*30,page*30),page===1?f.length:null,page));
    return Response.json(payload(side,p));
  }});
  const result = await load('FPT',{through:date(0),sessions:60});
  assert.equal(result.through,date(0));
  assert.equal(result.windowFrom,'2025-12-04');
  assert.equal(result.rows.length,60);
  assert.deepEqual(result.coverage.f,{source:'VNDirect',status:'complete',requested:60,rows:60,from:date(59),to:date(0),
    fetchedAt:fetched,pages:2,reportedTotal:90,exhausted:false});
  assert.equal(result.coverage.p.status,'partial');
  assert.equal(result.coverage.p.to,date(1));
  assert.equal(result.coverage.p.rows,2);
  assert.equal(result.coverage.p.exhausted,true);
  assert.deepEqual(result.rows.at(-1),{symbol:'FPT',date:date(0),f:100,p:null,v:null,
    fSource:{source:'VNDirect',fetchedAt:fetched,publishedAt:null}});
  assert.deepEqual(calls.map(u=>[getSide(u),pageNumber(u),pageSize(u)]).sort(),[
    ['f',1,60],['f',2,60],['p',1,60],
  ]);
  assert.ok(calls.filter(u=>getSide(u)==='f').every(u=>
    u.searchParams.get('q')==='code:FPT~tradingDate:gte:2025-12-04~tradingDate:lte:2026-12-04'));
  const cafe = calls.find(u=>getSide(u)==='p');
  assert.equal(cafe?.searchParams.get('StartDate'),'12/04/2025');
  assert.equal(cafe?.searchParams.get('EndDate'),'12/04/2026');
});

test('caps provider rows at the last closed Vietnam session and exposes an independent side failure',async()=>{
  const open = Date.parse('2026-12-04T08:59:59Z');
  assert.equal(latestClosedInstitutionalDay(open),date(1));
  assert.equal(latestClosedInstitutionalDay(open+1_000),date(0));
  const load = createInstitutionalLoader({clock:()=>open,fetcher:async (url: URL)=>{
    if(getSide(url)==='f')assert.ok(url.searchParams.get('q')?.endsWith('tradingDate:lte:2026-12-03'));
    else assert.equal(url.searchParams.get('EndDate'),'12/03/2026');
    return getSide(url)==='f'?Response.json(payload('f',[foreign(date(0)),foreign(date(1))]))
      :new Response(null,{status:503});
  }});
  const result = await load('FPT',{through:date(0),sessions:2});
  assert.equal(result.through,date(1));
  assert.deepEqual(result.rows.map(r=>[r.date,r.f,r.p]),[[date(1),20,null]]);
  assert.equal(result.coverage.f.status,'partial');
  assert.equal(result.coverage.p.status,'unavailable');
  assert.deepEqual(result.invalidDays,{});
  assert.match(result.errors.f??'',/dòng bị loại/i);
  assert.match(result.errors.p??'',/503/);
});

test('conflicting cross-page observations are withheld while repeated pages terminate and pending loads coalesce',async()=>{
  let calls = 0;
  const f = Array.from({length:30},(_,i)=>foreign(date(i)));
  const load = createInstitutionalLoader({clock:()=>time,fetcher:async (url: URL)=>{
    calls++;
    const side=getSide(url), page=pageNumber(url);
    if(side==='p')return Response.json(payload('p',[]));
    const rows=page===1?f:[foreign(date(0),99),...f.slice(1)];
    return Response.json(payload('f',rows,90,page));
  }});
  const request={through:date(0),sessions:60};
  const [a,b] = await Promise.all([load('FPT',request),load('FPT',request)]);
  assert.deepEqual(a,b);
  assert.equal(calls,3);
  assert.equal(a.coverage.f.status,'partial');
  assert.equal(a.coverage.f.exhausted,false);
  assert.equal(a.coverage.f.rows,29);
  assert.equal(a.rows.some(row=>row.date===date(0)),false);
  assert.deepEqual(a.invalidDays,{f:[date(0)]});
  assert.match(a.errors.f??'',/trùng/i);
  assert.equal(a.coverage.p.status,'unavailable');
  assert.equal(a.coverage.p.exhausted,true);
});

test('marks only verified numeric contradictions for invalidating stored actor readings',async()=>{
  const load = createInstitutionalLoader({clock:()=>time,fetcher:async (url: URL)=>{
    const side=getSide(url);
    if(side==='check')return Response.json(payload(side,[foreignCheck(date(3),0)]));
    if(side==='f')return Response.json(payload('f',[
      {...foreign(date(0)),netVal:0},
      {...foreign(date(1)),buyVal:null},
      {...foreign(date(2)),netVal:0,code:'ACB'},
      foreign(date(3),0),
    ]));
    return Response.json(payload('p',[
      {...proprietor(date(0)),KlcpBan:0},
      proprietor(date(1),0),
      {...proprietor('2026-12-05'),KlcpBan:0},
    ]));
  }});
  const result=await load('FPT',{sessions:4});
  assert.deepEqual(result.invalidDays,{f:[date(0)],p:[date(0)]});
  assert.deepEqual(result.rows.map(r=>[r.date,r.f,r.p]),[[date(3),0,null],[date(1),null,0]]);
});

test('cache preserves an actor observed timestamp while a partial actor retries independently',async()=>{
  let now = time;
  const calls = {f:0,p:0};
  const load = createInstitutionalLoader({clock:()=>now,fetcher:async (url: URL)=>{
    const side=getSide(url);
    assert.notEqual(side,'check');
    if(side==='check')throw Error('unexpected check');
    calls[side]++;
    const rows=side==='f'?[foreign(date(0)),foreign(date(1))]:[proprietor(date(0)),{...proprietor(date(1)),KlcpBan:0}];
    return Response.json(payload(side,rows));
  }});
  const first=await load('FPT',{sessions:2});
  assert.deepEqual(first.invalidDays,{p:[date(1)]});
  now+=2*60_000;
  const cached=await load('FPT',{sessions:2});
  assert.equal(cached.fetchedAt,time);
  assert.equal(cached.checkedAt,now);
  assert.deepEqual(calls,{f:1,p:1});
  now+=2*60_000;
  const revived=await load('FPT',{sessions:2});
  assert.equal(revived.coverage.f.fetchedAt,time);
  assert.equal(revived.coverage.p.fetchedAt,now);
  assert.deepEqual(calls,{f:1,p:2});
});

test('corroborates only all-zero gross foreign reports and never substitutes the checking source',async()=>{
  const cutoff = date(0);
  const load = createInstitutionalLoader({clock:()=>time,fetcher:async (url: URL)=>{
    const side=getSide(url);
    if(side==='p')return Response.json(payload(side,[proprietor(cutoff),proprietor(date(2))]));
    if(side==='f')return Response.json(payload(side,[
      foreign(cutoff,0),
      foreign(date(1),0),
      foreign(date(2),0),
      {...foreign(date(3),100),sellVal:100,sellVol:8,netVal:0},
    ]));
    assert.equal(url.searchParams.get('StartDate'),'12/02/2026');
    assert.equal(url.searchParams.get('EndDate'),'12/04/2026');
    return Response.json(payload(side,[foreignCheck(cutoff,70),foreignCheck(date(1),0)]));
  }});
  const result=await load('FPT',{sessions:4});
  assert.deepEqual(result.invalidDays,{f:[cutoff]});
  assert.deepEqual(result.rows.map(row=>[row.date,row.f,row.p]),[
    [date(3),0,null],[date(1),0,null],[date(2),null,-20],[cutoff,null,-20],
  ].sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
  assert.match(result.errors.f??'',/toàn 0 nhưng CafeF có giao dịch/);
  assert.match(result.errors.f??'',/chưa đối chiếu/);
  assert.equal(result.rows.find(row=>row.date===date(1))?.fSource?.source,'VNDirect');
});

test('retains native side provenance if VNDirect is unavailable and refuses a mismatched reported page index',async()=>{
  const load=createInstitutionalLoader({clock:()=>time,fetcher:async (url: URL)=>{
    const side=getSide(url);
    if(side==='p')return Response.json(payload(side,[proprietor(date(0))]));
    if(side==='f')return Response.json(payload(side,[foreign(date(0))],1,2));
    throw Error('unavailable foreign source must not use fallback');
  }});
  const result=await load('FPT',{sessions:1});
  assert.deepEqual(result.rows.map(row=>[row.f,row.p]),[[null,-20]]);
  assert.equal(result.coverage.f.source,'VNDirect');
  assert.equal(result.coverage.f.status,'unavailable');
  assert.match(result.errors.f??'',/sai trang/);
});

test('an unavailable corroborating source leaves a zero observation unverified without invalidating it',async()=>{
  const load=createInstitutionalLoader({clock:()=>time,fetcher:async (url: URL)=>{
    const side=getSide(url);
    if(side==='p')return Response.json(payload(side,[proprietor(date(0))]));
    if(side==='f')return Response.json(payload(side,[foreign(date(0),0)]));
    return new Response(null,{status:502});
  }});
  const result=await load('FPT',{sessions:1});
  assert.equal(result.rows[0].f,null);
  assert.deepEqual(result.invalidDays,{});
  assert.match(result.errors.f??'',/CafeF đối chiếu HTTP 502/);
});

test('rejects invalid endpoint symbols, dates and session windows before reading the provider',async()=>{
  for (const url of ['?symbol=FPT&through=2026-02-29','?symbol=FPT&sessions=900','?symbol=A%2FB']) {
    const headers: Record<string, string> = {};
    const res = {statusCode:200,setHeader:(key:string,value:string)=>{headers[key]=value;},end:(_:string)=>{}};
    await institutionalHandler({url,method:'GET',headers:{'x-market-key':process.env.MARKET_API_KEY}},res);
    assert.equal(res.statusCode,400);
    assert.equal(headers['Cache-Control'],'no-store');
  }
});
