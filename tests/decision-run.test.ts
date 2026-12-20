import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {analyze,defaults,type Feed} from '../src/model';
import {prepareSignals,buildRecommendations,recommendationTicket,scannerDecision} from '../src/recommend/engine';
import {scanSnapshot} from '../src/decision/snapshot';
import {buildDecisionRun,decisionFunnel,classifyOpportunity} from '../src/decision/record';
import {buildBuyAudit} from '../src/recommend/buy-audit';
import {buildSessionOpportunities} from '../src/recommend/session-opportunities';
import {opportunityRows} from '../src/desk/opportunities';
import {makeLongTicket,type BuyGate} from '../src/execution';
import {captureForward} from '../src/signal-events/forward';
import {universe} from '../src/alpha/universe';
import {createAnalysisPipeline} from '../src/analysis-pipeline';

const fixture=JSON.parse(readFileSync(new URL('./fixtures/review-prices-2026-10-23.json',import.meta.url),'utf8'));
const feeds=fixture.feeds as Record<string,Feed>,scope=Object.keys(feeds).filter(s=>s!=='VNINDEX');
const clock=Date.parse(fixture.capturedAt)+60_000;
const settings={...defaults,bars:1000 as const};
const analyses=scope.map(s=>analyze(s,feeds[s],feeds.VNINDEX,settings,false,false,clock));
const u=universe(feeds,scope,{},[],clock,settings.alphaExposure);
const signals=prepareSignals(analyses,feeds,settings,'live',clock,u);
const snapshot=scanSnapshot(feeds,scope,settings,'live',clock);
const run=buildDecisionRun(snapshot,analyses,signals.tplusExecution,settings,signals.focusBySymbol);

test('real captured prices: canonical record matches Scanner, recommendation, audit, Desk and session opportunities',()=>{
 const original=JSON.stringify(analyses.map(a=>[a.decision,a.ticket,a.playbooks]));
 const report=buildRecommendations(analyses,feeds,settings,{},'live',{},clock,undefined,signals,scope);
 const audit=buildBuyAudit({scope,analyses,feeds,settings,quoteErrors:{},analysisErrors:{},recommendation:signals.tplusExecution,decisionRun:run});
 const bySymbol=new Map(run.records.map(r=>[r.symbol,r]));
 const queue=buildSessionOpportunities(analyses,new Map(),{},signals.tplusExecution,bySymbol);
 const desk=opportunityRows(analyses,run.records);
 const funnel=decisionFunnel(run.records);
 assert.equal(run.records.length,scope.length);
 assert.equal(Object.values(funnel.first).reduce((a,b)=>a+b,0),scope.length);
 assert.equal(audit.ready,funnel.ready);assert.equal(audit.probe,funnel.probe);
 assert.equal(queue.buy,funnel.ready);assert.equal(queue.probe,funnel.probe);
 for(const a of analyses){
  const symbol=a.row.symbol,x=signals.tplusExecution.get(symbol)!,record=bySymbol.get(symbol)!;
  assert.equal(record.rawStatus,a.decision);
  assert.equal(record.finalStatus,x.status);
  assert.equal(record.source,x.source);
  assert.deepEqual(record.finalTicket,recommendationTicket(a,x));
  const projected=scannerDecision(a,record);
  assert.deepEqual(projected.ticket,record.finalTicket);
  assert.equal(projected.decision==='BUY_NOW',x.status==='READY');
  assert.equal(projected.decision==='PROBE',x.status==='PROBE');
  assert.equal(report.issued!.some(p=>p.symbol===symbol),['READY','PROBE'].includes(x.status));
  assert.equal(desk.find(p=>p.symbol===symbol)?.record.id,record.id);
  assert.equal(new Set(record.candidateIds).size,record.candidateIds.length);
  if(record.selectedId)assert.ok(record.candidateIds.includes(record.selectedId));
 }
 assert.equal(JSON.stringify(analyses.map(a=>[a.decision,a.ticket,a.playbooks])),original);
 // A captured historic/legacy provider fixture cannot manufacture a live forward ticket.
 assert.deepEqual(captureForward(report,analyses,feeds,settings,'live',clock),[]);
});

test('snapshot identities stable for same inputs, revised data/settings/scope/mode are distinct',()=>{
 assert.equal(scanSnapshot(feeds,[...scope].reverse(),settings,'live',clock+1000).runId,snapshot.runId);
 assert.notEqual(scanSnapshot(feeds,scope,{...settings,minRR:settings.minRR+.1},'live',clock).runId,snapshot.runId);
 assert.notEqual(scanSnapshot(feeds,scope,settings,'demo',clock).runId,snapshot.runId);
 assert.notEqual(scanSnapshot(feeds,scope.slice(1),settings,'live',clock).runId,snapshot.runId);
 assert.notEqual(scanSnapshot(feeds,scope,settings,'live',clock,{[scope[0]]:{id:'A',name:'A'}}).runId,snapshot.runId);
 const revision={...feeds,[scope[0]]:{...feeds[scope[0]],fetchedAt:feeds[scope[0]].fetchedAt+1}};
 assert.notEqual(scanSnapshot(revision,scope,settings,'live',clock).runId,snapshot.runId);
 assert.ok(Object.isFrozen(snapshot)&&Object.isFrozen(snapshot.scope));
});

