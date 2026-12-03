import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,demoFeeds} from '../src/model';
import {backtestDefaults,simulate,frameGroups,backtest,runBacktest,validateBacktest,wilsonLower} from '../src/backtest';
import {detectOscillatorDivergences,prepareFrame,ruleAt,buildResearch} from '../src/research';
import type {RuleSignal} from '../src/research';
import type {Candle} from '../src/quant/types';
const bar=(i:number,open=100,high=101,low=99,close=100,volume=1000000):Candle=>({time:1704099600+i*86400,open,high,low,close,volume});
const buy:RuleSignal={ready:true,buy:true,sell:false,reason:'test',anchor:100,stop:90};
const sell:RuleSignal={...buy,buy:false,sell:true};
const config=()=>({...backtestDefaults(defaults),capital:1000000,maxPositionPct:100,riskPct:10,stopPct:10,takeProfitPct:20,trailingPct:0,buyFee:0,sellFee:0,sellTax:0,slippage:0,minSellSessions:0,cashSettlementSessions:0});
test('close signals fill at next open; taxes and fees reconcile with cash NAV',()=>{
 const c=[bar(0),bar(1,102,104,101,103),bar(2,106,107,105,106)];
 const r=simulate(c,new Map([[0,buy],[1,sell]]),{...config(),buyFee:.15,sellFee:.15,sellTax:.1,slippage:.1});
 const t=r.trades[0];assert.equal(t.entryTime,c[1].time);assert.equal(t.exitTime,c[2].time);assert.equal(t.entry,102*1.001);assert.equal(t.exit,106*.999);assert.equal(t.shares%100,0);assert.ok(t.fees>0);assert.ok(Math.abs(r.metrics.endEquity-1000000-t.netPnl)<1e-6);assert.ok(Math.abs(t.grossPnl-t.fees-t.netPnl)<1e-6);
});
test('simultaneous stop and target takes stop first; gap stop uses actual worse open',()=>{
 const r=simulate([bar(0),bar(1),bar(2,100,125,85,100)],new Map([[0,buy]]),config());assert.equal(r.trades[0].exit,90);assert.equal(r.trades[0].reason,'STOP_FIRST');
 const gap=simulate([bar(0),bar(1),bar(2,80,90,75,85)],new Map([[0,buy]]),config());assert.equal(gap.trades[0].exit,80);
});
test('settlement blocks early exit; deferred stop exits at first eligible daily open',()=>{
 const r=simulate([bar(0),bar(1),bar(2,90,95,80,90),bar(3,85,90,80,85),bar(4,82,88,80,85)],new Map([[0,buy]]),{...config(),minSellSessions:3});
 assert.equal(r.trades[0].exitIndex,4);assert.equal(r.trades[0].exit,82);assert.equal(r.metrics.blockedBySettlement,1);
});
test('zero-volume sessions cannot fill exit and no forced end-of-window liquidation',()=>{
 const r=simulate([bar(0),bar(1),bar(2,80,80,80,80,0),bar(3,75,80,70,78)],new Map([[0,buy]]),config());assert.equal(r.trades[0].exitIndex,3);assert.equal(r.trades[0].exit,75);
 const open=simulate([bar(0),bar(1),bar(2)],new Map([[0,buy]]),config());assert.equal(open.trades.length,0);assert.ok(open.openPosition);assert.equal(open.metrics.winRate,null);
});
test('entry sizing uses prior volume and settled cash; sold receivable remains in equity',()=>{
 const c=Array.from({length:8},(_,i)=>bar(i));c[0].volume=1000;
 const r=simulate(c,new Map([[0,buy],[1,sell],[2,buy],[5,buy]]),{...config(),participationPct:10,cashSettlementSessions:3});assert.equal(r.trades[0].shares,100);assert.equal(r.equity[2].equity,1000000);assert.ok(r.equity.every(p=>p.cash>=-1e-6));
 const cash=simulate(c,new Map([[0,buy],[1,sell],[2,buy]]),{...config(),cashSettlementSessions:3});assert.equal(cash.metrics.skipped,1);
});
test('trailing update cannot retroactively stop a position on the same bar that raises the peak',()=>{
 const r=simulate([bar(0),bar(1),bar(2,100,115,99,112),bar(3,110,111,100,103)],new Map([[0,buy]]),{...config(),takeProfitPct:0,trailingPct:10});assert.equal(r.trades[0].exitIndex,3);assert.equal(r.trades[0].exit,103.5);
});
test('W/M signal groups drop incomplete final bucket and map to last actual daily session',()=>{
 const c=Array.from({length:40},(_,i)=>bar(i));for(const f of ['W','M'] as const){const g=frameGroups(c,f);assert.ok(g.ends.at(-1)!<=c.length-1);for(let i=0;i<g.bars.length;i++)assert.ok(g.bars[i].time<=c[g.ends[i]].time);}
});
test('divergence cannot be published before right-hand pivot confirmation; events prefix stable',()=>{
 const c=Array.from({length:40},(_,i)=>bar(i,100,105,98+Math.sin(i),100));c[8]={...c[8],low:90};c[20]={...c[20],low:85};const osc=c.map((_,i)=>i===8?20:i===20?30:50);
 const events=detectOscillatorDivergences(c,osc,'RSI','D');assert.ok(events.some(e=>e.kind==='bull_reg'&&e.b===20&&e.confirmedAt===23));assert.equal(detectOscillatorDivergences(c.slice(0,23),osc.slice(0,23),'RSI','D').some(e=>e.b===20),false);assert.deepEqual(events.filter(e=>e.confirmedAt<30),detectOscillatorDivergences(c.slice(0,30),osc.slice(0,30),'RSI','D'));
});
test('historical strategy reads are prefix stable, MA set and DG day explicit',()=>{
 const c=demoFeeds(['FPT'],400).FPT.candles,full=prepareFrame(c,'D',defaults),prefix=prepareFrame(c.slice(0,251),'D',defaults);
 for(const family of ['MA','ICHIMOKU','RSI','MACD','MFI','CMF','WYCKOFF','SMC','CONFLUENCE','BB'] as const)assert.deepEqual(ruleAt(full,250,family,defaults),ruleAt(prefix,250,family,defaults));
 const r=buildResearch(c,defaults);assert.ok(r.frames.D.levels.some(l=>l.label==='DG65 D'));assert.deepEqual(r.frames.D.levels.filter(l=>l.kind==='MA').map(l=>l.label),['MA9 D','MA20 D','MA50 D','MA200 D']);
});
test('zero-trade strategies still rank but never fabricate win rate',()=>{
 const c=Array.from({length:180},(_,i)=>bar(i));const r=runBacktest(c,{...config(),minTrades:20},defaults,true);assert.equal(r.comparisons.length,10);assert.ok(r.comparisons.every(x=>x.rank!==null&&!x.qualified));assert.equal(r.selected.metrics.winRate,null);assert.equal(wilsonLower(0,0),null);assert.ok(wilsonLower(10,10)!<100);
});
test('long-only result, monthly returns compound to NAV; invalid params rejected',()=>{
 const c=demoFeeds(['FPT'],800).FPT.candles;const r=backtest(c,{...config(),family:'MA'},defaults);assert.ok(r.trades.every(t=>t.shares>0&&t.entry>0&&t.exit>0&&t.tp!>t.entry));const compound=r.monthly.reduce((x,m)=>x*(1+m.returnPct/100),1);assert.ok(Math.abs(compound-r.metrics.endEquity/config().capital)<1e-8);assert.throws(()=>validateBacktest({...config(),start:'2026-02-30'}));assert.throws(()=>validateBacktest({...config(),stopPct:NaN}));
});

