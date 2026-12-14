import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {buildFinfoQuery,validateFinfoPayload,loadFinfo,finfoHandler} from '../server/finfo.mjs';
import {historyStats,valuation,metricValue,industryMembership,buildHold,fundamentalScore,technicalHold,sectorBoard} from '../src/hold/engine.mjs';
import {METRICS,today} from '../src/hold/catalog.mjs';
import {addCalendarMonths,requireTechnicalMode,holdSignals,attachIndexBenchmark} from '../src/hold/hold-utils.mjs';
import {backtestDefaults,simulate} from '../src/backtest';import {defaults,demoFeeds} from '../src/model';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/finfo-2026-10-25.json',import.meta.url),'utf8'));
const response=(input:any)=>fixture.responses.find((r:any)=>Object.entries(input).every(([k,v])=>r.input[k]===v));
function company(symbol='FPT'){
 const ratios:any={};for(const [key,[ratioCode,,unit,cadence]] of Object.entries(METRICS)){
 const source=['pe','pb','bvps','shares','marketcap','dividend'].includes(key)?response({action:'ratios',metric:key,symbols:'FPT,HPG,MBB,VCB,SSI'})?.data:response({action:'ratios',symbols:symbol,date:'2026-06-30'})?.data;
 const r=source?.filter((r:any)=>r.code===symbol&&r.ratioCode===ratioCode).sort((a:any,b:any)=>b.reportDate.localeCompare(a.reportDate))[0];ratios[key]=r?{value:r.value,date:r.reportDate,unit,ratioCode,raw:r}:null;}
 const q=response({action:'quote'})?.data.filter((r:any)=>r.code===symbol).sort((a:any,b:any)=>b.date.localeCompare(a.date))[0];return {symbol,ratios,profile:response({action:'profiles'})?.data.find((r:any)=>r.code===symbol),quote:q?{price:q.close*1000,date:q.date}:null,history:Object.fromEntries(['pe','pb'].map(metric=>[metric,{rows:fixture.responses.filter((r:any)=>r.input.metric===metric&&r.input.symbols===symbol).flatMap((r:any)=>r.data)}]))};
}
test('Finfo adapter uses allowlisted host/actions, curated codes, bounded batches and actual statements',()=>{
 assert.ok(buildFinfoQuery({symbols:'FPT,HPG',metric:'pe'}).url.includes('ratioCode%3APRICE_TO_EARNINGS'));assert.ok(!buildFinfoQuery({symbols:'FPT',metric:'pe'}).url.includes('/latest'));for(const input of [{action:'https://evil'},{symbols:'FPT~ratioCode:EPS_TR',metric:'pe'},{symbols:'FPT',metric:'FAKE'},{action:'statements',symbols:'FPT',reportType:'ESTIMATION'},{action:'ratios',symbols:'FPT',date:'2026-02-30'}])assert.throws(()=>buildFinfoQuery(input));
});
test('strict filters catch provider mismatch; missing later-page totals remain unknown, not fabricated',()=>{
 const q=buildFinfoQuery({symbols:'FPT',metric:'pe',page:'2'}),payload={data:[{code:'FPT',ratioCode:'PRICE_TO_EARNINGS',reportDate:'2026-10-23',value:10}],currentPage:2};const r=validateFinfoPayload(payload,q);assert.equal(r.totalPages,null);assert.equal(r.totalElements,null);assert.equal(r.complete,true);assert.throws(()=>validateFinfoPayload({...payload,currentPage:1},q));assert.throws(()=>validateFinfoPayload({...payload,data:[{...payload.data[0],ratioCode:'EPS_TR'}]},q));assert.throws(()=>validateFinfoPayload({...payload,data:[{...payload.data[0],code:'HPG'}]},q));
});
test('future estimates and malformed values are not normalized into real financial metrics',()=>{
 const q=buildFinfoQuery({symbols:'FPT',metric:'pe'}),p={data:[{code:'FPT',ratioCode:'PRICE_TO_EARNINGS',reportDate:'2099-12-31',value:100},{code:'FPT',ratioCode:'PRICE_TO_EARNINGS',reportDate:'2026-10-23',value:'10'}],currentPage:1,totalElements:2,totalPages:1};const r=validateFinfoPayload(p,q);assert.equal(r.data.length,0);assert.equal(r.rejected,2);
 const s=buildFinfoQuery({action:'statements',symbols:'FPT'});assert.throws(()=>validateFinfoPayload({...p,data:[{code:'FPT',reportType:'ESTIMATION'}]},s));
});
test('observed live ratios preserve unit fractions and current share counts are fiscal cadence',()=>{
 const c=company();assert.ok(c.ratios.roe.value>0&&c.ratios.roe.value<1);assert.equal(c.ratios.roe.unit,'fraction');assert.equal(c.quote!.price,57000);assert.equal(c.ratios.bvps.unit,'VND/share');assert.equal(METRICS.shares[3],'quarter');assert.equal(metricValue(c,'shares','2026-10-25'),null);assert.ok(metricValue(c,'shares','2026-11-29')!>1e9);assert.equal(metricValue(c,'pe','2027-01-01'),null);
});
test('real historical FPT samples qualify 3/5 years; partial, duplicate and conflicting histories do not invent coverage',()=>{
 const c=company();for(const y of [3,5]){const stat=historyStats(c.history.pe.rows,'FPT','pe',c.ratios.pe.value,y,'2026-10-23');assert.ok(stat.ready);assert.ok(stat.n>=y*150);assert.ok(stat.percentile!>=0&&stat.percentile!<=100);assert.ok(Number.isFinite(stat.z));}
 const short=historyStats(c.history.pe.rows.slice(0,100),'FPT','pe',10,5,'2026-10-23');assert.equal(short.ready,false);assert.equal(short.median,null);assert.equal(short.percentile,null);
 const duplicates=historyStats(Array(1000).fill(c.history.pe.rows[0]),'FPT','pe',10,3,'2026-10-23');assert.equal(duplicates.ready,false);assert.ok(duplicates.n<=1);
 const conflict=historyStats([c.history.pe.rows[1],{...c.history.pe.rows[1],value:999}],'FPT','pe',10,3,'2026-10-23');assert.equal(conflict.conflicts,1);assert.equal(conflict.n,0);
});
test('EPS basis mismatch blocks PE fair price without inventing targets; verified PB arithmetic can produce scenarios',()=>{
 const c=company(),v=valuation(c,[],'2026-10-25');assert.equal(v.peCheck.ready,false);assert.ok(v.peCheck.error!>.03);assert.equal(v.pbCheck.ready,true);assert.ok(!v.ranges.some(r=>r.method.startsWith('EPS')));assert.ok(v.ranges.some(r=>r.method.startsWith('BVPS')));assert.ok(v.ranges.every(r=>r.low<r.mid&&r.mid<r.high));
});
test('peer medians exclude subject, require sample floor, and never relabel absent values as zero',()=>{
 const c=company(),peers=[company('HPG'),company('MBB'),company('VCB'),company('SSI')];assert.equal(valuation(c,peers.slice(0,2),'2026-10-25').peerPE,null);const v=valuation(c,[c,...peers],'2026-10-25');assert.equal(v.peerN.pe,4);assert.ok(v.peerPE!>0);const missing={symbol:'EMPTY',ratios:{}};assert.equal(fundamentalScore(missing,valuation(missing,[],'2026-10-25'),'NON_FINANCE','2026-10-25').score,null);
});
test('industry level isolates hierarchy and overlapping memberships are excluded, never double counted',()=>{
 const m:any=industryMembership([{industryCode:'A',industryLevel:'1',codeList:'FPT,HPG',vietnameseName:'Top'},{industryCode:'B',industryLevel:'3',codeList:'FPT,HPG',vietnameseName:'One'},{industryCode:'C',industryLevel:'3',codeList:'HPG,MBB',vietnameseName:'Two'}],'3');assert.equal(m.map.FPT.id,'B');assert.equal(m.map.HPG,null);assert.deepEqual(m.ambiguous,['HPG']);
});
test('financial businesses do not receive industrial debt/CFO scoring or unsupported risk confidence',()=>{
 const c=company('MBB'),v=valuation(c,[],'2026-10-25'),s=fundamentalScore(c,v,'BANK','2026-10-25');assert.ok(!s.items.some(x=>/nợ|CFO|tăng trưởng/i.test(String(x[0]))));assert.equal(s.items.length,6);assert.match(s.scope,/Sáu chỉ số/);
});
test('missing sector data cannot be silently reweighted into a full Hold score',()=>{
 const companies:any={FPT:company()},m={FPT:{id:'one',name:'Công nghệ',taxonomy:'VNDIRECT'}};const result:any=buildHold(companies,{},m,{fundamental:45,technical:35,sector:20});assert.equal(result.records[0].score,null);assert.equal(result.records[0].status,'Insufficient Data');assert.throws(()=>buildHold(companies,{},m,{fundamental:0,technical:0,sector:0}));
});
test('calendar horizon clamps month end in VN timezone; fundamental mode is hard blocked',()=>{
 const jan31=Date.parse('2026-01-31T00:00:00+07:00')/1000;assert.equal(addCalendarMonths(jan31,3),Date.parse('2026-04-30T00:00:00+07:00')/1000);assert.throws(()=>requireTechnicalMode('FUNDAMENTAL'));assert.doesNotThrow(()=>requireTechnicalMode('TECHNICAL'));
});
test('Hold calendar overlay reuses next-open long executor and index benchmark with no EPS inputs',()=>{
 const start=Date.parse('2025-01-01T07:00:00+07:00')/1000,c=Array.from({length:180},(_,i)=>({time:start+i*86400,open:100,high:101,low:99,close:100,volume:1e6}));const sig=new Map([[0,{ready:true,buy:true,sell:false,reason:'test',anchor:100,stop:90}]]);const cfg={...backtestDefaults(defaults),capital:1000000,holdMonths:3,maxHold:3000,stopPct:50,takeProfitPct:0,trailingPct:0};const result=simulate(c,sig,cfg);assert.equal(result.trades.length,1);assert.ok(result.trades[0].exitTime>=addCalendarMonths(result.trades[0].entryTime,3));assert.ok(result.trades[0].exitIndex>60);assert.equal(result.trades[0].entryIndex,1);const bench=attachIndexBenchmark(result,c);assert.equal(bench.fundamentalBacktest,false);assert.equal(bench.indexReturnPct,0);assert.equal(attachIndexBenchmark(result,[]).indexReturnPct,null);
});
test('Hold technical rules are prefix stable and MA100 remains independent from T+ MA set',()=>{
 const feeds=demoFeeds(['FPT'],800),a=feeds.FPT.candles,b=feeds.VNINDEX.candles,full=holdSignals(a,b),prefix=holdSignals(a.slice(0,501),b.slice(0,501));assert.deepEqual(full.get(500),prefix.get(500));const r=technicalHold(feeds.FPT,feeds.VNINDEX);assert.ok(Number.isFinite(r.ma100));assert.ok(r.coverage<=100);
});
test('Finfo cache deduplicates inflight and serves warm data without refetch',async()=>{
 let calls=0;const query={symbols:'CACHE1',metric:'roe'};const mock=async()=>{calls++;return new Response(JSON.stringify({data:[{code:'CACHE1',ratioCode:'ROAE_TR_AVG5Q',reportDate:today(),value:.15}],currentPage:1,totalElements:1,totalPages:1}));};const [a,b]=await Promise.all([loadFinfo(query,{fetcher:mock}),loadFinfo(query,{fetcher:mock})]);assert.equal(calls,1);assert.equal(a.data[0].value,b.data[0].value);const hit=await loadFinfo(query,{fetcher:mock});assert.ok(hit.cached);assert.equal(calls,1);
});
test('Finfo API rejects methods, bad query and wrong key before upstream calls',async()=>{
 const out=()=>({statusCode:200,headers:{} as Record<string,string>,body:'',setHeader(k:string,v:string){this.headers[k]=v;},end(v:string){this.body=v;}});let r=out();await finfoHandler({method:'POST',headers:{},url:'/api/finfo'},r);assert.equal(r.statusCode,405);r=out();await finfoHandler({method:'GET',headers:{},url:'/api/finfo?action=ratios&symbols=FPT&metric=BAD'},r);assert.equal(r.statusCode,400);const old=process.env.MARKET_API_KEY;process.env.MARKET_API_KEY='test';try{r=out();await finfoHandler({method:'GET',headers:{},url:'/api/finfo?symbols=FPT&metric=pe'},r);assert.equal(r.statusCode,401);}finally{if(old===undefined)delete process.env.MARKET_API_KEY;else process.env.MARKET_API_KEY=old;}
});

