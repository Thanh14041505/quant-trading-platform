import test from 'node:test';
import assert from 'node:assert/strict';
import {fromVndirect} from '../server/market.mjs';
import {priceCacheValid} from '../server/price-cache.mjs';
import {createAnalysisPipeline,type AnalysisRequest,type AnalysisState} from '../src/analysis-pipeline';
import {analyze,defaults,demoFeeds,type Feed} from '../src/model';
import {assertSnapshotBasis,fetchFeeds} from '../src/data';
import {forwardWindow} from '../src/desk/forward-window';
import {nextBoundary} from '../src/session-clock.mjs';
import {portfolioDefaults,simulatePortfolio,type PortfolioSeries} from '../src/portfolio/engine';
import {vnDateFromUnix as day} from '../src/quant/dates';

test('VNDirect rejects a single missing adjustment and conflicting duplicate instead of splicing prices',async()=>{
 const rows=Array.from({length:61},(_,i)=>({date:day(Date.now()/1000-i*86400),code:'AAA',
  open:20,high:20,low:20,close:20,adOpen:10,adHigh:10,adLow:10,adClose:10,nmVolume:20000}));
 const load=(data:unknown[])=>fromVndirect('AAA',400,async()=>Response.json({data}));
 assert.equal((await load(rows))[0].close,10000);
 await assert.rejects(load(rows.map((r,i)=>i===2?{...r,adClose:null}:r)),/adjusted/);
 await assert.rejects(load([...rows,{...rows[1],adHigh:12}]),/xung đột/);
 const feed={source:'VNDirect'} as Feed;
 assert.throws(()=>assertSnapshotBasis({AAA:feed}),/quét lại/);
 assert.doesNotThrow(()=>assertSnapshotBasis({AAA:{...feed,priceBasis:'ADJUSTED_OHLC'}}));
});

test('16:00 VN rolls the epoch even for identical feeds and discards a 15:59 reply',()=>{
 const feeds=demoFeeds(['AAA'],400);
 let clock=Date.parse(feeds.AAA.sessionDate+'T15:59:59+07:00');
 for(const f of Object.values(feeds))f.fetchedAt=clock;
 const queue:AnalysisRequest[]=[];
 let state!:AnalysisState;
 const pipe=createAnalysisPipeline({postMessage:req=>queue.push(req)},s=>state=s,4,()=>clock);
 const input={feeds,settings:defaults,symbols:['AAA'],mode:'live'};
 const answer=()=>{
  const r=queue.shift()!;
  const {feed,...wire}=analyze('AAA',feeds.AAA,feeds.VNINDEX,defaults,false,r.detail,r.clock);
  pipe.receive({job:r.job,epoch:r.epoch,results:{AAA:wire},errors:{}});
 };
 pipe.update(input);
 assert.equal(nextBoundary(clock),clock+1000);
 clock+=1000;
 assert.equal(priceCacheValid(feeds.AAA,clock),false);
 answer();
 assert.equal(state.analyses.length,0);
 answer();
 pipe.requestDetail('AAA');answer();
 for(const a of [state.analyses[0],state.detail!]){
  assert.equal(a.priceBasis?.needsRefresh,true);
  assert.equal(a.decision,'BLOCKED');
 }
 clock=nextBoundary(clock);
 pipe.update(input);
 assert.equal(state.analyses.length,0);
});

const dates=['02','03','04','05','06','09','10','11'].map(d=>'2026-11-'+d);
const feed:Feed={source:'TEST',sessionDate:dates.at(-1)!,cached:false,fetchedAt:Date.parse(dates.at(-1)!+'T17:00:00+07:00'),
 candles:dates.map(d=>({time:Date.parse(d)/1000,open:10000,close:10000,high:10100,low:9900,volume:1e6}))};
test('missing, zero turnover and immature VNINDEX windows remain separate',()=>{
 const window=(f:Feed,h=5)=>forwardWindow(f,feed,'live',dates[0],dates[0],h).state;
 assert.equal(window(feed),'COMPLETE');
 assert.equal(window({...feed,candles:feed.candles.filter((_,i)=>i!==1)}),'MISSING');
 assert.equal(window({...feed,candles:feed.candles.map((b,i)=>i===2?{...b,volume:0}:b)}),'NO_TRADE');
 assert.equal(window(feed,10),'PENDING');
});
test('legacy portfolio keeps a rule exit pending when the next session is missing',()=>{
 const signal=(buy:boolean)=>({ready:true,buy,sell:!buy,priority:1,anchor:10000,stop:9000,reason:'fixture'});
 const series:PortfolioSeries={symbol:'AAA',sector:'X',candles:feed.candles.filter((_,i)=>i!==5),
  signals:new Map([[dates[0],signal(true)],[dates[4],signal(false)]])};
 const result=simulatePortfolio([series],feed.candles,defaults,portfolioDefaults(defaults));
 assert.equal(result.trades[0].exitDate,dates[6]);
 assert.equal(result.trades[0].reason,'RULE_EXIT');
 assert.equal(result.open.length,0);
});

test('a partial scan retried after close also fetches earlier pre-close successes',async t=>{
 const closingDay=dates.at(-1)!;
 const previous={...feed,source:'VNDirect',fetchedAt:Date.parse(closingDay+'T15:59:00+07:00')};
 const after={...feed,source:'VNDirect',priceBasis:'ADJUSTED_OHLC' as const};
 const bm={...feed,source:'VNDirect',priceBasis:'INDEX_RAW' as const};
 t.mock.method(Date,'now',()=>Date.parse(closingDay+'T17:01:00+07:00'));
 const requests:string[]=[];
 t.mock.method(globalThis,'fetch',async (url:string)=>{
  requests.push(url);
  return Response.json({series:{AAA:after,BBB:after}});
 });
 const result=await fetchFeeds(['AAA','BBB'],500,'',new AbortController().signal,()=>{},
  {feeds:{AAA:previous,VNINDEX:bm},errors:{BBB:'missing'}});
 assert.equal(requests.length,1);
 assert.match(requests[0],/symbols=AAA,BBB/);
 assert.equal(result.series.AAA.fetchedAt,after.fetchedAt);
 assert.deepEqual(result.errors,{});
});