test('VN midnight sessions group by local calendar consistently in chart and backtest',async()=>{
 const {resample}=await import('../src/quant/indicators');const make=(date:string)=>({...bar(0),time:Date.parse(date+'T00:00:00+07:00')/1000});
 const c=[make('2026-01-30'),make('2026-02-02'),make('2026-02-27'),make('2026-03-02')];
 assert.equal(resample(c,'month').length,3);assert.equal(resample(c,'week').length,4);
 assert.ok(frameGroups(c,'M').bars.every(b=>resample(c,'month').some(x=>x.time===b.time)));assert.ok(frameGroups(c,'W').bars.every(b=>resample(c,'week').some(x=>x.time===b.time))); 
});
test('reported OCB source fixture runs on D/W/M with finite equity and long-only fills',async()=>{
 const fs=await import('node:fs/promises');const data=JSON.parse(await fs.readFile(new URL('./fixtures/ocb-2026-10-23.json',import.meta.url),'utf8'));
 const c:Candle[]=data.OCB.map(([time,open,high,low,close,volume]:number[])=>({time,open,high,low,close,volume}));
 for(const frame of ['D','W','M'] as const){const r=backtest(c,{...backtestDefaults(defaults),frame,family:'MA'},defaults);assert.ok(r.equity.length>1000);assert.ok(r.equity.every(e=>Number.isFinite(e.equity)&&e.equity>=0));assert.ok(r.trades.every(t=>t.shares>0&&t.shares%100===0&&t.exitIndex>=t.entryIndex+3&&t.tp!>t.entry));}
});

test('execution diagnosis records independent cash, risk and liquidity constraints without inventing fills',()=>{const c=[bar(0,2000,2010,1990,2000,100),bar(1,2000,2010,1990,2000),bar(2,2000,2010,1990,2000)];const r=simulate(c,new Map([[0,buy]]),{...config(),capital:100000,riskPct:.01,participationPct:1});assert.equal(r.execution?.BUY_QUEUED,1);assert.equal(r.execution?.CASH_LT_LOT,1);assert.equal(r.execution?.RISK_LT_LOT,1);assert.equal(r.execution?.LIQUIDITY_LT_LOT,1);assert.equal(r.execution?.BUY_FILLED,undefined);assert.equal(r.metrics.skipped,1);assert.equal(r.trades.length,0);});
