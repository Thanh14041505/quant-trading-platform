import assert from 'node:assert/strict';
import test from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {AnalysisReply, AnalysisRequest} from '../src/analysis-pipeline';
import {analyze, defaults, type Feed} from '../src/model';
import {vnDateFromUnix} from '../src/quant/dates';
import {buildResearch,prepareFrame,ruleAt,type Research} from '../src/research';
import type {Candle} from '../src/quant/types';
import {matchesView} from '../src/views';
import {emptyResearchFilter,matchResearch} from '../src/ResearchPanel';
import {confirmedDivergenceView,readConfirmedDivergences,type ConfirmedDivergenceFilter} from '../src/divergence-filter';
import {smartMatches} from '../src/smart-filters';
import {SmartFilters} from '../src/SmartFilters';
import {DivergenceRadar} from '../src/DivergenceMonitor';

const closeTime = (day:string) => Date.parse(`${day}T16:15:00+07:00`);
const candleTime = (day:string) => Date.parse(`${day}T07:00:00+07:00`)/1000;
const beforeClose = (day:string) => Date.parse(`${day}T15:45:00+07:00`);
const holiday = '2026-07-31';

function dailyPrices(until:string):Candle[] {
 const first=Date.parse('2024-01-02');
 const result:Candle[]=[];
 for(let stamp=first;stamp<=Date.parse(until);stamp+=86_400_000){
  const date=new Date(stamp),day=date.toISOString().slice(0,10);
  if([0,6].includes(date.getUTCDay())||day===holiday)continue;
  const i=result.length,close=10_000+20*i+800*Math.sin(i/7);
  result.push({time:candleTime(day),open:close-20,high:close+100,low:close-100,close,volume:1e6});
 }
 return result;
}

function reversalPrices():Candle[] {
 return dailyPrices('2026-07-30').slice(-90).map((bar,i)=>{
  let close=10_000;
  if(i>=81)close=8_820+150*(i-80);
  else if(i>=74)close=9_520-100*(i-73);
  else if(i>=64)close=8_320+120*(i-63);
  else if(i>=50)close=10_000-120*(i-49);
  return {...bar,close,open:close-35,high:close+80,low:i===80?8_050:close-80};
 });
}

function earlyReads(research:Research) {
 return (['D','W','M'] as const).map(frame=>{
  const data=research.frames[frame];
  return {
   reads:data.earlyDivergences,
   bars:data.earlyDivergenceBars,
   asOf:data.earlyDivergenceAsOf,
   knownAt:data.earlyDivergenceKnownAt,
  };
 });
}

test('prices dated after the analysis snapshot do not change early D/W/M observations',()=>{
 const closed=dailyPrices('2026-07-16'),full=dailyPrices('2026-08-04');
 const changed=full.map((bar,i)=>i<closed.length?bar:{...bar,open:850_000,close:900_000,high:1e6,low:1,volume:9e9});
 const trusted=earlyReads(buildResearch(closed,defaults,false,undefined,closeTime('2026-07-16')));
 const clock=beforeClose('2026-07-17');
 assert.deepEqual(earlyReads(buildResearch(full,defaults,false,undefined,clock)),trusted);
 assert.deepEqual(earlyReads(buildResearch(changed,defaults,false,undefined,clock)),trusted);
});

test('a shortened W/M only becomes knowable at the first closed session of the next period',()=>{
 const next='2026-08-03',prices=dailyPrices(next);
 const intraday=buildResearch(prices,defaults,false,undefined,beforeClose(next)).frames;
 const last=prices.at(-1)!;
 const revised=[...prices.slice(0,-1),{...last,open:50_000,close:80_000,high:90_000,low:10,volume:9e9}];
 const closed=buildResearch(revised,defaults,false,undefined,closeTime(next)).frames;
 assert.equal(intraday.W.earlyDivergenceAsOf,candleTime('2026-07-24'));
 assert.equal(intraday.M.earlyDivergenceAsOf,candleTime('2026-06-30'));
 for(const frame of ['W','M'] as const){
  assert.equal(closed[frame].earlyDivergenceAsOf,candleTime('2026-07-30'));
  assert.equal(closed[frame].earlyDivergenceKnownAt,candleTime(next));
  assert.equal(closed[frame].earlyDivergenceBars,intraday[frame].earlyDivergenceBars!+1);
  const unchanged=buildResearch(prices,defaults,false,undefined,closeTime(next)).frames[frame];
  assert.deepEqual(closed[frame].earlyDivergences,unchanged.earlyDivergences);
 }
 assert.equal(closed.D.earlyDivergenceAsOf,candleTime(next));
});

