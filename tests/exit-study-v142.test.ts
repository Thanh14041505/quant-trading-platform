import {test} from 'node:test';import assert from 'node:assert/strict';import {pairedExitStudy} from '../src/exit-study';import {backtestDefaults} from '../src/backtest';import {defaults} from '../src/model';import type {RuleSignal} from '../src/research';import {vnDateFromUnix as day} from '../src/quant/dates';
const c=Array.from({length:70},(_,i)=>({time:Date.parse('2025-01-01')/1000+i*86400,open:100+i,close:100+i,high:101+i,low:99+i,volume:1e6})),buy:RuleSignal={ready:true,buy:true,sell:false,anchor:120,stop:110,reason:'SYNTHETIC UNIT'},cfg={...backtestDefaults(defaults),capital:1e6,riskPct:10,maxPositionPct:100,maxHold:2};
test('paired exit experiment freezes the same entry and shares for all six policies without selecting a winner',()=>{
 const r=pairedExitStudy(c,new Map([[25,buy],[50,{...buy,buy:false,sell:true}]]),cfg,defaults,{family:'MA',frame:'D'});assert.equal(r.used,1);assert.equal(r.rows.length,6);assert.equal(new Set(r.rows.map(x=>JSON.stringify([x.entryDate,x.entry,x.shares]))).size,1);assert.ok(r.notes.some(n=>n.includes('Không cộng thành return danh mục')));assert.ok(r.rows.some(x=>x.variant.includes('TP15')&&x.reason==='MAX_HOLD'));assert.ok(r.rows.every(x=>Number.isFinite(x.returnOnInitialCost)));
});
test('entry at the final selected day has no executable following open and is not manufactured',()=>{
 const r=pairedExitStudy(c,new Map([[25,buy],[69,buy]]),{...cfg,end:day(c[69].time)},defaults,{family:'MA',frame:'D'});assert.equal(r.rawEntries,1);assert.equal(r.used,1);
});
