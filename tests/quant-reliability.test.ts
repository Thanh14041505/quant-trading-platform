import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,type Feed} from '../src/model';
import type {Candle} from '../src/quant/types';
import {computeFeatures,snapshotAt} from '../src/quant/indicators';
import {detectRegime,regimeHistory,classifyRegime,volatilityPercentile} from '../src/quant/regime';
import {volumeProfile,detectVsa,vsaLimit} from '../src/quant/smart-money';
import {overviewMarket} from '../src/overview/market';
import {vnDateFromUnix as day} from '../src/quant/dates';
import {liquidity20,liquidityFloor} from '../src/liquidity';
import {metricValue} from '../src/hold/engine.mjs';
import {fiscalAvailability} from '../src/hold/publication.mjs';
import {combinedHoldPick,type Pick,type HoldEvidence} from '../src/recommend/engine';
import {TPLUS_WEIGHTS,ACCUMULATE_WEIGHTS,HOLD_WEIGHTS,weightsOk} from '../src/recommend/config';
import {evidenceChecklist,type Playbook,netRewardRisk} from '../src/execution';
import {rrFrom,DEFAULT_COSTS,longTradeEconomics,maxEntryAtNetRR} from '../src/trading-costs';
import {holdRewardRisk} from '../src/hold/reward-risk.mjs';
import {rankedComparisons} from '../src/backtest-ranking';
import {sortBulk} from '../src/bulk-backtest';
import {rankStrategies} from '../src/strategy-lab/backtest';
import {settleTicket,type ForwardSignal} from '../src/signal-events/forward';

const candle=(i:number,close=20000):Candle=>({time:1704099600+i*86400,open:close,high:close+100,low:close-100,close,volume:1e6});
const candles=(n:number)=>Array.from({length:n},(_,i)=>candle(i));
function feed(c:Candle[]):Feed{
 const sessionDate=day(c.at(-1)!.time);
 return {source:'VNDirect',sessionDate,cached:false,candles:c,fetchedAt:Date.parse(sessionDate+'T16:15:00+07:00')};
}

test('all three selectors ignore even unreadable holdout fields, in both sort directions',()=>{
 const rows=[1,2,3].map(n=>{
  const metrics={trades:30,netReturnPct:n};
  return {symbol:'S'+n,id:'S'+n,family:'S'+n,qualified:true,train:{...metrics,metrics},
    get test(){throw Error('selection touched holdout');}};
 });
 for (const desc of [true,false]) {
  const best=desc?'S3':'S1';
  const ranked=rankedComparisons(rows as any,'netReturnPct',desc);
  assert.equal(ranked[0].family,best);assert.equal(ranked[0].rank,1);
  assert.equal(sortBulk(rows as any,'netReturnPct',desc)[0].symbol,best);
 }
 assert.equal(rankStrategies(rows as any,'netReturnPct')[0].symbol,'S3');
});

test('96 independent zero-drift walks, select on train only, net holdout expectancy near negative costs',t=>{
 // Synthetic benchmark solely for a statistical null test. Walk in whole 100 VND ticks.
 let sum=0, count=0;
 for(let seed=1;seed<=96;seed++){
  let x=seed;
  const next=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x>=2**31?100:-100;};
  const walk=()=>Array.from({length:120},()=>{
   let price=100000;
   const bars=Array.from({length:5},(_,i)=>{
    const open=price;price+=next();
    return {...candle(i,price),open,low:Math.min(price,open),high:Math.max(price,open)};
   });
   const out=settleTicket({low:99000,high:101000,close:100000,stop:95000,target:105000,
    costs:DEFAULT_COSTS,minSellSessions:3} as ForwardSignal,bars,5);
   assert.ok(out.state==='CLOSED'&&out.barrier==='TIME');
   return out.netPct;
  });
  const rows=Array.from({length:6},(_,j)=>{
   const train=walk(),returns=walk();
   return {family:String(j),qualified:true,train:{metrics:{expectancy:train.reduce((a,b)=>a+b,0)/train.length}},returns};
  });
  const best=Number(rankedComparisons(rows as any,'expectancy')[0].family);
  for(const r of rows[best].returns){sum+=r;count++;}
 }
 t.diagnostic('Mean holdout net percent '+(sum/count).toFixed(4)+' over '+count+' tickets');
 assert.ok(sum/count<0&&Math.abs(sum/count+.6)<.09);
});

test('factor trace has no constant Hold bonus and no second CMF, RS20, Focus or execution weight',()=>{
 for(const w of [TPLUS_WEIGHTS,ACCUMULATE_WEIGHTS,HOLD_WEIGHTS])assert.ok(weightsOk(w));
 assert.deepEqual(Object.keys(TPLUS_WEIGHTS),['strength','pattern']);
 assert.deepEqual(ACCUMULATE_WEIGHTS,{base:.30,nearSupport:.25,dryUp:.20,structure:.15,flow:.10});
 const picks=[.9,1,1.05].map((ratio,i)=>combinedHoldPick({score:60+10*i,price:20000,reasons:[],buyZone:null} as unknown as Pick,
  {ratio,metric:'pe',multiple:10*ratio,reference:10,roe:.2,roa:.04,quality:true} as HoldEvidence));
 assert.equal(picks[0].factors.length,2);
 picks[0].factors.forEach((_,i)=>assert.ok(new Set(picks.map(p=>p.factors[i].points)).size>1));
});

test('evidence checklist separates context and reserves 100 for actionable decisions',()=>{
 const p={decision:'WAIT_PRICE',evidence:[{role:'lead',ok:true},{role:'confirm',ok:true},{role:'context',ok:false}]} as Playbook;
 assert.deepEqual(evidenceChecklist(p),{passed:2,total:2,score:99,actionable:false});
 for(const decision of ['BUY_NOW','PROBE'] as const)assert.equal(evidenceChecklist({...p,decision}).score,100);
 p.evidence[1].ok=false;
 assert.equal(evidenceChecklist(p).score,50);
});