test('provider authentication failures never retry; 429 cooldown blocks subsequent upstream requests',async()=>{
 let denied=0;await assert.rejects(()=>loadFinfo({symbols:'DENIED1',metric:'pe'},{fetcher:async()=>{denied++;return new Response('{}',{status:403});}}));assert.equal(denied,1);
 let calls=0;const base=Date.now(),fetcher=async()=>{calls++;return new Response('{}',{status:429,headers:{'retry-after':'120'}});};await assert.rejects(()=>loadFinfo({symbols:'RATE1',metric:'pe'},{fetcher,now:()=>base}),e=>(e as any).status===429&&(e as any).retryAfter===120);await assert.rejects(()=>loadFinfo({symbols:'RATE2',metric:'pe'},{fetcher,now:()=>base+1000}),e=>(e as any).status===429);assert.equal(calls,1);
});

test('sector ranks remain period-specific and sector W/M score stays unavailable when only daily data exists',()=>{
 const rows:any[]=[];for(const [id,r5,r60,flow] of [['A',10,2,.2],['B',1,8,-.2]] as const)for(let i=0;i<3;i++)rows.push({symbol:id+i,industry:{id,name:id,taxonomy:'CUSTOM'},tech:{asOf:'2026-10-23',returns:{5:r5,20:3,60:r60},above50:true,above100:true,above200:true,flow,score:70},val:{pe:10,pb:1,stats:{}},bundle:{ratios:{}},fund:{score:50}});
 const groups=sectorBoard(rows,'2026-10-25'),a=groups.find((s:any)=>s.id==='A'),b=groups.find((s:any)=>s.id==='B');assert.equal(a.ranks[5],1);assert.equal(b.ranks[60],1);assert.equal(a.scoreCoverage,0);assert.equal(a.score,null);assert.equal(a.scoreBreakdown.at(-1)[1],null);assert.equal(a.breadth[20].value,null);assert.equal(a.breadth[50].value,100);
});

