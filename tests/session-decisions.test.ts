import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,type Feed} from '../src/model';
import type {Pick,RecommendReport} from '../src/recommend/engine';
import {overviewMarket,type Quote} from '../src/overview/market';
import {changes,snapshot} from '../src/overview/SessionChanges';
import {checkPin} from '../src/overview/Pins';
import {exitSessions,positions,sizeOrder} from '../src/overview/risk';
import {pairRanks,summarize,comparePairs} from '../src/signal-events/rank-study';
import type {ForwardSignal} from '../src/signal-events/forward';
import type {Liquidity} from '../src/overview/impact';
import {cashCoverage,incomeCoverage} from '../src/hold/income-coverage.mjs';
import {dividendRead} from '../src/hold/dividends.mjs';
import {macroAt,mergeMacro} from '../src/cycle/monitor.mjs';
import {recentPhases} from '../src/desk/CycleHistory';
import {marketInternals} from '../src/desk/market-health';
import {inferCycle} from '../src/desk/cycle';
import {demoSeries} from '../src/quant/demo-data';

const q={symbol:'AAA',price:10000,industry:'Thép',avgValue20:5e9} as Quote;
const scope=['AAA','BBB','CCC','DDD','EEE','FFF'];
const session='2026-12-11',clock=Date.parse(session+'T16:30:00+07:00');
const feeds:Record<string,Feed>=Object.fromEntries([...scope,'VNINDEX'].map(s=>[s,{
  fetchedAt:clock,sessionDate:session,source:'fixture',cached:false,candles:demoSeries(s,259,clock),
}]));

test('exit rounds up, handles a liquidity shock, missing values and zero participation',()=>{
  assert.equal(exitSessions(300e6,5e9,2),3);
  assert.equal(exitSessions(300e6,2.5e9,2),6);
  assert.equal(exitSessions(301e6,5e9,2),4);
  for(const value of [0,NaN,-1,101])assert.equal(exitSessions(1e6,5e9,value),null);
  assert.equal(exitSessions(1e6,null,2),null);
});

test('size obeys observed holdings, lot size, ticket cap, probe and fees',()=>{
  const s={...defaults,capital:100e6,risk:1,maxPosition:25};
  const quotes=[q,{...q,symbol:'BBB'}];
  const p={price:q.price,stop:9000} as Pick;
  const order=(text:string,probe=false,cap?:number)=>sizeOrder(p,q,s,positions(text,quotes),probe,1,40,cap);
  assert.equal(order('BBB,4000')?.shares,0);
  assert.equal(order('AAA,2500')?.shares,0);
  assert.equal(order('BBB,100\nBBB,50'),undefined);
  assert.equal(order('BAD,10'),undefined);
  assert.equal(order('',false,300)?.shares,300);
  const full=order('')!,probe=order('',true)!;
  assert.ok(full.shares>probe.shares&&probe.loss<=5e5&&full.loss<=1e6);
  assert.ok(full.stress>full.loss&&full.shares%100===0);
});

test('rank study preserves the thirteenth candidate, missed trades use zero and unresolved pairs wait',()=>{
  const tickets=Array.from({length:13},(_,i)=>({score:100-i,symbol:'S'+i} as ForwardSignal));
  const liquidity={ratio:.7,rows:[{symbol:'S12',downRank:20,upRank:90,change:1,rvol:2,adtv:6e9}]} as Liquidity;
  const ranks=pairRanks(tickets,liquidity);
  assert.deepEqual(ranks.baseline.map(t=>t.symbol),['S0','S1']);
  assert.deepEqual(ranks.adjusted.map(t=>t.symbol),['S12','S0']);
  assert.equal(comparePairs([{...ranks,session,id:'test',observedAt:clock,ratio:.7}],()=>({state:'MISSING'})).complete,0);
  assert.deepEqual(summarize([{state:'NO_FILL'},{state:'CLOSED',netPct:-4,barrier:'SL',entry:1,exit:1,held:4,deferred:true}]),
    {complete:2,closed:1,fill:50,net:-2,worst:-4,deferred:1});
});

test('session comparisons use the same configuration and track actual transitions',()=>{
  const market=overviewMarket(feeds,scope,{},false);
  const report={watch:[],tplusExecution:new Map([['AAA',{status:'PROBE',reason:'Giữ nền'}]])} as unknown as RecommendReport;
  const a=snapshot(report,market,scope,defaults);
  assert.equal(a.id,snapshot(report,market,[...scope].reverse(),defaults).id);
  assert.notEqual(a.id,snapshot(report,market,scope,{...defaults,risk:3.5}).id);
  assert.equal(changes(a,a,report).length,0);
  assert.equal(changes({...a,states:{AAA:'WAIT'}},a,report)[0].detail,'Giữ nền');
});

