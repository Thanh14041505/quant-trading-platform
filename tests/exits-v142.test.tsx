import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import {defaults} from '../src/model';import {backtestDefaults,simulate,validateBacktest} from '../src/backtest';import type {RuleSignal,DivEvent} from '../src/research';import type {Candle} from '../src/quant/types';import {exitPlanDefaults,exitContext,exitAt,partialQuantity,validateExitPlan} from '../src/exit-engine';import type {ExitPlan} from '../src/exit-engine';import {ExitControls} from '../src/ExitControls';import {ExitReview} from '../src/ExitReview';import {runStrategySymbol,strategyDefaults} from '../src/strategy-lab/backtest';import {simulatePortfolio,portfolioDefaults} from '../src/portfolio/engine';import type {PortfolioSeries} from '../src/portfolio/engine';import {vnDateFromUnix as day} from '../src/quant/dates';
const start=Date.parse('2025-01-01T00:00:00+07:00')/1000;
const bars=(n=100,drift=0):Candle[]=>Array.from({length:n},(_,i)=>({time:start+i*86400,open:100+drift*i,high:101+drift*i,low:99+drift*i,close:100+drift*i,volume:1e6}));
const buy:RuleSignal={ready:true,buy:true,sell:false,anchor:100,stop:90,reason:'SYNTHETIC UNIT'},sell={...buy,buy:false,sell:true};
const thesis:ExitPlan={...exitPlanDefaults(),mode:'THESIS',strongResistance:false};
const cfg=(exitPlan:ExitPlan|undefined=thesis)=>({...backtestDefaults(defaults),capital:1e6,riskPct:10,maxPositionPct:100,minSellSessions:0,cashSettlementSessions:0,buyFee:0,sellFee:0,sellTax:0,slippage:0,stopPct:10,takeProfitPct:15,trailingPct:8,maxHold:2,exitPlan});
test('EXIT-1 validation rejects invalid geometry/settings and partial lots require a real runner',()=>{
 for(const p of [{...thesis,atrPeriod:0},{...thesis,mode:'FAKE'},{...thesis,partialPct:100},{...thesis,partialR:NaN}])assert.throws(()=>validateExitPlan(p as ExitPlan));assert.doesNotThrow(()=>validateExitPlan(undefined));assert.equal(partialQuantity(100,100,{...thesis,partialPct:50}),0);assert.equal(partialQuantity(300,300,{...thesis,partialPct:50}),100);assert.equal(partialQuantity(300,100,{...thesis,partialPct:50}),0);assert.throws(()=>validateBacktest({...cfg(),exitPlan:{...thesis,frame:'H'} as any}));
});
test('thesis runner ignores legacy fixed TP, trailing%, minHold and maxHold cap, can remain open through a large trend',()=>{
 const c=bars(90,2),r=simulate(c,new Map([[25,buy]]),{...cfg(),minHoldBars:500});assert.equal(r.trades.length,0);assert.ok(r.openPosition);assert.ok(r.metrics.netReturnPct>50);assert.equal(r.exitVersion,'EXIT-1');const old=simulate(c,new Map([[25,buy]]),{...cfg(),exitPlan:undefined});assert.equal(old.trades[0].reason,'MAX_HOLD');
});
test('native thesis exit is known at close, fills next open, original hard stop retains priority',()=>{
 const c=bars(60),r=simulate(c,new Map([[25,buy],[40,sell]]),cfg());assert.equal(r.trades[0].exitIndex,41);assert.equal(r.trades[0].exitSignalTime,c[40].time);assert.match(r.trades[0].exitDetail!,/rule vào lệnh|MA/);
 c[29]={...c[29],open:85,low:80,close:84,high:86};const q=simulate(c,new Map([[25,buy],[40,sell]]),cfg());assert.equal(q.trades[0].exit,85);assert.match(q.trades[0].reason,/STOP/);
});
test('time cap is an explicit optional exit; no forced liquidation at dataset end',()=>{
 const c=bars(40),r=simulate(c,new Map([[25,buy]]),cfg({...thesis,timeExit:'CAP'}));assert.equal(r.trades[0].reason,'MAX_HOLD');assert.equal(r.trades[0].holdSessions,2);assert.equal(simulate(c,new Map([[25,buy]]),cfg()).metrics.winRate,null);
});
test('partial exit conserves shares, cash, fees and position-based wins; weighted exit and raw legs remain visible',()=>{
 const c=bars(50);for(let i=28;i<c.length;i++)c[i]={...c[i],open:120,close:120,high:121,low:119};const r=simulate(c,new Map([[25,buy],[40,sell]]),{...cfg({...thesis,partialPct:50}),buyFee:.15,sellFee:.15,sellTax:.1});
 assert.equal(r.exitLegs!.length,2);assert.equal(r.trades.length,1);assert.equal(r.metrics.trades,1);const t=r.trades[0];assert.equal(t.shares,r.exitLegs!.reduce((n,t)=>n+t.shares,0));assert.ok(Math.abs(t.netPnl-r.exitLegs!.reduce((n,t)=>n+t.netPnl,0))<1e-6);assert.ok(Math.abs(r.metrics.endEquity-cfg().capital-t.netPnl)<1e-6);assert.ok(Math.abs(t.grossPnl-t.fees-t.netPnl)<1e-6);assert.equal(r.exitLegs![0].reason,'EXIT_PARTIAL_R');assert.equal(t.partial,false);
});
test('a partial profit with an open runner is not a closed-position win and fees are counted once',()=>{
 const c=bars(40);for(let i=28;i<c.length;i++)c[i]={...c[i],open:120,close:120,high:121,low:119};const r=simulate(c,new Map([[25,buy]]),{...cfg({...thesis,partialPct:50}),buyFee:.1,sellFee:.1});assert.equal(r.exitLegs!.length,1);assert.equal(r.metrics.trades,0);assert.equal(r.metrics.winRate,null);assert.ok(r.openPosition);const leg=r.exitLegs![0],expectedFees=r.openPosition!.entry*(leg.shares+r.openPosition!.shares)*.001+leg.exit*leg.shares*.001;assert.ok(Math.abs(r.metrics.fees-expectedFees)<1e-6);
});
test('stop wins over partial target on an ambiguous candle, and settlement prevents early partial sale',()=>{
 const c=bars(40);c[27]={...c[27],low:80,high:130};const r=simulate(c,new Map([[25,buy]]),cfg({...thesis,partialPct:50}));assert.equal(r.exitLegs!.length,1);assert.notEqual(r.exitLegs![0].reason,'EXIT_PARTIAL_R');const q=bars(40);q[27]={...q[27],open:100,close:110,low:99,high:125};const z=simulate(q,new Map([[25,buy]]),{...cfg({...thesis,partialPct:50}),minSellSessions:3});assert.equal(z.exitLegs!.length,0);assert.equal(z.execution!.PARTIAL_BLOCKED_SETTLEMENT,1);
});
test('Chandelier uses Wilder ATR and only raises the original stop; current high cannot create an earlier same-bar fill',()=>{
 const c=bars(60),plan={...thesis,mode:'ATR' as const,atrPeriod:5,atrMultiple:2};c[30]={...c[30],open:100,close:125,high:130,low:99};c[31]={...c[31],open:95,high:100,low:94,close:99};const r=simulate(c,new Map([[25,buy]]),cfg(plan));assert.equal(r.trades[0].exitIndex,31);assert.equal(r.trades[0].exit,95);const ctx=exitContext(c,defaults),a=exitAt(ctx,29,{family:'MA',frame:'D'},plan,{entry:100,entryIndex:26,signalIndex:25,originalStop:90,stop:99,oscillators:[]});assert.ok(a.stop>=99);assert.ok(a.stop>=90);
});
test('structure excludes today from the floor, and confirmation fills the following open',()=>{
 const c=bars(60),plan={...thesis,mode:'STRUCTURE' as const,swingBars:10};c[32]={...c[32],open:99,close:98,low:97,high:100};const r=simulate(c,new Map([[25,buy]]),cfg(plan));assert.equal(r.trades[0].exitIndex,33);assert.equal(r.trades[0].reason,'EXIT_STRUCTURE');assert.equal(r.trades[0].exitSignalTime,c[32].time);
});
test('opposite divergence uses the entry oscillator and confirmed availability, never the pivot date',()=>{
 const c=bars(80),ctx=exitContext(c,defaults),p=ctx.packs.D.p,j=45;const event={indicator:'MFI',kind:'bear_reg',a:30,b:42,confirmedAt:j,aTime:c[30].time,bTime:c[42].time,confirmationTime:c[j].time,aPrice:100,bPrice:105,oscA:85,oscB:75,frame:'D'} as DivEvent;p.divergences.push(event);
 const state={entry:100,entryIndex:26,signalIndex:25,originalStop:90,stop:90,oscillators:['RSI']},id={smartId:'DIV_RECLAIM',frame:'D' as const};assert.equal(exitAt(ctx,j,id,thesis,state,true).reason,null);assert.equal(exitAt(ctx,j-1,id,thesis,{...state,oscillators:['MFI']},false).reason,null);const r=exitAt(ctx,j,id,thesis,{...state,oscillators:['MFI']},false);assert.equal(r.reason,'EXIT_OPPOSITE_DIV');assert.match(r.detail,/2025-02-15/);
});
test('weekly data only releases at its causal availability, and future mutations do not change exit decisions',()=>{
 const c=bars(120,.15),ctx=exitContext(c,defaults),week=ctx.packs.W,at=week.available[8],plan={...thesis,mode:'ATR' as const,frame:'W' as const,atrPeriod:5};const state={entry:100,entryIndex:10,signalIndex:9,originalStop:90,stop:90,oscillators:[]};const a=exitAt(ctx,at,{family:'MA',frame:'D'},plan,state),altered=c.map((b,i)=>i>at?{...b,open:900,high:1000,low:800,close:950,volume:99e6}:b),q=exitAt(exitContext(altered,defaults),at,{family:'MA',frame:'D'},plan,state);assert.deepEqual(q,a);const before=exitAt(ctx,at-1,{family:'MA',frame:'D'},plan,state);assert.equal(before.stop,90);
});
test('DG exit requires mature strong reactions plus current rejection; touch alone cannot sell',()=>{
 const c=bars(80);for(const b of c)Object.assign(b,{open:95,close:95,low:94.7,high:95.3});for(const i of [45,72,79])Object.assign(c[i],{open:99.8,close:98.8,high:100.2,low:98.6,volume:2e6});const ctx=exitContext(c,defaults),w=ctx.packs.W;w.p.dg65[w.index[79]]=100;const state={entry:90,entryIndex:20,signalIndex:19,originalStop:80,stop:80,oscillators:[]},plan={...thesis,strongResistance:true};assert.equal(exitAt(ctx,79,{family:'MA',frame:'D'},plan,state).reason,'EXIT_STRONG_DG');c[79].close=100.1;c[79].open=99.8;assert.equal(exitAt(ctx,79,{family:'MA',frame:'D'},plan,state).reason,null);
});
test('Strategy Lab exploration preserves all sparse trades without pretending full history is holdout',()=>{
 const x=JSON.parse(fs.readFileSync('docs/entry-audit/provider-sample.json','utf8')),o={...strategyDefaults(defaults),ids:['BASE_CMF' as const],frame:'W' as const,sampleMode:'EXPLORE' as const,config:{...strategyDefaults(defaults).config,exitPlan:thesis},stressCosts:false},r=runStrategySymbol('CEO',x.feeds.CEO,x.feeds.VNINDEX,defaults,o)[0];assert.deepEqual(r.train,r.full);assert.deepEqual(r.test,r.full);assert.equal(r.folds.length,0);assert.ok(r.notes.some(n=>n.includes('KHẢO SÁT TOÀN KỲ')));assert.ok(r.notes.some(n=>n.includes('EXIT-1')));
});
test('portfolio shares the thesis exit and partials while respecting volume/cash and grouping position wins',()=>{
 const c=bars(55);for(let i=28;i<c.length;i++)c[i]={...c[i],open:120,close:120,high:121,low:119};const series:PortfolioSeries={symbol:'UNIT',candles:c,signals:new Map([[day(c[25].time),{...buy,priority:1}],[day(c[40].time),{...sell,priority:1}]]),sector:'UNIT',exchange:'HOSE'},o={...portfolioDefaults(defaults),capital:1e6,riskPct:10,maxTotalRiskPct:20,maxPositionPct:100,maxSectorPct:100,scenario:'BASE' as const,participationPct:5,gapCapPct:20,maxHold:3,minSellSessions:3,cashSettlementSessions:0,exitPlan:{...thesis,partialPct:50}},settings={...defaults,buyFee:0,sellFee:0,sellTax:0,slippage:0};const r=simulatePortfolio([series],c,settings,o);assert.equal(r.trades.length,2);assert.equal(r.completedPositions,1);assert.equal(r.winRate,100);assert.equal(r.trades[0].reason,'EXIT_PARTIAL_R');assert.equal(r.trades[1].exitDate,day(c[41].time));assert.ok(r.equity.every(p=>p.cash>=0));assert.ok(Math.abs(r.equity.at(-1)!.equity-o.capital-r.trades.reduce((n,t)=>n+t.netPnl,0))<1e-6);
});
test('shared controls and review explain inactive fixed TP, entry thesis, confirmation timing and small sample limits',()=>{
 const html=renderToStaticMarkup(<><ExitControls value={thesis} onChange={()=>{}}/><ExitReview trades={[]} legs={[]}/></>);for(const text of ['EXIT-1','Kijun','DIV-STRICT-1','Wilder','Chốt một phần','MFE','không có nghĩa an toàn','Mẫu5'])assert.ok(html.includes(text),text);
});
test('entry oscillator metadata stays attached to the position and drives a later opposite exit',()=>{
 const c=bars(80),ctx=exitContext(c,defaults),j=50;ctx.packs.D.p.divergences.push({indicator:'CMF',kind:'bear_reg',a:30,b:47,confirmedAt:j,aTime:c[30].time,bTime:c[47].time,confirmationTime:c[j].time,aPrice:100,bPrice:105,oscA:.3,oscB:.1,frame:'D'} as DivEvent);const r=simulate(c,new Map([[25,{...buy,oscillator:'CMF'}]]),cfg(),80,defaults,{smartId:'DIV_RECLAIM',frame:'D'});assert.equal(r.trades[0].reason,'EXIT_OPPOSITE_DIV');assert.equal(r.trades[0].exitIndex,51);assert.match(r.trades[0].exitDetail!,/CMF/);
});
test('DG weekly structural exits use W availability and do not veto an entry for Kijun already lost before entry',()=>{
 const c=bars(150),ctx=exitContext(c,defaults),w=ctx.packs.W,j=w.index[120];for(let k=0;k<w.p.kijun.length;k++)w.p.kijun[k]=200;const state={entry:100,entryIndex:100,signalIndex:99,originalStop:90,stop:90,oscillators:[]};const r=exitAt(ctx,w.available[j],{smartId:'DG_W',frame:'D'},thesis,state);assert.equal(r.frame,'W');assert.equal(r.reason,null);
});
test('generic Backtest W/M aggregation shares causal release timing with Strategy/Hold, including holiday-shortened periods',async()=>{
 const {frameGroups}=await import('../src/backtest');const dates=['2025-04-28','2025-04-29','2025-04-30','2025-05-01','2025-05-05','2025-05-06'],c=dates.map(d=>({time:Date.parse(d+'T00:00:00+07:00')/1000,open:100,close:100,high:101,low:99,volume:1e6}));assert.equal(frameGroups(c.slice(0,4),'W').bars.length,0);const full=frameGroups(c,'W');assert.equal(full.bars.length,1);assert.equal(full.ends[0],4);assert.equal(full.bars[0].time,c[3].time);const m=frameGroups(c,'M');assert.equal(m.ends[0],2);assert.equal(m.bars[0].time,c[2].time);
});
test('ATR runner does not inherit a pre-entry price peak as an already earned trailing level',()=>{
 const c=bars(70);for(let i=0;i<25;i++)Object.assign(c[i],{open:190,close:190,high:200,low:180});const ctx=exitContext(c,defaults),plan={...thesis,mode:'ATR' as const},r=exitAt(ctx,26,{family:'MA',frame:'D'},plan,{entry:100,entryIndex:26,signalIndex:25,originalStop:90,stop:90,oscillators:[]});assert.equal(r.reason,null);assert.ok(r.stop<=100);
});
