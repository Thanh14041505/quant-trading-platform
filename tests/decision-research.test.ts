import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {analyze,defaults,type Feed,type Settings} from '../src/model';
import {studyPolicy} from '../src/decision/policy-study';
import {prepareSignals,recommendationTicket,buildRecommendations,type ResearchPicks,type HoldEvidence,type Pick} from '../src/recommend/engine';
import {scanSnapshot} from '../src/decision/snapshot';
import {horizonResearch,horizonRevision} from '../src/decision/horizons';
import {universe} from '../src/alpha/universe';
import {trendMatrix,wantsTrend} from '../src/alpha/trend-matrix';
import {vnDateFromUnix as day} from '../src/quant/dates';
import {fiscalObservation,strictFinancialAt} from '../src/hold/point-in-time.mjs';
import {resource} from '../src/hold/client.mjs';
import {rateLimitWait} from '../src/hold/rate-limit.mjs';
import {incomePlan} from '../src/recommend/income';
import {hierarchicalWalk,purgedFolds,strategyEvidence,effectiveSample,type EvidenceOutcome} from '../src/validation/strategy-evidence';

const provider=JSON.parse(readFileSync(new URL('../docs/entry-audit/provider-sample.json',import.meta.url),'utf8')).feeds as Record<string,Feed>;
const session='2026-01-13',clock=Date.parse(session+'T17:00:00+07:00');
const feeds=Object.fromEntries(['BSR','ACB','VNINDEX'].map(s=>[s,{...provider[s],sessionDate:session,fetchedAt:clock,
 candles:provider[s].candles.filter(b=>day(b.time)<=session).slice(-800),activity:undefined}]));
const scope=['ACB','BSR'],settings={...defaults,bars:800 as const,capital:1e9,planMode:'CLASSIC' as const};

test('actual historical prices: each counterfactual reruns engine, CURRENT/A/D reproduce real engine on same inputs',()=>{
 const input={feeds,scope,settings,clock,membership:{},participants:[],mode:'live' as const};
 const original=JSON.stringify(input);
 const res=studyPolicy(input);
 for(const [variant,alphaExposure] of [['CURRENT',false],['A_BASELINE',false],['D_BOTH',true]] as const){
  const config={...settings,alphaExposure};
  const a=scope.map(s=>{const x=analyze(s,feeds[s],feeds.VNINDEX,config,false,false,clock);if(wantsTrend(config))x.trendMatrix=trendMatrix(x.feed.candles,clock);return x;});
  const signals=prepareSignals(a,feeds,config,'live',clock,universe(feeds,scope,{},[],clock,alphaExposure));
  for(const row of res.variants.find(v=>v.name===variant)!.rows){
   const x=signals.tplusExecution.get(row.symbol)!,t=recommendationTicket(a.find(v=>v.row.symbol===row.symbol)!,x);
   assert.equal(row.status,x.status);assert.equal(row.source,x.source);assert.equal(row.shares,t?.shares??0);
   assert.equal(row.sl,t?.sl??null);assert.equal(row.tp1,t?.tp1??null);
  }
 }
 assert.equal(JSON.stringify(input),original);
 assert.equal(res.kind,'POLICY_RESEARCH');
 assert.equal(res.variants.length,6);
 assert.ok(res.comparisons.every(c=>Object.values(c.transitions).reduce((a,b)=>a+b,0)===scope.length));
 assert.throws(()=>studyPolicy({...input,mode:'demo'}),/Demo/);
});