test('no setup or missing data remains unknown; one decision per symbol even with duplicate universe entry',()=>{
 const snap=scanSnapshot(feeds,[...scope,scope[0],'ZZZ'],settings,'live',clock);
 const revised=buildDecisionRun(snap,analyses,signals.tplusExecution,settings,signals.focusBySymbol,{ZZZ:'Thiếu giá'});
 assert.equal(revised.records.length,scope.length+1);
 const missing=revised.records.find(r=>r.symbol==='ZZZ')!;
 assert.equal(missing.finalStatus,'UNKNOWN');assert.equal(missing.finalTicket,null);assert.equal(missing.group,'DATA');
 assert.equal(missing.gates.some(g=>g.result==='NOT_EVALUATED'),true);
 assert.equal(scannerDecision(analyses[0],undefined).ticket,null);
});

test('wait classification never upgrades a state or invents a price when another blocker exists',()=>{
 const ticket=makeLongTicket({low:23500,high:24000,sl:22500,targets:[30000],entrySource:'fixture',targetSource:'fixture'},24600,defaults)!;
 const priceGate:BuyGate={id:'price',detail:'Chờ giá'};
 const rr:BuyGate={id:'rr',detail:'R:R chưa đủ'};
 const freeze:BuyGate={id:'policy',detail:'Dừng mua'};
 const classify=(gates:BuyGate[],complete=true)=>classifyOpportunity('WAIT',ticket,24600,gates,complete,'WAIT_PRICE',true);
 assert.equal(classify([priceGate]).group,'PRICE');
 assert.match(classify([priceGate]).nextCondition,/2\.44%/);
 assert.equal(classify([priceGate,rr]).group,'MULTIPLE');
 assert.equal(classify([freeze,rr]).group,'MULTIPLE');
 assert.equal(classify([freeze],false).group,'NO_PLAN');
 assert.equal(classify([freeze]).group,'POLICY');
 assert.match(classify([freeze]).nextCondition,/chưa chứng minh/);
 assert.equal(classifyOpportunity('WAIT',{...ticket,state:'TARGET_PASSED'},24600,[priceGate],true,'EXTENDED',true).group,'NO_PLAN');
 assert.equal(classifyOpportunity('PROBE',ticket,24600,[freeze],true,'PROBE',true).group,'PROBE');
});

test('analysis detail navigation does not advance worker clock on unchanged inputs',()=>{
 let now=clock;const requests:any[]=[];const states:any[]=[];
 const pipeline=createAnalysisPipeline({postMessage:r=>requests.push(r)},s=>states.push(s),1,()=>now);
 const input={feeds,settings,symbols:scope,mode:'live'};
 pipeline.update(input);
 const first=requests[0];
 now+=1000;
 pipeline.update(input);
 pipeline.requestDetail(scope[0]);
 assert.equal(states.at(-1).clock,first.clock);
 pipeline.dispose();
});

test('actual BSR history prefix: final READY ticket and exposure-sized shares exactly match shared engine',()=>{
 const provider=JSON.parse(readFileSync(new URL('../docs/entry-audit/provider-sample.json',import.meta.url),'utf8')).feeds as Record<string,Feed>;
 const day='2026-01-13',at=Date.parse(day+'T16:30:00+07:00');
 const sub=Object.fromEntries(['BSR','VNINDEX'].map(symbol=>{
  const f=provider[symbol],candles=f.candles.filter(b=>new Date(b.time*1000+7*3600000).toISOString().slice(0,10)<=day).slice(-800);
  return [symbol,{...f,candles,sessionDate:day,fetchedAt:at}];
 }));
 const config={...defaults,bars:800 as const,planMode:'CLASSIC' as const,alphaExposure:true,capital:1e9};
 const a=analyze('BSR',sub.BSR,sub.VNINDEX,config,false,false,at);
 for(const level of [0,25,50,100] as const){
  const market={asOf:day,level,score:level,thrust:false,coverage:0,reasons:[]};
  const prepared=prepareSignals([a],sub,config,'live',at,{market,sectors:new Map(),flow:new Map()});
  const snap=scanSnapshot(sub,['BSR'],config,'live',at,{},[],level);
  const rec=buildDecisionRun(snap,[a],prepared.tplusExecution,config,prepared.focusBySymbol).records[0];
  const x=prepared.tplusExecution.get('BSR')!;
  assert.equal(rec.finalStatus,level<50?'WAIT':'READY');
  assert.equal(rec.finalTicket?.shares,recommendationTicket(a,x)?.shares);
  assert.equal(scannerDecision(a,rec).ticket?.shares,rec.finalTicket?.shares);
  assert.equal(rec.group==='READY',level>=50);
 }
});
