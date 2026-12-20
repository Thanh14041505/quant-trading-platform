import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {defaults,type Feed} from '../src/model';
import {studyPolicySeries,type PolicySeriesInput,type ReplaySession} from '../src/decision/policy-series';
import {historicalFeed} from '../src/validation/study';
import {replayClock} from '../src/replay/engine';
import {studyPolicy} from '../src/decision/policy-study';
import {policySeriesCsv} from '../src/decision/policy-series-csv';
import {portfolioDefaults,simulatePortfolio,type FrozenEntry,type PortfolioSeries} from '../src/portfolio/engine';
import {reserveResearchOrders,type ResearchExecution} from '../src/portfolio/research-reservations';
import {tradingCosts} from '../src/trading-costs';
import {vnDateFromUnix as day} from '../src/quant/dates';

const settings={...defaults,bars:800 as const};
const costless={...settings,buyFee:0,sellFee:0,sellTax:0,slippage:0};
const ticket:FrozenEntry={low:9900,high:10000,tp1:11000,shares:300,riskMultiplier:1,requiredRR:1,
 decision:'BUY_NOW',strategy:'Boundary fixture',regime:'SIDEWAYS'};
const signal=(id:string,t=ticket)=>({ready:true,buy:true,sell:false,reason:t.strategy,anchor:null,
 stop:9500,ticket:t,priority:t.decision==='BUY_NOW'?1:0,decisionId:id});
const series=(symbol:string):PortfolioSeries=>({symbol,candles:[],signals:new Map(),exchange:'HOSE',sector:'INDUSTRY'});
const prices=(date:string,open:number,high=open+100,low=open-100,close=open,volume=100000)=>({
 time:Date.parse(date+'T12:00:00+07:00')/1000,open,high,low,close,volume,
});
const dates=['2026-01-12','2026-01-13','2026-01-14','2026-01-15','2026-01-16','2026-01-19','2026-01-20','2026-01-21'];
const index=dates.map(d=>prices(d,1500));
const options={...portfolioDefaults(costless),capital:100e6,maxPositions:6,riskPct:6,maxTotalRiskPct:8,
 maxPositionPct:100,maxSectorPct:100,scenario:'BASE' as const};
const research=(gross:number):ResearchExecution=>({grossByDate:new Map(dates.map(d=>[d,gross])),exclusions:new Map(),jumps:new Map()});

test('gross includes close holdings and prior reservations, and READY outranks an earlier PROBE',()=>{
 const held={...series('HELD'),sector:'FINANCE'},ready=series('ZZZ'),probe=series('AAA');
 const d=dates[0];
 ready.signals.set(d,signal('ready',{...ticket,shares:200}));
 probe.signals.set(d,signal('probe',{...ticket,decision:'PROBE'}));
 const lot={symbol:held.symbol,shares:2200,mark:10000,stop:9500,cost:22e6,exitPending:false};
 const allocate=(assets:PortfolioSeries[],cash:number)=>reserveResearchOrders(d,assets,[lot],cash,100e6,25,options,
  tradingCosts(costless),()=>false,new Map()).orders;
 const orders=allocate([probe,held,ready],78e6);
 assert.deepEqual(orders.map(r=>[r.symbol,r.shares,r.notional]),[['ZZZ',200,2e6],['AAA',100,1e6]]);
 assert.deepEqual(allocate([ready,probe,held],78e6),orders);
 assert.deepEqual(allocate([ready,probe,held],1e6).map(r=>r.shares),[100,0]);
});

test('frozen close reservation fills D+1, waits through T+3 floor and cannot use unsettled cash',()=>{
 const stock=series('AAA'),other=series('BBB');
 stock.candles=[
  prices(dates[0],10000),prices(dates[1],10000),prices(dates[2],10000,11100,9900,10500),
  prices(dates[3],10000,10100,9400,9500),prices(dates[4],8840,8840,8840,8840),
  prices(dates[5],8900),prices(dates[6],9000),prices(dates[7],9100),
 ];
 other.candles=dates.map(d=>prices(d,10000));
 stock.signals.set(dates[0],signal('first'));
 other.signals.set(dates[5],signal('after-sale'));
 const result=simulatePortfolio([other,stock],index,costless,{...options,capital:1e6},undefined,research(100));
 assert.equal(result.research?.reservations[0].date,dates[0]);
 assert.equal(result.orders?.[0].date,dates[1]);
 assert.equal(result.orders?.[0].shares,100);
 assert.deepEqual(result.trades.map(t=>[t.reason,t.exitDate,t.exit,t.shares]),[['STOP',dates[5],8900,100]]);
 assert.equal(result.equity[5].cash,0);
 assert.equal(result.equity[5].unsettled,890000);
 assert.equal(result.equity[6].cash,0);
 assert.equal(result.equity[7].cash,890000);
 assert.match(result.research!.reservations[1].reason,/tiền khả dụng/);
 assert.equal(result.netReturnPct.toFixed(1),'-11.0');
});