test('the scan worker preserves early research fields and the original pre-close timestamp of a restored feed',async()=>{
 const candles=reversalPrices().slice(0,84),day=vnDateFromUnix(candles[83].time);
 const recovered:Feed={candles,source:'TEST SYNTHETIC',sessionDate:day,fetchedAt:beforeClose(day),cached:true,frequency:'D1'};
 const expected=analyze('TEST',recovered,undefined,defaults,false,false,closeTime(day));
 assert.equal(expected.priceBasis?.needsRefresh,true);
 assert.equal(expected.research.frames.D.earlyDivergenceAsOf,candles[82].time);
 const early=expected.research.frames.D.earlyDivergences?.find(read=>read.indicator==='RSI'&&read.b===80);
 assert.ok(early);
 assert.equal(early.status,'EARLY');
 assert.equal(early.earlyTime,candles[81].time);
 assert.equal(early.confirmationTime,null);
 assert.equal(expected.research.frames.D.divergences.some(read=>read.indicator==='RSI'&&read.b===80),false);
 assert.notEqual(expected.research.frames.D.signals.find(read=>read.family==='RSI')?.state,'BUY_CANDIDATE');
 assert.equal(matchesView(expected,'divEarlyD'),true);
 assert.equal(matchResearch(expected,{...emptyResearchFilter,divergence:'bull_reg',divergenceTiming:'early'}),true);
 assert.equal(matchResearch(expected,{...emptyResearchFilter,divergence:'bull_reg',divergenceTiming:'confirmed'}),false);

 const refreshed=buildResearch(candles,defaults,false,undefined,closeTime(day)).frames.D;
 const confirmed=refreshed.earlyDivergences?.find(read=>read.id===early.id);
 assert.equal(confirmed?.status,'CONFIRMED');
 assert.equal(confirmed?.confirmationTime,candles[83].time);
 assert.ok(refreshed.divergences.some(read=>read.indicator==='RSI'&&read.b===80&&read.confirmedAt===83));

 let reply:AnalysisReply|undefined;
 const worker={
  onmessage:null as ((event:{data:AnalysisRequest})=>void)|null,
  postMessage(value:AnalysisReply){reply=structuredClone(value);},
 };
 Object.defineProperty(globalThis,'self',{value:worker,configurable:true});
 try{
  await import('../src/analysis.worker');
  worker.onmessage!({data:{job:1,epoch:2,patch:{TEST:recovered},settings:defaults,mode:'live',detail:false}});
  assert.deepEqual(reply?.errors,{});
  const wire=reply?.results.TEST;
  assert.ok(wire);
  assert.deepEqual(earlyReads(wire.research),earlyReads(expected.research));
  assert.deepEqual(wire.research.earlyDivergences,expected.research.earlyDivergences);
  assert.deepEqual(wire.research.divergences,expected.research.divergences);
  assert.equal(wire.decision,expected.decision);
  assert.deepEqual(wire.ticket,expected.ticket);
 }finally{
  Reflect.deleteProperty(globalThis,'self');
 }
});

test('scanner confirmed chips follow the matched frame, age and geometry independently of the strategy trigger and trading veto',()=>{
 const active:ConfirmedDivergenceFilter={frame:'D',indicator:'RSI',age:'active'};
 const fresh={...active,age:'fresh'} as const;
 const read=(i:number,symbol:string,change?:(bar:Candle)=>Candle)=>{
  const candles=reversalPrices().slice(0,i+1);
  if(change)candles[i]=change(candles[i]);
  const sessionDate=vnDateFromUnix(candles[i].time),fetchedAt=closeTime(sessionDate);
  return analyze(symbol,{candles,sessionDate,fetchedAt,source:'TEST SYNTHETIC',cached:false,frequency:'D1'},undefined,defaults,false,false,fetchedAt);
 };
 const early=read(82,'EARLY');
 assert.equal(matchesView(early,'divEarlyD'),true);
 assert.equal(matchesView(early,confirmedDivergenceView(active)),false);

 const confirmation=read(83,'CONFIRM',bar=>({...bar,open:bar.close+30}));
 // Isolate the recovery-candle gate from the synthetic sample's 250-bar scanner requirement.
 confirmation.row.status='OK';
 const recovery=read(83,'RECOVERY');
 assert.equal(ruleAt(prepareFrame(recovery.feed.candles,'D',defaults),83,'RSI',defaults).buy,true);
 assert.equal(ruleAt(prepareFrame(confirmation.feed.candles,'D',defaults),83,'RSI',defaults).buy,false);
 assert.equal(smartMatches(confirmation,'BASE_RSI','D','all'),false);
 assert.equal(matchesView(confirmation,confirmedDivergenceView(fresh)),true);

 const held=read(85,'HELD');
 held.row.status='FILTERED';
 assert.equal(matchesView(held,confirmedDivergenceView(active)),true);
 assert.equal(matchesView(held,confirmedDivergenceView(fresh)),false);
 assert.equal(matchesView(held,confirmedDivergenceView({...active,frame:'W'})),false);

 const closedUnder=read(85,'UNDER',bar=>({...bar,close:7850,low:7800}));
 const expired=read(87,'EXPIRED');
 const bearish=structuredClone(confirmation);
 const event=readConfirmedDivergences(confirmation,fresh).events.at(-1)!;
 bearish.research.frames.D.divergences=[{...event,kind:'bear_reg'}];
 const universe=[early,confirmation,held,closedUnder,expired,bearish];
 assert.deepEqual(universe.filter(a=>matchesView(a,confirmedDivergenceView(active))).map(a=>a.row.symbol),['CONFIRM','HELD']);
 assert.deepEqual(universe.filter(a=>matchesView(a,confirmedDivergenceView(fresh))).map(a=>a.row.symbol),['CONFIRM']);

 const noop=()=>{};
 const prop={rows:universe,divergenceScope:[held],value:'' as const,frame:'D' as const,timing:'new' as const,
  onFrame:noop,onTiming:noop,onChange:noop,onViewChange:noop,onOpen:noop};
 const scanner=renderToStaticMarkup(createElement(SmartFilters,{...prop,view:confirmedDivergenceView(active)}));
 assert.match(scanner,/aria-pressed="true">PK RSI <b>1<\/b>/);
 const scannerFresh=renderToStaticMarkup(createElement(SmartFilters,{...prop,view:confirmedDivergenceView(fresh)}));
 assert.match(scannerFresh,/aria-pressed="true">PK RSI <b>0<\/b>/);
 assert.match(scannerFresh,/Có 1 mã đã xác nhận ở nến trước và còn hiệu lực/);
 const radar=renderToStaticMarkup(createElement(DivergenceRadar,{analyses:[held]}));
 assert.match(radar,/1 mã có tín hiệu/);
 assert.match(radar,/>HELD<\/th>/);
 assert.match(radar,/>FILTERED<\/small>/);
});
