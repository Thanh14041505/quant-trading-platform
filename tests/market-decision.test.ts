import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {Feed} from '../src/model';
import {vnDateFromUnix as day} from '../src/quant/dates';
import {computeFeatures} from '../src/quant/indicators';
import {demoSeries} from '../src/quant/demo-data';
import {marketInternals} from '../src/desk/market-health';
import {inferCycle} from '../src/desk/cycle';
import {sentimentSeries} from '../src/overview/sentiment';
import {amihud20,liquidityPlan,marketLiquidity,percentile} from '../src/overview/impact';
import {overviewMarket,volumeLeaders} from '../src/overview/market';
import {incomeAt} from '../src/recommend/hold-data';
import {holdStructure} from '../src/recommend/income';
import {combinedHoldPick,type HoldEvidence,type Pick} from '../src/recommend/engine';

const session='2026-12-11',clock=Date.parse(session+'T16:10:00+07:00');
const symbols=['AAA','BBB','CCC','DDD','EEE','FFF','GGG','HHH'];
function series(symbol='AAA',count=400):Feed{
  return {candles:demoSeries(symbol,count,clock),source:'fixture',cached:false,sessionDate:session,fetchedAt:clock};
}
function universe(){
  return Object.fromEntries(['VNINDEX',...symbols].map(s=>[s,series(s)]));
}
function trades(values:number[]){
  const f=series('AAA',values.length+1);
  let close=10_000;
  f.candles.forEach((b,i)=>{
    if(i)close*=i%2?1.01:.98;
    b.close=close;b.high=close+10;b.low=close-10;b.volume=1e6;
  });
  f.activity={source:'VNDirect stock_prices',fetchedAt:clock,rows:values.map((matchedValue,i)=>({
    date:day(f.candles[i+1].time),matchedValue,matchedVolume:1e6,putThroughVolume:null,putThroughValue:null,
  }))};
  return f;
}
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);

test('Amihud is a mean of daily ratios in bp/billion, with separate up and down samples',()=>{
  const f=trades(Array.from({length:20},(_,i)=>i%2?4e9:1e9));
  const r=amihud20(f.candles,f)!;
  assert.equal(r.basis,'MATCHED');
  near(r.up!,100);near(r.down!,50);near(r.average,75);
  assert.equal(r.upN,10);
  f.activity!.rows.pop();
  const fallback=amihud20(f.candles,f)!;
  assert.equal(fallback.basis,'ESTIMATED');
  assert.equal(fallback.average,amihud20(f.candles)!.average);
  assert.equal(amihud20(f.candles.slice(1),f),null);
  assert.equal(amihud20(f.candles,{...f,priceBasis:'UNVERIFIED'}),null);
});

test('zero volume is missing, flat traded days are included, and an outlier cannot lead a peer group',()=>{
  const f=trades(Array(20).fill(1e9));
  for(const b of f.candles.slice(-5))b.volume=0;
  f.candles[1].close=f.candles[0].close;
  f.activity!.rows[1].matchedValue=1e4;
  const result=amihud20(f.candles,f)!;
  assert.equal(result.n,15);
  assert.equal(result.upN+result.downN,14);
  assert.ok(result.concentrated);
  f.candles.at(-6)!.volume=0;
  assert.equal(amihud20(f.candles,f),null);
  assert.equal(percentile([1,1,1,1,1],1),50);
  assert.equal(percentile([1,2,3,4],1),null);
});