test('zero volume and unverified board cannot produce fills, and same-bar stop takes priority',()=>{
 const s=series('AAA');
 s.candles=dates.map(d=>prices(d,10000));
 s.candles[1]=prices(dates[1],10000,10100,9900,10000,0);
 s.signals.set(dates[0],signal('no-volume'));
 const run=()=>simulatePortfolio([s],index,costless,options,undefined,research(100));
 assert.equal(run().orders?.[0].shares,0);
 s.exchange=undefined;
 assert.match(run().research!.reservations[0].reason,/Thiếu sàn/);
 s.exchange='HOSE';
 s.candles[1]=prices(dates[1],10000);
 s.candles[4]=prices(dates[4],9400,11100,9300,10000);
 assert.deepEqual(run().trades.map(t=>[t.reason,t.exitDate,t.exit]),[['STOP',dates[4],9400]]);
 const flagged=simulatePortfolio([s],index,costless,options,undefined,
  {...research(100),jumps:new Map([['AAA',new Set([dates[4]])]])});
 assert.deepEqual(flagged.research?.censored,['AAA']);
 assert.deepEqual(flagged.research?.days[4].missingMarks,['AAA']);
 assert.equal(flagged.trades.length,0);
});

test('opening marks can reduce a reserved order without reallocating cash or increasing gross room',()=>{
 const a=series('AAA'),b=series('BBB');
 a.candles=dates.map((d,i)=>prices(d,i<2?10000:10500,undefined,undefined,undefined,1e6));
 b.candles=dates.map(d=>prices(d,10000,undefined,undefined,undefined,1e6));
 a.signals.set(dates[0],signal('first',{...ticket,shares:2200}));
 b.signals.set(dates[1],signal('second'));
 const result=simulatePortfolio([b,a],index,costless,options,undefined,research(25));
 assert.equal(result.research!.reservations[1].shares,300);
 assert.equal(result.orders?.[1].shares,200);
 assert.equal(result.equity[2].positions,2);
 assert.ok(result.research!.days[2].gross<=result.equity[2].equity*.25);
});

const provider=JSON.parse(readFileSync(new URL('../docs/entry-audit/provider-sample.json',import.meta.url),'utf8')).feeds as Record<string,Feed>;
const knownFrom='2026-10-22',knownTo='2026-10-23';

test('range replay preserves missing rows, canonical tickets and status on actual price prefixes',()=>{
 const feeds={ACB:provider.ACB,VNINDEX:provider.VNINDEX};
 const input:PolicySeriesInput={archive:{feeds,scope:['SSI','ACB']},settings,
  range:{from:knownFrom,to:knownTo,capital:100e6,economics:'ADJUSTED_RECONSTRUCTED'}};
 const progress:number[]=[];
 const completed=new Map<string,ReplaySession>();
 const report=studyPolicySeries(input,(done,total)=>{assert.equal(total,2);progress.push(done);},
  {completed,save:session=>{completed.set(session.date,JSON.parse(JSON.stringify(session)));}});
 assert.deepEqual(progress,[1,2]);
 assert.ok(report.blockedEconomics);
 assert.ok(report.variants.every(v=>v.accounts.length===0));
 assert.equal(report.sessions[0].coverage,1);
 const cut={ACB:historicalFeed(feeds.ACB,knownFrom,800)!,VNINDEX:historicalFeed(feeds.VNINDEX,knownFrom,800)!};
 const single=studyPolicy({feeds:cut,scope:['ACB','SSI'],settings:{...settings,capital:100e6},mode:'live',
  clock:replayClock(knownFrom),membership:{},participants:[]});
 const actual=report.sessions[0].variants[0].rows;
 assert.deepEqual(actual.map(({decisionId,rawTicket,finalTicket,candidates,group,confirmed,order,...r})=>r),single.variants[0].rows);
 assert.equal(actual[1].status,'UNKNOWN');
 assert.equal(actual[1].issued,false);
 assert.equal(new Set(report.sessions[0].variants.flatMap(v=>v.rows.map(r=>r.decisionId))).size,12);
 assert.equal(policySeriesCsv(report).trim().split('\n').length,25);
 const changed=Object.fromEntries(Object.entries(feeds).map(([symbol,f])=>[symbol,{...f,
  candles:f.candles.map(b=>day(b.time)>knownTo?{...b,volume:b.volume*2}:b)}]));
 completed.delete(knownTo);
 const written:string[]=[];
 const again=studyPolicySeries({...input,archive:{...input.archive,scope:['ACB','SSI'],feeds:changed}},
  undefined,{completed,save:session=>{written.push(session.date);}});
 assert.deepEqual(again,report);
 assert.deepEqual(written,[knownTo]);
});

test('rejects demo archives, duplicate calendar days and invalid research dates',()=>{
 const base:PolicySeriesInput={archive:{feeds:{VNINDEX:provider.VNINDEX,ACB:provider.ACB}},settings,
  range:{from:knownFrom,to:knownTo,capital:100e6,economics:'SIGNALS_ONLY'}};
 assert.throws(()=>studyPolicySeries({...base,range:{...base.range,from:'2026-02-31'}}),/khoảng ngày/);
 assert.throws(()=>studyPolicySeries({...base,archive:{feeds:{...base.archive.feeds,ACB:{...provider.ACB,source:'DEMO'}}}}),/Demo/);
 const bad={...provider.VNINDEX,candles:[provider.VNINDEX.candles[0],...provider.VNINDEX.candles]};
 assert.throws(()=>studyPolicySeries({...base,archive:{feeds:{...base.archive.feeds,VNINDEX:bad}}}),/lịch VNINDEX/);
});
