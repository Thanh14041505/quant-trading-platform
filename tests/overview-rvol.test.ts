import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {Feed,Analysis} from '../src/model';
import {overviewMarket,volumeLeaders} from '../src/overview/market';
import {cachedParticipants,holdMetrics} from '../src/overview/evidence';
import {scanSummary} from '../src/overview/signals';
import {marketCarpet} from '../src/market-map/market-carpet';
import {flowAt} from '../src/money-flow/engine';
import {vnDateFromUnix} from '../src/quant/dates';

const day='2026-12-11',now=Date.parse(day+'T16:15:00+07:00');
function feed(volume=100):Feed {
  return {source:'VNDirect',cached:false,fetchedAt:now,sessionDate:day,
    candles:Array.from({length:22},(_,i)=>({time:Date.parse(day)/1000-(21-i)*86400,
      open:20,high:21,low:19,close:20,volume:i===21?volume:i===0?99999:100}))};
}
const market=(feeds:Record<string,Feed>)=>overviewMarket(feeds,Object.keys(feeds),{},false);

test('RVOL20 excludes today and the 21st prior volume, ranks raw ratios, breaks ties, separates no trade',()=>{
  const {quotes}=market({VNINDEX:feed(),BBB:feed(200),AAA:feed(200),CCC:feed(70),DDD:feed(69),EEE:feed(0),FFF:feed(199.99)});
  assert.deepEqual(volumeLeaders(quotes,'all').map(q=>q.symbol),['AAA','BBB','FFF','CCC','DDD','EEE']);
  assert.deepEqual(volumeLeaders(quotes,'spike').map(q=>q.rvol20),[2,2]);
  assert.deepEqual(volumeLeaders(quotes,'dry').map(q=>q.rvol20),[.69,.7]);
  assert.equal(quotes[0].symbol,'BBB');
});

test('unavailable or misaligned history never counts as a spike and does not hide an ordinary one-day quote',()=>{
  const feeds={VNINDEX:feed(),SHORT:feed(),ZERO:feed(),BAD:feed(),NEG:feed(),GAP:feed(),OVERFLOW:feed()};
  feeds.SHORT.candles=feeds.SHORT.candles.slice(-20);
  feeds.ZERO.candles.slice(1,-1).forEach(b=>b.volume=0);
  feeds.BAD.candles[2].volume=NaN;
  feeds.NEG.candles[1].volume=-1;
  feeds.GAP.candles.splice(5,1);
  feeds.OVERFLOW.candles[3].volume=feeds.OVERFLOW.candles[4].volume=Number.MAX_VALUE;
  const {quotes}=market(feeds);
  assert.equal(quotes.length,6);
  assert.ok(quotes.every(q=>q.rvol20===null));
  assert.equal(volumeLeaders(quotes,'all').length,0);
  assert.equal(market({VNINDEX:feeds.SHORT,A:feed()}).quotes[0].rvol20,null);
});

test('before 16h the open bar cannot influence the ratio or rank',()=>{
  const feeds={VNINDEX:feed(),A:feed(1e9)};
  for(const f of Object.values(feeds)){
    f.fetchedAt-=3600000;
    f.candles[0].volume=100;
  }
  const result=market(feeds);
  assert.equal(result.asOf,'2026-12-10');
  assert.equal(result.quotes[0].rvol20,1);
  assert.equal(volumeLeaders(result.quotes,'spike').length,0);
});

test('historical price replay agrees with T+ Market Map and Money Flow at each closed prefix',()=>{
  const fixture=JSON.parse(readFileSync('tests/fixtures/review-prices-2026-10-23.json','utf8')).feeds as Record<string,Feed>;
  let checked=0;
  for(const offset of [20,5,1,0]){
    const feeds=Object.fromEntries(Object.entries(fixture).map(([symbol,f])=>{
      const candles=f.candles.slice(-160,offset?-offset:undefined);
      const sessionDate=vnDateFromUnix(candles.at(-1)!.time);
      return [symbol,{...f,candles,sessionDate,fetchedAt:Date.parse(sessionDate+'T16:01:00+07:00')}];
    }));
    const result=market(feeds);
    const carpet=marketCarpet(feeds,Object.keys(feeds),{},1,'live');
    const stocks=carpet.groups.flatMap(g=>g.stocks);
    for(const q of volumeLeaders(result.quotes,'all')){
      const bars=feeds[q.symbol].candles;
      const basis=bars.slice(-21,-1).reduce((sum,b)=>sum+b.volume,0);
      assert.ok(Math.abs(q.rvol20-q.volume*20/basis)<1e-10);
      assert.equal(q.rvol20,stocks.find(s=>s.symbol===q.symbol)?.volumeRatio);
      assert.equal(q.rvol20,flowAt(bars,result.benchmark,20,'SHORT').rvol);
      checked++;
    }
  }
  assert.ok(checked>=16);
});

test('dated Hold cache protects releases and dates prior multiples separately',()=>{
  const bundle={symbol:'AAA',fetchedAt:now,ratios:{pe:{value:11,date:day},pb:{value:1,date:'2026-12-10'},
    roe:{date:'2026-09-30',value:.17,publicationDate:'2026-12-12'}}};
  assert.deepEqual(holdMetrics(bundle,'AAA',day,now),{symbol:'AAA',roe:null,pe:{date:day,value:11},pb:{date:'2026-12-10',value:1}});
  assert.equal(holdMetrics(bundle,'AAA',day,now-1),null);
  assert.equal(holdMetrics(bundle,'AAA','2026-12-10',now),null);
  assert.equal(holdMetrics(bundle,'BBB',day,now),null);
  assert.equal(holdMetrics(bundle,'AAA','2026-12-12',now+86400000)?.roe,.17);
});

test('actor totals disclose partial coverage, ignore new sessions and late publication by side',()=>{
  const result=cachedParticipants([
    {date:day,symbol:'AAA',f:100,p:-50,pSource:{source:'fixture',publishedAt:now+86400000}},
    {date:day,symbol:'BBB',f:null,p:0},
    {date:'2026-12-12',symbol:'AAA',f:1e9,p:-1e9},
  ],['AAA','BBB'],feed().candles,day)!;
  assert.equal(result.scope.windows[1].foreign.net,null);
  assert.equal(result.scope.windows[1].foreign.observedNet,100);
  assert.equal(result.scope.windows[1].proprietary.observedNet,0);
  assert.equal(result.windows[1].rankings.foreign.buyers[0].symbol,'AAA');
  assert.equal(result.windows[5].rankings.foreign.currentEligible,0);
});

test('summary uses final shared execution, skips stale studies and obsolete worker results',()=>{
  const feeds={VNINDEX:feed(),AAA:feed(),BBB:feed()};
  const {quotes}=market(feeds);
  const analyses=['AAA','BBB'].map(symbol=>({row:{symbol,status:'OK'},feed:symbol==='AAA'?feeds.AAA:feed(),
    strength:{score:80,asOf:day},moneyFlow:{reads:{D20:{ready:true,cmf:.8,asOf:feeds.AAA.candles.at(-2)!.time}}}} as Analysis));
  const result=scanSummary({analyses,execution:new Map([['AAA',{status:'BLOCKED',scannerStatus:'READY',gates:[]}],
    ['BBB',{status:'READY',gates:[]}]])},feeds,quotes,day);
  assert.equal(result.counts.BLOCKED,1);
  assert.equal(result.counts.READY,0);
  assert.deepEqual(result.flow,[]);
  assert.deepEqual(result.strength,[{symbol:'AAA',value:80}]);
});