test('market chronology, insufficient CMF, hysteresis and separate volatility/breadth dimensions',()=>{
 const c=Array.from({length:340},(_,i)=>candle(i,20000+Math.round(1500*Math.sin(i/13)+250*Math.sin(i))));
 const f=computeFeatures(c),history=regimeHistory(c);
 assert.ok(history.slice(0,200).every(r=>r==='UNKNOWN'));
 for(let i=199;i<c.length;i++)assert.equal(detectRegime(c.slice(0,i+1)).regime,history[i]);
 const changes=(xs:string[])=>xs.filter((r,i)=>i>0&&r!==xs[i-1]).length;
 const raw=c.map((_,i)=>classifyRegime(snapshotAt(f,i)).regime);
 assert.ok(changes(history)<=changes(raw));
 assert.equal(detectRegime(c.map(b=>({...b,volume:0}))).regime,'UNKNOWN');
 assert.equal(volatilityPercentile(c.slice(0,38)),null);
 assert.equal(volatilityPercentile(c)?.n,252);
 const m=overviewMarket({VNINDEX:feed(c),AAA:feed(c.map((b,i)=>candle(i,20000+i))),BBB:feed(c.slice(0,-1))},['AAA','BBB','CCC'],{},false);
 assert.deepEqual(m.breadth50,{above:1,covered:1});assert.equal(m.requested,3);
});

test('stable POC within a tick with ±1 bar, SPRING needs prior low sweep, no limit-day VSA',()=>{
 const c=candles(91);
 const p=(n:number)=>volumeProfile(computeFeatures(c.slice(0,n))).poc;
 assert.ok(Math.abs(p(89)-p(90))<=50&&Math.abs(p(91)-p(90))<=50);
 const read=(last:Candle,priorLow=19900)=>computeFeatures([...c.slice(0,89),{...c[89],low:priorLow},last]);
 const spring={...c[90],low:19500,volume:3e6};
 assert.equal(detectVsa(read(spring),90),'SPRING');
 assert.notEqual(detectVsa(read(spring,19400),90),'SPRING');
 for(const close of [18600,21400]){
  const f=read({...candle(90,close),volume:5e6,low:close-900});
  assert.equal(vsaLimit(f,90),close>20000?'CEILING':'FLOOR');
  assert.equal(detectVsa(f,90),'NONE');
 }
});

test('one matched window, duplicate/missing/future observations force the whole estimate',()=>{
 const bars=candles(20),f=feed(bars);
 f.activity={source:'VNDirect stock_prices',fetchedAt:f.fetchedAt,rows:bars.map(b=>({date:day(b.time),matchedValue:4e9}))} as Feed['activity'];
 assert.deepEqual(liquidity20(f,bars,f.fetchedAt),{avgValue20:4e9,valueBasis:'MATCHED'});
 for(const now of [f.fetchedAt-1,0])assert.deepEqual(liquidity20(f,bars,now),{avgValue20:2e10,valueBasis:'ESTIMATED'});
 f.activity!.rows.push(f.activity!.rows[0]);
 assert.equal(liquidity20(f,bars,f.fetchedAt).valueBasis,'ESTIMATED');
 f.activity!.rows.splice(18);
 assert.equal(liquidity20(f,bars,f.fetchedAt).valueBasis,'ESTIMATED');
 assert.equal(liquidity20(f,bars.slice(1),f.fetchedAt).avgValue20,null);
 assert.equal(liquidityFloor('entry',7e9),7e9);
 assert.ok(liquidityFloor('entry')>liquidityFloor('shortlist'));
});

test('identical net R:R for Scanner, execution and W/M Hold with percentage fees on slipped notional',()=>{
 const e=20000,sl=19000,tp=23000,s={...defaults,buyFee:.2,sellFee:.3,sellTax:.1,slippage:.15};
 const buy=e*1.0015*1.002,sell=.9985*.996;
 const expected=(tp*sell-buy)/(buy-sl*sell);
 const hold=holdRewardRisk({price:e,asOf:'2026-10-23'},{support:{value:e},resistance:{value:tp},invalidation:sl},
  {priceBasis:'ADJUSTED_OHLC',unit:'VND',candles:[candle(0,e)]},s);
 for(const rr of [rrFrom(e,sl,tp,s),netRewardRisk(e,sl,tp,s),hold.net])assert.ok(Math.abs(rr!-expected)<1e-10);
 assert.ok(Math.abs(maxEntryAtNetRR(sl,tp,expected,s)-e)<1e-7);
 assert.equal(longTradeEconomics(e,sl,tp,{...s,buyFee:-1}),null);
 assert.equal(longTradeEconomics(e,e,tp,s),null);
});

test('fiscal values stay hidden to publication date or 60 calendar days, malformed releases fail closed',()=>{
 const date='2026-06-30';
 const read=(asOf:string,publicationDate?:string)=>metricValue({ratios:{roe:{value:.18,date,publicationDate}}},'roe',asOf);
 assert.equal(fiscalAvailability({date}),'2026-08-29');
 assert.equal(read('2026-08-28'),null);assert.equal(read('2026-08-29'),.18);
 assert.equal(read('2026-07-15','2026-07-16'),null);assert.equal(read('2026-07-16','2026-07-16'),.18);
 assert.equal(read('2026-09-01','2026-09-02'),null);
 for(const d of ['2026-06-15','2026-06-31',''])assert.equal(read('2026-09-01',d),null);
});