test('pins only trigger after pinning, on a zone crossing or newly published cash event',()=>{
  const pin={id:'1',symbol:'AAA',kind:'zone' as const,day:'2026-12-10',zone:[9000,11000] as [number,number],stop:8500};
  const quote={...q,sessions:[{close:12000},{close:10000,volume:20,low:9900}]} as Quote;
  assert.ok(checkPin(pin,quote,session));
  assert.ok(checkPin({...pin,kind:'test'},quote,session));
  assert.equal(checkPin(pin,quote,pin.day),undefined);
  assert.equal(checkPin({...pin,kind:'cash'},quote,session,'2026-12-12'),undefined);
  assert.ok(checkPin({...pin,kind:'cash'},quote,session,session));
});

test('macro revisions keep prior releases and reject conflicting duplicate dates',()=>{
  const a={series:'cpi',period:'2026-10-31',availableOn:'2026-11-05',value:3,source:'NSO'};
  const b={...a,availableOn:'2026-11-10',value:4};
  const rows=mergeMacro([a],[b]);
  assert.equal(macroAt(rows,'2026-11-06').series.cpi.b.value,3);
  assert.equal(macroAt(rows,session).series.cpi.b.value,4);
  assert.equal(mergeMacro(rows,[b]).length,2);
  assert.throws(()=>mergeMacro(rows,[{...a,value:5}]));
});

test('special dividends and missing free cash flow are distinct from regular distributions',()=>{
  const events=[2023,2024,2025,2026].map(year=>({effectiveDate:year+'-07-01',disclosureDate:year+'-06-01',code:'AAA',
    dividend:1000,note:year>=2025?'Cổ tức đặc biệt':'',locale:'VN',type:'DIVIDEND',group:'investorRight'}));
  const d=dividendRead(events,'AAA',undefined,session);
  assert.equal(d.special12,1000);
  assert.equal(d.recurring,false);
  const bundle={statementForm:'BANK',fiscalDetails:{date:'2026-09-30',values:{npl:.01,eps:900}}};
  assert.equal(incomeCoverage(bundle,d,{}).caution,true);
  assert.match(incomeCoverage(bundle,d,{}).text,/Nợ xấu 1.0%/);
  assert.equal(cashCoverage('2023,200,50,100\n2024,200,50,100\n2025,200,50,100',2026),1.5);
  assert.equal(cashCoverage('2023,200,50,100',2026),null);
});

test('history agrees with the latest live calculation, includes 60 sessions and honors cancellation',async()=>{
  const params={feeds,scope,demo:false};
  const controller=new AbortController();
  const rows=await recentPhases(params,controller.signal);
  assert.equal(rows.length,60);
  const m=marketInternals(feeds,scope);
  assert.equal(rows.at(-1)?.phase,inferCycle(m,feeds.VNINDEX.candles).phase);
  controller.abort();
  assert.deepEqual(await recentPhases(params,controller.signal),[]);
});

test('sector participation distinguishes one dominant gainer from broad leadership on the same volume shift',()=>{
  const membership=Object.fromEntries(scope.map((symbol,i)=>[symbol,{id:i<3?'a':'b',name:i<3?'A':'B'}]));
  function read(gains:number[]){
    const data=structuredClone(feeds);
    for(const [symbol,feed] of Object.entries(data)){
      const index=scope.indexOf(symbol);
      for(const [i,b] of feed.candles.entries()){
        const gain=gains[index]??0;
        const close=10000*(i===258?1+gain:1);
        const turnover=index>=0&&index<3&&i>=254?2e9:1e9;
        Object.assign(b,{open:close,high:close,low:close,close,volume:turnover/close});
      }
    }
    return marketInternals(data,scope,membership).sectors.find(g=>g.name==='A')!;
  }
  const concentrated=read([.1,.01,.01]);
  assert.ok(Number(concentrated.deltaShare)>0);
  assert.equal(concentrated.label,'Tập trung · AAA');
  assert.equal(read([.06,.06,.06]).label,'Lan tỏa');
});

test('an unresolved slot holds back the entire comparison and contributes no fictitious zero',()=>{
  const [a,b,c]=['A','B','C'].map(symbol=>({symbol} as ForwardSignal));
  const pair={session,id:'id',observedAt:clock,ratio:.71,baseline:[a,b],adjusted:[a,c]};
  const result=comparePairs([pair],t=>t.symbol==='C'?{state:'LOCKED'}:{state:'NO_FILL'});
  assert.equal(result.complete,0);
  assert.equal(result.locked,1);
  assert.equal(result.baseline.net,null);
  assert.equal(result.adjusted.net,null);
  const scored=comparePairs([pair],t=>t.symbol==='C'?{state:'CLOSED',entry:10,exit:11,held:5,barrier:'TIME',netPct:9,deferred:false}:{state:'NO_FILL'});
  assert.equal(scored.changed,1);
  assert.equal(scored.baseline.net,0);
  assert.equal(scored.adjusted.net,4.5);
});
