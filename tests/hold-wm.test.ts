import test from 'node:test';
import assert from 'node:assert/strict';
import {closedFrameSeries,holdFrameAnalysis,holdTechnicalSignals,HOLD_FAMILIES,holdPlan} from '../src/hold/technical.mjs';
import {fundamentalScore,valuation,sectorBoard,technicalHold} from '../src/hold/engine.mjs';
import {simulate,backtestDefaults} from '../src/backtest';
import {defaults} from '../src/model';
import {syncFundamentals} from '../src/hold/client.mjs';
import {METRICS,today} from '../src/hold/catalog.mjs';
import {holdRewardRisk} from '../src/hold/reward-risk.mjs';
function candles(n=2000){const rows:import('../src/quant/types').Candle[]=[];let t=Date.parse('2014-01-01T07:00:00+07:00')/1000;while(rows.length<n){const dow=new Date(t*1000).getUTCDay();if(dow!==0&&dow!==6){const i=rows.length,p=10000+i*8+1000*Math.sin(i/35);rows.push({time:t,open:p*.998,high:p*1.015,low:p*.985,close:p,volume:1e6*(1+.2*Math.cos(i/5))});}t+=86400;}return rows;}
test('weekly/monthly signal history is prefix stable for every Hold family',()=>{
 const c=candles(1300),end=1103;
 for(const frame of ['W','M'])for(const family of HOLD_FAMILIES){
  const full=holdTechnicalSignals(c,{frame,family}).signals,prefix=holdTechnicalSignals(c.slice(0,end+1),{frame,family}).signals;
  for(const [at,signal] of full)if(at<=end)assert.deepEqual(prefix.get(at),signal,`${frame} ${family} index ${at}`);
 }
});
test('holiday-shortened week is released only after next-period evidence; unfinished month excluded',()=>{
 const times=['2025-04-28','2025-04-29','2025-05-05','2025-05-06'];
 const c=times.map(day=>({time:Date.parse(day+'T07:00:00+07:00')/1000,open:100,high:101,low:99,close:100,volume:1000}));
 assert.equal(closedFrameSeries(c.slice(0,2),'W').bars.length,0);
 assert.deepEqual(closedFrameSeries(c,'W').available,[2]);
 assert.deepEqual(closedFrameSeries(c,'M').available,[2]);
});
test('Hold weekly and monthly lens keeps a saved intraday period unfinished',()=>{
 const days=['2024-07-31','2024-08-23','2024-08-26','2024-08-29','2024-08-30'];
 const bars=days.map(day=>({time:Date.parse(day+'T07:00:00+07:00')/1000,open:100,high:105,low:99,close:104,volume:100}));
 const captured=Date.parse('2024-08-30T14:00:00+07:00'),afterClose=Date.parse('2024-08-30T16:30:00+07:00');
 const reading=technicalHold({candles:bars,fetchedAt:captured},undefined,null,'2024-08-30');
 assert.equal(reading.frames?.W.asOf,'2024-08-23');
 assert.equal(reading.frames?.M.asOf,'2024-07-31');
 assert.equal(reading.frames?.W.pending,true);
 assert.equal(reading.frames?.M.pending,true);
 const closed=holdFrameAnalysis(bars,{},afterClose);
 assert.equal(closed.frames.W.asOf,'2024-08-30');
 assert.equal(closed.frames.M.asOf,'2024-08-30');
 assert.equal(closed.frames.W.pending,false);
});
test('partial history preserves missing monthly DG129 and separate W/M technical lenses',()=>{
 const a=holdFrameAnalysis(candles(1000));assert.ok(a.frames.W.bars>150);assert.ok(a.frames.M.bars<65);
 assert.ok(!a.frames.M.levels.some((l:any)=>l.label==='DG129'));
 assert.equal(a.frames.W.signals.length,10);assert.equal(a.frames.M.signals.length,10);
 assert.ok(a.coverage<=100);assert.ok(a.frames.W.terms.some((t:any)=>t[0].startsWith('SMC')));
});
test('six-metric fundamental score ignores debt, CFO, growth and unknown business form',()=>{
 const ratios:any=Object.fromEntries(Object.entries({pe:10,pb:1,eps:2000,bvps:20000,roe:.18,roa:.06}).map(([k,v])=>[k,{value:v,date:'2026-10-23',publicationDate:'2026-10-23'}]));
 const b={symbol:'AAA',ratios},v=valuation(b,[],'2026-10-25'),a=fundamentalScore(b,v,'UNKNOWN','2026-10-25');
 assert.equal(a.score,60);assert.equal(a.coverage,60);assert.equal(a.items.length,6);
 const changed={...b,ratios:{...ratios,debtEquity:{value:999,date:'2026-10-23'},cfo:{value:-1e12,date:'2026-10-23'},epsGrowth:{value:-.99,date:'2026-10-23'}}};
 assert.deepEqual(fundamentalScore(changed,v,'UNKNOWN','2026-10-25'),a);
});
test('sector technical W/M remains strong despite negative short-term returns; no valuation dependency',()=>{
 const records:any[]=Array.from({length:3},(_,i)=>({symbol:'A'+i,industry:{id:'A',name:'A'},bundle:{ratios:{}},val:{pe:null,pb:null},fund:{score:null},tech:{asOf:'2026-10-23',score:70,returns:{5:-5,20:-3,60:8},frames:{W:{score:80,above20:true,accumulating:true},M:{score:60,above20:true,accumulating:false}}}}));
 const g=sectorBoard(records,'2026-10-25')[0];assert.equal(g.periods[20].value,-3);assert.equal(g.score,73);assert.equal(g.trends.W.accumulating,3);assert.equal(g.scoreCoverage,100);
 const partial=structuredClone(records);partial[0].tech.frames.M.score=null;assert.equal(sectorBoard(partial,'2026-10-25')[0].score,null);
});
test('Hold W/M strategies execute next daily open and retain only technical inputs',()=>{
 const c=candles(2000),{signals,frameBars}=holdTechnicalSignals(c,{frame:'W',family:'MA'}),cfg={...backtestDefaults(defaults),frame:'W' as const,family:'MA' as const,holdMonths:6,stopPct:12,takeProfitPct:0,maxHold:3000};
 const result=simulate(c,signals,cfg,frameBars);assert.ok(result.signalCount>0);
 for(const t of result.trades){const at=c.findIndex(b=>b.time===t.signalTime);assert.equal(t.entryIndex,at+1);assert.ok(t.shares>0);}
});
test('Hold plan rejects chased supports and never invents breakout when no overhead level exists',()=>{
 const p=holdPlan({frames:{W:{levels:[{frame:'W',label:'MA9',value:80}],signals:[]},M:{levels:[],signals:[]}}},100)!;
 assert.match(p.pullback,/Chưa có hỗ trợ/);assert.match(p.breakout,/Chưa có cản/);assert.equal(holdPlan({},0),null);
});
test('Hold R:R uses closed-period support, first overhead level and normal costs on one price basis',()=>{
 const current=10000,asOf='2026-11-20';
 const tech={price:current,asOf,frames:{W:{signals:[],levels:[
  {frame:'W',label:'Kijun',value:current,role:'SUPPORT'},
  {frame:'W',label:'MA20',value:10020,role:'RESISTANCE'},
  {frame:'W',label:'Swing high',value:12000,role:'RESISTANCE'},
 ]},M:{signals:[],levels:[{frame:'M',label:'MA9',value:9999,role:'RESISTANCE'}]}}};
 const plan=holdPlan(tech,current),feed={priceBasis:'ADJUSTED_OHLC',unit:'VND',candles:[{close:current}]};
 const read=holdRewardRisk(tech,plan,feed,{...defaults,buyFee:.15,sellFee:.15,sellTax:.1,slippage:.1});
 assert.equal(read.support?.label,'Kijun');assert.equal(read.target,10020);assert.equal(read.stop,9800);assert.equal(read.gross,.1);
 assert.ok(read.net!=null&&read.net<0);
 assert.match(holdRewardRisk(tech,plan,{...feed,priceBasis:'INDEX_RAW'},defaults).reason??'',/OHLCV Hold/);
 assert.match(holdRewardRisk(tech,plan,{...feed,candles:[{close:9990}]},defaults).reason??'',/giá D1 hợp lệ/);
 assert.match(holdRewardRisk(tech,{...plan,resistance:undefined},feed,defaults).reason??'',/Chưa có cản/);
});
test('normal Hold sync requests exactly six metrics and never statements/models/fiscal catalog',async()=>{
 const original=globalThis.fetch,calls:URL[]=[],symbol='HOLD1';
 globalThis.fetch=async(input:any)=>{const u=new URL(String(input),'http://localhost');calls.push(u);const action=u.searchParams.get('action'),key=u.searchParams.get('metric') as keyof typeof METRICS;
  const data=action==='ratios'?[{code:symbol,ratioCode:METRICS[key][0],reportDate:today(),value:1}]:action==='quote'?[{code:symbol,date:today(),close:10}]:[{code:symbol,vnName:'Test company'}];
  return new Response(JSON.stringify({schema:1,data,complete:true,fetchedAt:Date.now(),expiresAt:Date.now()+60000,rejected:0}));
 };
 try{const result=await syncFundamentals([symbol],{},{});assert.equal(calls.length,8);assert.deepEqual(calls.filter(u=>u.searchParams.get('action')==='ratios').map(u=>u.searchParams.get('metric')).sort(),['bvps','eps','pb','pe','roa','roe']);assert.ok(calls.every(u=>!u.searchParams.has('date')));assert.equal(Object.keys(result[symbol].ratios).length,6);}finally{globalThis.fetch=original;}
});

test('Hold Wyckoff separates short history, absent range and Spring with positive flow',async()=>{
 const {holdWyckoff}=await import('../src/hold/technical.mjs');
 const series=Array.from({length:45},(_,i)=>{
  const mid=100+8*Math.cos(i*Math.PI/5);
  return {time:1000+i,open:mid,close:mid+.6,high:mid+1,low:mid-1,volume:100};
 });
 assert.equal(holdWyckoff(series.slice(0,15)).eligible,null);
 assert.equal(holdWyckoff(series.map((b,i)=>({...b,high:102+i,low:100+i,close:101+i}))).eligible,false);
 series.push({time:1045,open:92,low:88,high:95,close:94,volume:100});
 const read=holdWyckoff(series);
 assert.equal(read.event,'SPRING_CANDIDATE');
 assert.equal(read.phase,'ACCUMULATION_CANDIDATE');
 assert.equal(read.eligible,true);
});