test('horizon profiles use complete engine pools; income and valuation remain visible without W/M pick',()=>{
 const a=scope.map(s=>analyze(s,feeds[s],feeds.VNINDEX,settings,false,false,clock));
 let observed:ResearchPicks|undefined;
 const report=buildRecommendations(a,feeds,settings,{},'live',{},clock,p=>observed=p);
 const before=JSON.stringify(report.decisions);
 const e:HoldEvidence={day:session,quality:true,ratio:.75,metric:'pb',multiple:1.5,reference:2,roe:.2,roa:.07,basis:'test',valueCeiling:30000,receivedAt:clock};
 const records=horizonResearch({analyses:a,scope:[...scope,'MISSING'],feeds,day:session,clock,mode:'live',technical:[],combined:[],nearValue:[],bases:observed!.bases,
  financials:{BSR:e},incomes:{BSR:{cash12:800,yieldPct:5,regular:true,warning:false}},incomeObservedAt:{BSR:clock}});
 assert.equal(records.length,12);
 const bsr=records.filter(r=>r.symbol==='BSR');
 assert.equal(bsr.find(r=>r.horizon==='HOLD_TECHNICAL')!.status,'NO_SETUP');
 assert.equal(bsr.find(r=>r.horizon==='HOLD_VALUE')!.status,'WATCH');
 assert.equal(bsr.find(r=>r.horizon==='INCOME')!.status,'WATCH');
 assert.equal(bsr.find(r=>r.horizon==='INCOME')!.strictIncome,false);
 assert.equal(records.filter(r=>r.symbol==='MISSING'&&r.status==='UNKNOWN').length,4);
 const snapshot=scanSnapshot(feeds,[...scope,'MISSING'],settings,'live',clock);
 const run=horizonRevision(snapshot,records,clock);
 assert.equal(horizonRevision(snapshot,[...records].reverse(),clock+1).id,run.id);
 assert.notEqual(horizonRevision(snapshot,records.map(r=>r.symbol==='BSR'?{...r,reason:'Revision khác'}:r),clock).id,run.id);
 assert.equal(JSON.stringify(report.decisions),before);
});

test('strict income badge keeps exact 4%–under 10% boundary and all existing requirements',()=>{
 const technical={price:10000,holdStructure:{position:50,holding:true}} as Pick;
 const e={quality:true,ratio:1} as HoldEvidence;
 for(const [yieldPct,expected] of [[3.99,false],[4,true],[9.99,true],[10,false]] as const){
  const withIncome={...e,income:{yieldPct,cash12:yieldPct*100,regular:true,warning:false}};
  assert.equal(incomePlan(technical,withIncome,[9000,11000]).eligible,expected);
  assert.equal(incomePlan({...technical,holdStructure:{position:50,holding:false}},withIncome,[9000,11000]).eligible,false);
 }
});

test('PIT archive refuses missing publication, future observation and conflicting revisions; no 60-day fallback',()=>{
 const at=Date.parse('2026-05-15T10:00:00+07:00');
 const row={code:'FPT',reportDate:'2026-03-31',ratioCode:'EPS_TR',value:1000,publicationDate:'2026-05-10'};
 const bundle=(rows:any[],fetchedAt=at)=>({symbol:'FPT',provenance:{quarter:[{source:'VNDirect Finfo',fetchedAt,usedRows:rows}]}});
 const observed=fiscalObservation(bundle([row,{...row,ratioCode:'ROIC',publicationDate:null}]),at)!;
 assert.equal(strictFinancialAt([observed],at-1),null);
 const verified=strictFinancialAt([observed],at)!;
 assert.equal(verified.fields.length,1);assert.equal(verified.fields[0].value,1000);assert.equal(verified.excluded.length,1);
 const revised=fiscalObservation(bundle([{...row,value:800}],at+1000),at+1000)!;
 assert.equal(strictFinancialAt([observed,revised],at)!.fields[0].value,1000);
 assert.equal(strictFinancialAt([observed,revised],at+1000)!.fields[0].value,800);
 const conflict=fiscalObservation(bundle([row,{...row,value:700}],at+2000),at+2000)!;
 assert.equal(strictFinancialAt([observed,revised,conflict],at+2000)!.fields.length,0);
 assert.equal(fiscalObservation(bundle([row],at+1),at),null);
});