test('market liquidity compares disjoint windows, protects exits, and filters before ranking',()=>{
  const feeds=universe();
  symbols.forEach((s,i)=>{feeds[s]=trades([...Array(20).fill((i+1)*2e9),...Array(5).fill((i+1)*1e9)]);});
  const market=overviewMarket(feeds,symbols,{},false);
  const l=marketLiquidity(market,feeds,false);
  near(l.ratio!,.5);
  assert.equal(l.estimated,0);
  const r=l.rows[0];
  assert.equal(liquidityPlan(r,l.ratio).priority,-1);
  const improving={...r,change:1,rvol:1.5,adtv:5e9,downRank:45};
  assert.equal(liquidityPlan(improving,l.ratio).priority,1);
  assert.equal(liquidityPlan({...improving,rvol:1},l.ratio).priority,0);
  assert.equal(liquidityPlan({...improving,downRank:85},l.ratio).priority,-1);
  assert.equal(liquidityPlan({...improving,raw:true},l.ratio).priority,0);
  assert.equal(volumeLeaders(market.quotes,'all',5e9).length,6);
  assert.equal(volumeLeaders(market.quotes,'all',null).length,8);
  assert.equal(market.quotes[0].valueBasis,'MATCHED');
  assert.equal(market.quotes[0].avgValue20,1.75e9);
});

test('real fixture is read only through closed sessions and changes in the future cannot affect sentiment',async()=>{
  const {feeds}=JSON.parse(readFileSync(new URL('../docs/entry-audit/provider-sample.json',import.meta.url),'utf8')) as {feeds:Record<string,Feed>};
  const list=Object.keys(feeds).filter(s=>s!=='VNINDEX');
  const market=overviewMarket(feeds,list,{},false);
  const history=await sentimentSeries(market.benchmark,feeds,list,false);
  const today=history.at(-1)!;
  assert.ok(today.score!=null&&today.score>=0&&today.score<=100);
  assert.equal(day(today.time),market.asOf);
  const shared=computeFeatures(market.benchmark).rsi14;
  for(const i of [22,101,202,history.length-1])assert.equal(history[i].components[1].score,shared[i]);
  const cut=market.benchmark.at(-30)!;
  const prefix=Object.fromEntries(Object.entries(feeds).map(([s,f])=>[s,{...f,candles:f.candles.filter(b=>b.time<=cut.time)}]));
  assert.deepEqual((await sentimentSeries(market.benchmark.slice(0,-29),prefix,list,false)).at(-1),history.at(-30));
  assert.equal(history[30].score,null);
  assert.ok(marketLiquidity(market,feeds,false).rows.length>0);
});

test('sentiment and health reject insufficient or broken calendars, open bars and live/demo mixing',async()=>{
  const feeds=universe();
  const index=feeds.VNINDEX.candles;
  const good=marketInternals(feeds,symbols);
  assert.equal(good.breadth[2].n,8);
  feeds.AAA.source='DEMO';
  feeds.BBB.candles.splice(-30,1);
  feeds.CCC.fetchedAt=clock-3600e3;
  feeds.DDD.candles.at(-1)!.volume=0;
  const m=marketInternals(feeds,symbols);
  assert.equal(m.breadth[1].n,4);
  assert.equal(inferCycle(m,index).phase,-1);
  const snapshot=(await sentimentSeries(index,feeds,symbols,false)).at(-1)!;
  assert.equal(snapshot.score,null);
  assert.equal(snapshot.components[3].score,null);
  assert.equal(snapshot.components[4].score,null);
});

test('five equity phases require matching price, breadth and participation and allow abstention',()=>{
  const feeds=universe(),m=marketInternals(feeds,symbols);
  const step=(up:boolean)=>feeds.VNINDEX.candles.map((b,i)=>({...b,close:up?1000+i:1000-i}));
  const strong={...m,index5:2,delta50:6,newHigh20:6,newLow20:1,matured:0,
    breadth:m.breadth.map((b,i)=>({...b,pct:[75,65,60][i]}))};
  assert.equal(inferCycle(strong,step(true)).phase,3);
  assert.equal(inferCycle({...strong,delta50:-5,newLow20:7},step(true)).phase,4);
  const weak={...strong,breadth:m.breadth.map((b,i)=>({...b,pct:[50,32,20][i]}))};
  assert.equal(inferCycle(weak,step(false)).phase,1);
  assert.equal(inferCycle({...weak,newLow20:7,index5:-1},step(false)).phase,0);
  weak.breadth[1].pct=45;
  assert.equal(inferCycle(weak,step(true)).phase,2);
  assert.equal(inferCycle({...weak,delta50:0},step(true)).phase,-1);
  assert.equal(inferCycle({...weak,comparisonN:2},step(true)).phase,-1);
});

