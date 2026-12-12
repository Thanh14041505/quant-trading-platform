import assert from 'node:assert/strict';
import test from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {defaults,type Feed,type Analysis,type Ticket} from '../src/model';
import {scannerDefaults,freezeDecision,runAccounts,type ScanDecision} from '../src/portfolio/scanner';
import {ScannerPanel} from '../src/portfolio/ScannerPanel';
import {runStudy,defaultOptions} from '../src/validation/study';
import {readFileSync} from 'node:fs';

const dates=Array.from({length:100},(_,i)=>new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10));
function feed():Feed{
 return {source:'VNDirect',priceBasis:'ADJUSTED_OHLC',sessionDate:dates[99],cached:false,
  fetchedAt:Date.parse(dates[99]+'T17:00:00+07:00'),
  candles:dates.map(d=>({time:Date.parse(d)/1000,open:10000,high:10100,low:9900,close:10000,volume:1e6}))};
}
const settings={...defaults,capital:10000000,risk:5,maxPosition:80,buyFee:0,sellFee:0,sellTax:0,slippage:0};
const options={...scannerDefaults,maxPositions:1,maxSectorPct:100,maxTotalRiskPct:10};
function signal(symbol:string,index=5,priority=10):ScanDecision{
 return {symbol,day:dates[index],status:'BUY_NOW',scanner:'BUY_NOW',focus:'WAIT',priority,stop:9500,
  strategy:'BREAKOUT',sell:false,reason:'',ticket:{decision:'BUY_NOW',strategy:'BREAKOUT',regime:'BULL',
   shares:500,riskMultiplier:1,requiredRR:1.3,low:9900,high:10100,tp1:11000}};
}
const snapshot=()=>({AAA:feed(),BBB:feed(),VNINDEX:feed()});
test('Scanner account ranks at close, spends a single budget and respects settlement before TP1',()=>{
 const feeds=snapshot();
 feeds.AAA.candles[6].high=11500;feeds.AAA.candles[9].high=11500;
 const r=runAccounts(feeds,dates,[signal('BBB'),signal('AAA',5,20)],settings,options,{});
 const a=r.accounts[0];
 assert.deepEqual(a.orders.map(x=>[x.symbol,x.shares,x.date]),[['AAA',500,dates[6]],['BBB',0,dates[6]]]);
 assert.equal(a.orders[1].reason,'Đủ số vị thế');
 assert.equal(a.trades[0].exitDate,dates[9]);assert.equal(a.trades[0].reason,'TP1');
 assert.equal(a.equity[9].unsettled,5500000);assert.equal(a.equity[11].cash,10500000);
 assert.equal(a.winRate,100);assert.equal(a.closed,1);
 assert.ok(a.equity.every(e=>e.cash>=0&&e.positions<=1));
 assert.match(renderToStaticMarkup(<ScannerPanel report={r}/>),/Đủ số vị thế/);
});
test('stop precedes TP1, a zero-volume session defers the stop, and no fresh budget is freed by a locked buy',()=>{
 const f=snapshot();
 Object.assign(f.AAA.candles[9],{high:11500,low:9000,volume:0});
 const r=runAccounts(f,dates,[signal('AAA')],settings,options,{}).accounts[0];
 assert.equal(r.trades[0].reason,'STOP');
 assert.equal(r.trades[0].exitDate,dates[11]);
 const g=snapshot();
 Object.assign(g.AAA.candles[9],{high:11500,low:9000});
 const stop=runAccounts(g,dates,[signal('AAA')],settings,options,{}).accounts[0];
 assert.deepEqual([stop.trades[0].exit,stop.trades[0].reason],[9500,'STOP']);
 Object.assign(g.AAA.candles[6],{high:10000,low:10000});
 const a=runAccounts(g,dates,[signal('AAA'),signal('BBB')],settings,options,{}).accounts[1];
 assert.equal(a.fills,0);assert.equal(a.orders[1].reason,'Đủ số vị thế');
});
test('no silent entry outside the frozen range, across a segment or after an ineligible gap',()=>{
 const f=snapshot();f.AAA.candles[6].open=10300;f.AAA.candles[6].high=10400;
 const d=signal('BBB',7);d.ticket!.requiredRR=3;
 const r=runAccounts(f,dates,[signal('AAA'),d,signal('AAA',59),signal('AAA',99)],settings,options,{});
 assert.match(r.accounts[0].orders[0].reason,/ngoài vùng/);
 assert.match(r.accounts[0].orders[1].reason,/R:R/);
 assert.equal(r.accounts[0].pending,1);assert.equal(r.accounts[2].pending,1);
 assert.equal(r.accounts[4].orders.length,0);assert.equal(r.accounts[4].equity[0].cash,settings.capital);
});
test('Focus veto, probe opt-out and target crossing cannot turn into a T+ entry',()=>{
 const a={feed:feed(),decision:'PROBE',ticket:{...signal('AAA').ticket,sl:9500,tp2:null,maxBuyPrice:10050} as Ticket,
  row:{symbol:'AAA',status:'OK',consensus:{signal:'BUY'},regime:'BULL'},score:70,playbooks:[],reason:'Chờ'} as unknown as Analysis;
 const probe=freezeDecision(a,undefined,options,settings);
 assert.equal(probe.ticket?.high,10050);assert.equal(probe.ticket?.riskMultiplier,.5);
 assert.equal(freezeDecision(a,undefined,{...options,includeProbes:false},settings).ticket,undefined);
 assert.equal(freezeDecision(a,{status:'WAIT',gates:[]},{...options,source:'TPLUS'},settings).ticket,undefined);
 a.ticket!.state='TARGET_PASSED';
 assert.equal(freezeDecision(a,undefined,options,settings).ticket,undefined);
});
test('daily study logs every eligible cutoff without modifying early decisions after a future shock',()=>{
 const {VNINDEX,KDH}=JSON.parse(readFileSync(new URL('./fixtures/review-prices-2026-10-23.json',import.meta.url),'utf8')).feeds;
 const input={feeds:{VNINDEX,KDH},settings:defaults,sectors:{},options:{...defaultOptions,sessions:100,stride:1,lookback:250,allowUnverified:true}};
 const first=runStudy(input);
 const last=KDH.candles.at(-1);last.close*=2;last.high*=2;
 const next=runStudy(input);
 assert.ok(first.portfolio!.decisions.length>90);
 assert.deepEqual(first.portfolio!.decisions.slice(0,-1),next.portfolio!.decisions.slice(0,-1));
 assert.equal(first.portfolio!.accounts.length,8);
 assert.deepEqual(first.portfolio!.accounts[2],next.portfolio!.accounts[2]);
 assert.ok(first.phases&&first.regimeSignals.length);
});

test('manual board metadata stays scoped, partial and free from duplicate overrides',async()=>{
 const {scannerLabels}=await import('../src/portfolio/scanner-labels');
 assert.deepEqual(scannerLabels('AAA,hose,Thép; BBB,,Thép\nCCC,HNX',['AAA','BBB','CCC']),
  {sectors:{AAA:'Thép',BBB:'Thép'},exchanges:{AAA:'HOSE',CCC:'HNX'}});
 assert.throws(()=>scannerLabels('AAA,HOSE;AAA,HNX',['AAA']),/trùng/);
 assert.throws(()=>scannerLabels('BBB,HNX',['AAA']),/rổ/);
 assert.throws(()=>scannerLabels('AAA,TEST',['AAA']),/không hợp lệ/);
});