test('short Retry-After retries the identical page, auth errors/long cooldown stop, retries bounded',async t=>{
 const requests:string[]=[];
 let state: 'success'|'limit'|'auth'|'long'='success';
 const mock=t.mock.method(globalThis,'fetch',async(url:string)=>{
  requests.push(url);
  if(state==='success'&&requests.length===2)return Response.json({schema:1,data:[],complete:true});
  return Response.json({error:'provider limit'},{status:state==='auth'?403:429,headers:{'retry-after':state==='long'?'90':'0'}});
 });
 await resource({action:'fundamentals',page:'2'},{persist:false,retryRateLimit:true});
 assert.equal(requests.length,2);assert.equal(requests[0],requests[1]);
 for(const v of ['limit','auth','long'] as const){state=v;const n=mock.mock.callCount();
  await assert.rejects(resource({action:'fundamentals',page:'2'},{persist:false,retryRateLimit:true}),/provider limit/);
  assert.equal(mock.mock.callCount()-n,v==='limit'?3:1);}
 assert.equal(rateLimitWait('garbage'),null);assert.equal(rateLimitWait('90'),null);assert.equal(rateLimitWait('0'),0);
});

const days=Array.from({length:200},(_,i)=>new Date(Date.UTC(2025,0,1+i)).toISOString().slice(0,10));
const outcome=(id:string,symbol:string,sector:string,i:number,end:number,netR:number,setup='S1'):EvidenceOutcome=>
 ({id,symbol,sector,setup,signalOn:days[i],knownOn:days[end],netR});
test('shrinkage excludes target and sector from priors, clusters overlapping dates and refuses future labels',()=>{
 const rows=[outcome('a','AAA','bank',1,5,4),outcome('b','AAA','bank',2,6,4),outcome('c','BBB','bank',1,6,2),outcome('d','CCC','steel',1,5,0),
  outcome('e','CCC','steel',12,50,999),outcome('f','DDD','steel',1,5,99,'S2')];
 const e=strategyEvidence(rows,{symbol:'AAA',setup:'S1',sector:'bank'},2,days[20]);
 assert.equal(e.symbolSample.n,2);assert.equal(e.symbolSample.nEff,1);assert.equal(e.sectorSample.mean,2);assert.equal(e.marketSample.mean,0);
 assert.ok(Math.abs(e.estimate!-(4+2*(2/3))/3)<1e-10);assert.equal(e.descriptive,true);
 assert.equal(strategyEvidence(rows.slice(0,2),{symbol:'AAA',setup:'S1',sector:'bank'},2,days[20]).estimate,null);
 assert.equal(effectiveSample([outcome('x','AAA','bank',1,5,1),outcome('y','BBB','bank',1,5,-1),outcome('z','AAA','bank',6,9,2)]).nEff,2);
});

test('expanding date folds purge delayed labels, keep two methods, and never inspect held-out reserve values',()=>{
 const rows=[outcome('a','AAA','bank',5,10,1),outcome('b','BBB','bank',20,25,2),
  outcome('c','AAA','bank',39,55,1),outcome('d','AAA','bank',51,58,1),outcome('e','AAA','bank',51,59,4,'S2'),
  outcome('f','AAA','bank',65,72,2),outcome('g','AAA','bank',175,180,8)];
 const split=purgedFolds(rows,days,40,20,10);
 const first=split.folds[0];assert.equal(first.from,days[50]);assert.equal(first.trainBefore,days[40]);
 assert.deepEqual(first.training.map(r=>r.id),['a','b']);
 assert.deepEqual(first.validation.map(r=>r.id),['d','e']);
 assert.equal(first.purged,2);
 assert.equal(split.reservedFrom,days[160]);
 const report=hierarchicalWalk(rows,days,40,20,10);
 const changed=hierarchicalWalk(rows.map(r=>r.id==='g'?{...r,netR:-999}:r),days,40,20,10);
 assert.deepEqual(report,changed);
 assert.throws(()=>purgedFolds([...rows,{...rows[0],id:'duplicate'}],days,40,20,10),/trùng setup/);
});