test('live monetary units reconcile EPS to profit/shares and dividend yield to dividend cash amount/marketcap',()=>{
 const c=company(),q=response({symbols:'FPT',date:'2026-06-30'}).data,get=(code:string)=>q.find((r:any)=>r.ratioCode===code)?.value;
 assert.ok(Math.abs(get('NET_PROFIT_TR')/get('OUTSTANDING_SHARES')-c.ratios.eps.value)<1e-6);
 assert.ok(Math.abs(c.quote!.price*c.ratios.shares.value/c.ratios.marketcap.value-1)<1e-9);
 assert.ok(Math.abs(get('DIVIDEND_PAID_TR')/c.ratios.marketcap.value-c.ratios.dividend.value)<1e-9);
});

test('Hold backtest never silently substitutes its 400-bar scan cache for a requested deep history',async()=>{
 const {hasRequestedHistory}=await import('../src/hold/client.mjs');const feed={candles:Array(400).fill({close:1}),fetchedAt:Date.now(),source:'VNDirect',requestedBars:400};assert.equal(hasRequestedHistory(feed,3000),false);assert.equal(hasRequestedHistory({...feed,requestedBars:3000},3000),false);assert.equal(hasRequestedHistory({...feed,requestedBars:3000,requestComplete:true},3000),true);assert.equal(hasRequestedHistory(feed,400),true);assert.equal(hasRequestedHistory({...feed,fetchedAt:feed.fetchedAt-7*3600000},400),false);assert.equal(hasRequestedHistory({...feed,source:'DEMO tổng hợp'},400),false);
});
