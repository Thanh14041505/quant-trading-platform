import test from 'node:test';
import assert from 'node:assert/strict';
import {buildMarketMap,correlationMatrix,pearson,quadrant,cmf,supplyRead,supplyQuadrant} from '../src/market-map/engine.mjs';
import {readGroupMember} from '../src/market-map/group-read.mjs';
import type {Candle} from '../src/quant/types';
function bars(n=300,kind='up'):Candle[]{const out:Candle[]=[];let t=Date.parse('2025-01-01T07:00:00+07:00')/1000;while(out.length<n){const day=new Date(t*1000).getUTCDay();if(day!==0&&day!==6){const i=out.length,close=100*Math.exp((kind==='up'?.001:kind==='down'?-.001:.0003)*i+.007*Math.sin(i/5));out.push({time:t,open:close*.998,high:close*1.01,low:close*.98,close,volume:100000+i*50});}t+=86400;}return out;}
const iso=(t:number)=>new Date(t*1000).toISOString().slice(0,10);
function input(){const b=bars(),feeds:any={VNINDEX:{candles:bars(300,'index'),source:'real'}};for(const s of ['AAA','BBB','CCC','DDD','EEE','FFF'])feeds[s]={candles:structuredClone(b),source:'real'};const map:any=Object.fromEntries(['AAA','BBB','CCC','DDD','EEE','FFF'].map((s,i)=>[s,{id:i<3?'A':'B',name:i<3?'Ngành A':'Ngành B',taxonomy:'TEST'}]));return {feeds,membership:map,symbols:Object.keys(map),options:{horizon:20,minMembers:3,asOf:iso(b.at(-1)!.time)}};}
test('Pearson uses paired returns, handles zero variance and symmetric ±1',()=>{
 assert.equal(pearson([1,2,3],[2,4,6]),1);assert.equal(pearson([1,2,3],[6,4,2]),-1);assert.equal(pearson([1,1,1],[1,2,3]),null);assert.equal(pearson([1,2],[1,2]),null);assert.equal(pearson([1,NaN,3],[1,2,3]),null);
});
test('CMF handles flat candles without inventing volume; four-quadrant boundaries remain explicit',()=>{
 const c=bars(25);assert.ok(cmf(c)!>0);assert.equal(cmf(c.map(b=>({...b,volume:0}))),null);assert.equal(cmf(c.map(b=>({...b,high:b.close,low:b.close}))),0);assert.equal(quadrant(1,1),'LEADING');assert.equal(quadrant(-1,1),'IMPROVING');assert.equal(quadrant(1,-1),'WEAKENING');assert.equal(quadrant(-1,-1),'LAGGING');assert.equal(quadrant(null,1),null);
});
test('stock RS is relative compounded return; momentum and trails use actual historical endpoints',()=>{
 const {feeds,membership,symbols,options}=input(),r=buildMarketMap(feeds,symbols,membership,options),s=r.stocks[0],c=feeds[s.symbol].candles,b=feeds.VNINDEX.candles;
 const expected=(c.at(-1).close/c.at(-21).close/(b.at(-1).close/b.at(-21).close)-1)*100;assert.ok(Math.abs(s.rs-expected)<1e-9);assert.equal(s.trail.length,6);assert.equal(s.trail.at(-1)!.date,r.asOf);
 const prior=buildMarketMap(Object.fromEntries(Object.entries(feeds).map(([k,f]:any)=>[k,{...f,candles:f.candles.slice(0,-5)}])),symbols,membership,{...options,asOf:iso(c.at(-6).time)}).stocks.find(p=>p.symbol===s.symbol)!;
 assert.ok(Math.abs(s.momentum-(s.rs-prior.rs))<1e-9);assert.ok(Math.abs(s.trail[0].rs-prior.rs)<1e-9);
});
test('a proven trading date missing from VNINDEX invalidates the affected common window only',()=>{
 const {feeds,membership,symbols,options}=input();
 const full=buildMarketMap(feeds,symbols,membership,options);
 const fullBenchmark=structuredClone(feeds.VNINDEX.candles);
 const gapDay=iso(feeds.VNINDEX.candles.at(-56).time);
 feeds.VNINDEX.candles.splice(-56,1);
 const short=buildMarketMap(feeds,symbols,membership,options);
 assert.equal(short.stocks.length,symbols.length);
 assert.equal(short.stocks[0].rs,full.stocks[0].rs);
 assert.equal(short.stocks[0].ma200,full.stocks[0].ma200);
 assert.deepEqual(correlationMatrix(short.stocks,feeds.VNINDEX.candles,{window:20}),correlationMatrix(full.stocks,fullBenchmark,{window:20}));
 assert.match(correlationMatrix(short.stocks,feeds.VNINDEX.candles,{window:60}).reason||'',new RegExp(gapDay));
 const long=buildMarketMap(feeds,symbols,membership,{...options,horizon:60});
 assert.equal(long.stocks.length,0);
 assert.equal(long.sectors.find(row=>row.id==='A')!.n,0);
 assert.match(long.missing.AAA,new RegExp(`VNINDEX thiếu phiên ${gapDay}.*AAA`));
});
test('missing/stale/mixed-demo data is excluded and missing sector members remain in coverage denominator',()=>{
 const {feeds,membership,symbols,options}=input();feeds.AAA.candles.splice(-10,1);feeds.BBB.source='DEMO';feeds.CCC.candles.pop();const r=buildMarketMap(feeds,symbols,membership,options),a=r.sectors.find(s=>s.id==='A')!;
 assert.equal(a.n,0);assert.equal(a.members.length,3);assert.equal(a.ready,false);assert.equal(r.stocks.length,3);assert.equal(r.errors.length,3);
 assert.equal(buildMarketMap(feeds,symbols,membership,{...options,asOf:'2027-12-01'}).stocks.length,0);
 assert.equal(buildMarketMap({...feeds,VNINDEX:{...feeds.VNINDEX,source:'DEMO'}},symbols,membership,options).stocks.length,0);
});
test('sector equal-weight cohort returns and breadth use only one classification with no duplicated symbols',()=>{
 const {feeds,membership,symbols,options}=input(),r=buildMarketMap(feeds,[...symbols,'AAA'],membership,options),g=r.sectors.find(s=>s.id==='A')!;
 assert.equal(g.ready,true);assert.equal(g.n,3);assert.equal(g.members.length,3);assert.equal(g.coverage,100);assert.ok(Math.abs(g.rs-r.stocks[0].rs)<1e-9);assert.equal(g.breadth[20].n,3);assert.equal(g.trail.length,6);assert.equal(r.scope,6);
});
test('insufficient sector size stays unavailable; unclassified stocks can still appear in stock matrix',()=>{
 const {feeds,membership,symbols,options}=input();delete membership.AAA;const r=buildMarketMap(feeds,symbols,membership,options);assert.equal(r.unclassified,1);assert.equal(r.stocks.length,6);assert.equal(r.sectors.find(s=>s.id==='A')!.ready,false);assert.equal(r.sectors.find(s=>s.id==='A')!.rank,null);
});
test('BB squeeze and positive CMF do not create accumulation label if price has lost MA20 by >2%',()=>{
 const {feeds,membership,symbols,options}=input();const flat=bars().map(b=>({...b,open:100,close:100,high:101,low:98}));feeds.AAA.candles=flat;let r=buildMarketMap(feeds,symbols,membership,options);assert.equal(r.stocks.find(s=>s.symbol==='AAA')!.accumulation,true);
 flat[flat.length-1]={...flat.at(-1)!,open:90,close:90,high:91,low:88};r=buildMarketMap(feeds,symbols,membership,options);assert.equal(r.stocks.find(s=>s.symbol==='AAA')!.accumulation,false);
});
test('correlation matrix aligns all daily returns, reports omitted samples and caps explicitly',()=>{
 const {feeds,membership,symbols,options}=input(),r=buildMarketMap(feeds,symbols,membership,options),m=correlationMatrix(r.stocks,feeds.VNINDEX.candles,{window:60,limit:3});
 assert.equal(m.labels.length,4);assert.equal(m.n,60);assert.equal(m.truncated,true);for(let i=0;i<m.labels.length;i++)for(let j=0;j<m.labels.length;j++)assert.equal(m.cells[i][j],m.cells[j][i]);assert.equal(m.cells[1][2],1);assert.equal(m.market[0].n,60);
 const chosen=correlationMatrix(r.stocks,feeds.VNINDEX.candles,{window:60,selected:['AAA'],limit:24});assert.deepEqual(chosen.labels,['VNINDEX','AAA']);
 const broken=structuredClone(r.stocks);broken[0].candles.splice(-30,1);assert.equal(correlationMatrix(broken,feeds.VNINDEX.candles,{window:60,limit:24}).omitted,1);
});
test('newer prices do not alter historical map trail and common benchmark dates are required',()=>{
 const {feeds,membership,symbols,options}=input(),full=buildMarketMap(feeds,symbols,membership,options),shortFeeds=Object.fromEntries(Object.entries(feeds).map(([k,f]:any)=>[k,{...f,candles:f.candles.slice(0,-3)}]));
 const prefix=buildMarketMap(shortFeeds,symbols,membership,{...options,asOf:iso(shortFeeds.VNINDEX.candles.at(-1).time)});assert.ok(Math.abs(full.sectors[0].trail.at(-4).rs-prefix.sectors[0].rs)<1e-9);
 assert.equal(buildMarketMap({},symbols,membership,options).stocks.length,0);assert.throws(()=>buildMarketMap(feeds,symbols,membership,{...options,horizon:9}));
});
test('sector CMF does not infer positive group flow from one liquid member and two zero-volume members',()=>{
 const {feeds,membership,symbols,options}=input();for(const s of ['AAA','BBB'])for(const b of feeds[s].candles)b.volume=0;
 const g=buildMarketMap(feeds,symbols,membership,options).sectors.find(s=>s.id==='A')!;
 assert.equal(g.ready,true);assert.equal(g.flowN,1);assert.equal(g.flow,null);assert.equal(g.flowState,null);assert.ok(g.trail.every((p:any)=>p.flow===null));
});
test('a zero-volume latest observation does not enter a flow group or confirm a transition from a price quote',()=>{
 const {feeds,membership,symbols,options}=input();
 const latest=feeds.AAA.candles.at(-1);
 Object.assign(latest,{close:latest.close*1.10,high:latest.close*1.11});
 const before=buildMarketMap(feeds,symbols,membership,options).stocks.find(row=>row.symbol==='AAA')!;
 assert.equal(before.preset.current.group,'LEADER');
 latest.volume=0;
 const after=buildMarketMap(feeds,symbols,membership,options);
 const stock=after.stocks.find(row=>row.symbol==='AAA')!;
 assert.equal(stock.preset.current.group,'UNKNOWN');
 assert.equal(stock.preset.changed,false);
 assert.equal(stock.rotationState,null);
 assert.equal(stock.flow,null);
 assert.equal(stock.demand,null);
 assert.equal(stock.rs,before.rs);
 assert.match(readGroupMember(stock,20).reason||'',/Chưa giao dịch/);
 assert.equal(after.sectors.find(row=>row.id==='A')!.presetN,2);
 latest.volume=100000;
 feeds.AAA.candles.at(-2).volume=0;
 const recovered=buildMarketMap(feeds,symbols,membership,options).stocks.find(row=>row.symbol==='AAA')!;
 assert.equal(recovered.preset.current.group,'LEADER');
 assert.equal(recovered.preset.previous.group,'UNKNOWN');
 assert.equal(recovered.preset.changed,false);
 assert.match(readGroupMember(recovered,20).change,/chưa có giao dịch/);
});
test('new supply coordinates use signed volume and actual true range with honest zero/missing cases',()=>{
 const c=bars(80),read=supplyRead(c);assert.ok(read.demand!>0&&read.demand!<=1);assert.ok(Number.isFinite(read.stretch));assert.deepEqual(supplyRead(c.slice(0,10)),{demand:null,stretch:null});
 assert.equal(supplyRead(c.map(b=>({...b,volume:0}))).demand,null);assert.equal(supplyRead(c.map(b=>({...b,open:100,high:100,low:100,close:100}))).stretch,null);
 assert.equal(supplyQuadrant(.3,1),'LEADING');assert.equal(supplyQuadrant(.3,-1),'WEAKENING');assert.equal(supplyQuadrant(-.3,1),'IMPROVING');assert.equal(supplyQuadrant(-.3,-1),'LAGGING');assert.equal(supplyQuadrant(.01,1),'TRANSITION');assert.equal(supplyQuadrant(null,1),null);
});
test('supply trail is causal and sector coordinates use the same sufficiently covered cohort',()=>{
 const {feeds,membership,symbols,options}=input(),full=buildMarketMap(feeds,symbols,membership,options),short=buildMarketMap(Object.fromEntries(Object.entries(feeds).map(([k,f]:any)=>[k,{...f,candles:f.candles.slice(0,-3)}])),symbols,membership,{...options,asOf:iso(feeds.AAA.candles.at(-4).time)});
 assert.ok(Math.abs(full.stocks[0].trail.at(-4)!.demand!-short.stocks[0].demand!)<1e-9);assert.ok(Math.abs(full.sectors[0].demand!-full.stocks[0].demand!)<1e-9);assert.equal(full.sectors[0].supplyN,3);
});
test('supply arrows are derived from actual endpoints, and sector cohort change makes direction unavailable',()=>{
 const {feeds,membership,symbols,options}=input(),r=buildMarketMap(feeds,symbols,membership,options),s=r.stocks[0],g=r.sectors[0];
 assert.equal(s.supplyDirection.available,true);assert.equal(g.supplyTrendStable,true);assert.equal(g.supplyDirection.available,true);
 assert.ok(Math.abs(s.supplyDirection.dx!-(s.demand!-s.trail[0].demand!))<1e-10);assert.ok(Math.abs(g.supplyDirection.dy!-(g.stretch-g.trail[0].stretch))<1e-10);
 // DDD has valid volume now, but no volume at the oldest trail point.
 for(let i=0;i<feeds.DDD.candles.length-4;i++)feeds.DDD.candles[i].volume=0;
 const changed=buildMarketMap(feeds,symbols,membership,{...options,minMembers:2}),b=changed.sectors.find(x=>x.id==='B')!;
 assert.equal(b.ready,true);assert.equal(b.supplyTrendStable,false);assert.equal(b.supplyDirection.available,false);
});
