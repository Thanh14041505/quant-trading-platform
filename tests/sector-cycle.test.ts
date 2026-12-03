import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveSector,sectorSignal,peerReference,fiscalComparison,policies} from '../src/cycle/sector.mjs';
import {evaluate,periods} from '../src/cycle/simulation.mjs';
import {examplePack} from '../src/cycle/example.mjs';
import {METRICS} from '../src/hold/catalog.mjs';
import {sectorHistory} from '../src/hold/client.mjs';
import observed from '../docs/examples/sector-finfo-2026-06.json';

test('sector-specific fields are sourced, units agree and missing reports remain unscored',()=>{
 for(const p of policies)for(const key of [...p.momentum,...p.rules.map(r=>r.field)])assert.ok(key in METRICS,key);
 const bank=resolveSector('MBB'),tech=resolveSector('','Phần mềm'),steel=resolveSector('HPG','Vật liệu xây dựng');
 assert.equal(sectorSignal(tech,32,{roe:.2,roic:.12,profitGrowth:.1,revenueGrowth:.05}).state,'Accumulation candidate');
 assert.equal(sectorSignal(steel,32,{margin:.05,debtEquity:.9,profitGrowth:.1,ebitdaGrowth:.2}).state,'Fair value');
 assert.equal(steel?.id,'steel');assert.equal(tech?.metric,'pe');assert.equal(resolveSector('XYZ','Chưa rõ'),null);
 const f={roe:.17,roa:.015,nim:.03,npl:.03,llr:.8,profitGrowth:.12};
 assert.equal(sectorSignal(bank,18,f).state,'Accumulation candidate');
 assert.equal(sectorSignal(bank,18,{...f,npl:.031}).state,'Cheap but risky');
 assert.equal(sectorSignal(tech,18,f).state,'Thiếu dữ liệu');
 for(const row of observed)assert.notEqual(sectorSignal(resolveSector(row.symbol),18,row.values).state,'Thiếu dữ liệu');
});
test('new test windows and date of first usable observation are causal',()=>{
 const pack=examplePack(),bars=pack.bars.filter(b=>b.date>='2021-01-01');
 const run=evaluate({...pack,bars},{years:3,period:'2021 → nay'});
 assert.ok(run.firstEligible!>'2023-11-01');assert.ok(run.orders.every(o=>o.signal>=run.firstEligible!));
 assert.equal(run.first,bars[0].date);assert.ok(!Object.hasOwn(periods,'2008'));
 const blocked=evaluate({...pack,reports:pack.reports.map(r=>({...r,npl:.05}))},{years:1});
 assert.equal(blocked.orders.length,0);assert.ok(blocked.eligible>0);
 const missing=evaluate({...pack,reports:pack.reports.map(r=>({...r,nim:null}))},{years:1});
 assert.equal(missing.ret,null);assert.equal(missing.firstEligible,null);
});
test('peer comparisons exclude issuer and other industries and require three peers',()=>{
 const bank=resolveSector('MBB'),tech=resolveSector('FPT');
 const peers=[['MBB',1,bank],['ACB',2,bank],['VCB',3,bank],['CTG',5,bank],['FPT',99,tech]].map(([symbol,pb,profile])=>({profile,key:'pb',row:{symbol,val:{pb}}}));
 assert.equal(peerReference(peers,peers[0]).median,3);assert.equal(peerReference(peers.slice(0,3),peers[0]).median,null);
});
test('quarterly median excludes current date, mismatched definitions and other YTD seasons',()=>{
 const rows=Array.from({length:5},(_,i)=>({date:(2020+i)+'-09-30',values:{cfoSales:i===4?.99:i/100},codes:{cfoSales:'A'}}));
 rows.push({date:'2024-06-30',values:{cfoSales:12},codes:{cfoSales:'A'}});
 assert.equal(fiscalComparison(rows,'cfoSales',3).median,.02);
 rows[1].codes.cfoSales='B';assert.equal(fiscalComparison(rows,'cfoSales',3).median,null);
});
test('financial history handles conflicts, fallback and study boundary',async()=>{
 const rawFetch=globalThis.fetch;
 globalThis.fetch=async input=>{
  const url=new URL(String(input),'http://localhost'),key=url.searchParams.get('metric')!;
  const ratioCode=METRICS[key as keyof typeof METRICS][0];
  const data=['2019-09-30','2020-06-30','2025-12-31'].map(reportDate=>({code:'ZZZ',ratioCode,reportDate,value:key==='roe4'?.09:.12}));
  if(key==='roe')data.splice(1,1);
  if(key==='npl')data.push({...data[2],value:.9});
  return Response.json({schema:1,data,complete:true,source:'fixture'});
 };
 try{
  const result=await sectorHistory('ZZZ',resolveSector('MBB'),{});
  assert.equal(result.rows.length,2);assert.equal(result.rows[1].values.roe,.09);
  assert.equal(result.rows[0].values.roe,.12);assert.equal(result.rows[0].values.npl,undefined);assert.ok(result.issues.length);
 }finally{globalThis.fetch=rawFetch;}
});