test('Hold income reuses disclosed cash on the unadjusted quote, gates the setup and preserves the score',()=>{
  const packet={asOf:session,stamp:clock,rows:[2023,2024,2025,2026,2027].map(year=>({
    code:'AAA',locale:'VN',group:'investorRight',type:'DIVIDEND',dividend:2500,
    disclosureDate:year+'-05-21',effectiveDate:year+'-06-11'}))};
  const quote={date:session,basis:'UNADJUSTED_CLOSE',unit:'VND',price:50000};
  const income=incomeAt(packet,'AAA',quote,session,clock)!;
  assert.equal(income.yieldPct,5);
  assert.equal(income.regular,true);
  assert.equal(incomeAt(packet,'AAA',{...quote,date:'2026-12-10'},session,clock),undefined);
  assert.equal(incomeAt(packet,'AAA',{...quote,basis:'ADJUSTED'},session,clock),undefined);
  assert.equal(incomeAt({...packet,stamp:clock+1},'AAA',quote,session,clock),undefined);
  const bars=series().candles.map(b=>({...b,low:45000,high:55000,close:50000}));
  const tech={price:50000,buyZone:[49500,50490],score:80,reasons:[],holdStructure:holdStructure(bars,false)} as unknown as Pick;
  const e={income,quality:true,valueCeiling:51000,ratio:.9,metric:'pe',multiple:9,reference:10,roe:.2,roa:.04} as HoldEvidence;
  const pick=combinedHoldPick(tech,e);
  assert.ok(pick.incomePlan?.eligible);
  assert.equal(pick.score,combinedHoldPick(tech,{...e,income:undefined}).score);
  for(const gate of [{ratio:1.05},{quality:false},{income:undefined},{income:{...income,regular:false}},{income:{...income,yieldPct:12}}])
    assert.equal(combinedHoldPick(tech,{...e,...gate}).incomePlan?.eligible,false);
  bars.at(-1)!.low=44000;
  for(const gate of [{price:51000},{holdStructure:holdStructure(bars,false)},{holdStructure:holdStructure(bars,true)},{holdStructure:{holding:true,position:80}}])
    assert.equal(combinedHoldPick({...tech,...gate},e).incomePlan?.eligible,false);
});

test('100 volume and 40 RVOL tiles after applying the inclusive 20-session value floor',async()=>{
  const {heatLeaders}=await import('../src/overview/Heat');
  const rows=Array.from({length:130},(_,i)=>{
    const symbol='X'+i;
    const q={symbol,price:10000,volume:130-i,rvol20:130-i,change:0,industry:null,closes:[],sessions:[],
      avgValue20:i===0?null:i<20?4.99e9:5e9};
    return {q,name:symbol,cash:null};
  });
  const volume=heatLeaders(rows,'volume',5e9),rvol=heatLeaders(rows,'rvol',5e9);
  assert.equal(volume.length,100);
  assert.equal(rvol.length,40);
  assert.equal(volume[0].name,'X20');
  assert.equal(rvol.at(-1)?.name,'X59');
  assert.equal(heatLeaders(rows,'volume',null)[0].name,'X0');
});

test('cancelled sentiment work never publishes a partial series and timestamps match on the local trading date',async()=>{
  const feeds=universe(),index=feeds.VNINDEX.candles;
  const controller=new AbortController();
  controller.abort();
  assert.deepEqual(await sentimentSeries(index,feeds,symbols,false,controller.signal),[]);
  const before=await sentimentSeries(index,feeds,symbols,false);
  // Move from midnight UTC to 17:00 UTC of the previous date, still midnight in Vietnam.
  for(const bar of feeds.AAA.candles)bar.time-=7*3600;
  assert.deepEqual(await sentimentSeries(index,feeds,symbols,false),before);
});
