import {strict as assert} from 'node:assert';
import test from 'node:test';
import {capTakeProfit,clusteredInterval,excursions,fitTakeProfit,forwardCases,runSetupEvidence,type SetupCase} from '../src/validation/setup-evidence';
import {settleTicket,type ForwardSignal} from '../src/signal-events/forward';
import {evidenceHref,readEvidenceContext} from '../src/validation/evidence-context';
import type {Candle} from '../src/quant/types';
import type {Feed} from '../src/model';

const calendar=['2026-01-08','2026-01-09','2026-01-12','2026-01-13','2026-01-14','2026-01-15','2026-01-16','2026-01-19','2026-01-20'];
const at=(on:string)=>Date.parse(on+'T17:00:00+07:00');
const candles=calendar.map((on,i):Candle=>({time:at(on)/1000,open:10000,close:10000,low:9900,high:i===1?12100:10300,volume:10000}));
const limits={board:'HOSE',kind:'BREAKOUT',rr:1.8,minNet:5,maxAtr:2.5,maxLoss:7} as const;
const ticket:ForwardSignal={id:'issued',symbol:'AAA',session:calendar[0],observedAt:at(calendar[0]),knownAt:at(calendar[0]),
 source:'SCANNER',status:'READY',score:0,regime:'BULL',playbook:'BASE',vsa:'',close:10000,low:9950,high:10100,stop:9500,target:12000,
 minSellSessions:3,provider:'VNDirect',exchange:'HOSE',atr:1000,limits,costs:{buyFee:0,sellFee:0,sellTax:0,slippage:0}};

test('fixed high before settlement and floor-locked bars do not enter sellable MFE',()=>{
 const daily=candles.slice(1);
 daily[3]={...daily[3],open:9300,high:9300,low:9300,close:9300};
 daily[4]={...daily[4],open:9400,low:9300,high:9600,close:9500};
 const outcome=settleTicket(ticket,daily,5);
 assert.equal(outcome.state,'CLOSED');
 if(outcome.state!=='CLOSED')throw Error('closed');
 assert.equal(outcome.barrier,'SL');assert.equal(outcome.exit,9400);assert.equal(outcome.held,4);
 const metrics=excursions(ticket,daily,outcome,5);
 assert.ok(metrics.fixed!.mfe>20);
 assert.equal(metrics.sellable,null);assert.equal(metrics.sellableSessions,0);
});

test('close-confirmed loss of MA20 sells from the next eligible open, preserving pending SL',()=>{
 const daily=candles.slice(1);
 const request={exitAfterClose:new Set([calendar[2]])};
 const early=settleTicket(ticket,daily,8,'OPEN',request);
 assert.ok(early.state==='CLOSED'&&early.barrier==='RULE'&&early.held===3&&early.exit===daily[3].open);
 assert.ok(settleTicket(ticket,daily,8).state==='CLOSED');
 daily[2]={...daily[2],low:9300};
 const protective=settleTicket(ticket,daily,8,'OPEN',request);
 assert.ok(protective.state==='CLOSED'&&protective.barrier==='SL'&&protective.held===3);
});

test('TP cap invalidates a plan with insufficient economics and never raises the old target',()=>{
 assert.deepEqual(capTakeProfit(ticket,2),{state:'REMOVED',target:10302});
 const unchanged=capTakeProfit(ticket,50);
 assert.ok(unchanged.state==='OK'&&unchanged.ticket.target===ticket.target);
 assert.equal(capTakeProfit({...ticket,limits:undefined},25).state,'UNAVAILABLE');
});

test('fit uses only mature training labels and prevents a sparse sample from ranking or bootstrapping',()=>{
 const rows=Array.from({length:35},(_,i)=>{
  const date=new Date(Date.UTC(2025,0,i*3+1)).toISOString().slice(0,10);
  return {id:String(i),symbol:'AAA',setup:'SCANNER/BASE',sector:null,signalOn:date,knownOn:date,netR:i===1?-3:1,sellableMfe:i/2};
 });
 const late={...rows[0],id:'late',knownOn:'2025-12-01',sellableMfe:999};
 const heldOut={...rows[0],id:'future',signalOn:'2025-09-01',knownOn:'2025-09-02',sellableMfe:999};
 const fit=fitTakeProfit(rows,'SCANNER/BASE','2025-06-01');
 assert.ok(fit.cap!==null);
 assert.deepEqual(fitTakeProfit([...rows,late,heldOut],'SCANNER/BASE','2025-06-01'),fit);
 assert.equal(fitTakeProfit(rows.slice(0,2),'SCANNER/BASE','2025-06-01').cap,null);
 assert.equal(clusteredInterval(rows.slice(0,2),5),null);
 assert.deepEqual(clusteredInterval(rows,5),clusteredInterval([...rows].reverse(),5));
});

test('two setups on one close have separate signal labels, and later evidence is withheld at the chosen date',()=>{
 const feeds:Record<string,Feed>={
  AAA:{source:'VNDirect',priceBasis:'ADJUSTED_OHLC',unit:'VND',cached:false,fetchedAt:at(calendar.at(-1)!),
   sessionDate:calendar.at(-1)!,candles},
  VNINDEX:{source:'VNDirect',priceBasis:'INDEX_RAW',unit:'INDEX_POINTS',cached:false,fetchedAt:at(calendar.at(-1)!),
   sessionDate:calendar.at(-1)!,candles:candles.map(b=>({...b,high:10010,low:9990}))},
 };
 const a:SetupCase={id:'a',symbol:'AAA',setup:'SETUP_A',source:'SCANNER',session:calendar[0],revision:'0000000000000000',
  signalOn:calendar[0],confirmedOn:calendar[0],issued:true,ticket};
 const b={...a,id:'b',setup:'SETUP_B',issued:false,ticket:undefined};
 const start=runSetupEvidence([a,b],feeds,calendar,calendar[4],'ARCHIVE');
 assert.deepEqual(start.horizons[0].rows.map(r=>r.signal.state),['PENDING','PENDING']);
 const both=runSetupEvidence([a,b,b],feeds,calendar,calendar[6],'ARCHIVE');
 assert.deepEqual(both.horizons[0].rows.map(r=>[r.setup,r.signal.state,r.issued]),[['SETUP_A','COMPLETE',true],['SETUP_B','COMPLETE',false]]);
 const expired=runSetupEvidence([{...a,validUntil:calendar[0]}],feeds,calendar,calendar[6],'ARCHIVE').horizons[0].rows[0];
 assert.equal(expired.baseline?.state,'NO_FILL');
 assert.equal(expired.expired,true);
 assert.deepEqual(runSetupEvidence([a,b],{...feeds,AAA:{...feeds.AAA,candles:candles.map((x,i)=>i>4?{...x,close:30000}:x)}},
  calendar,calendar[4],'ARCHIVE'),start);
 assert.ok(both.horizons[0].groups.every(g=>g.estimated.descriptive&&g.interval===null));
});

test('setup deep links preserve the exact source, revision and confirmed cutoff',()=>{
 const context={symbol:'VNM',setup:'BOX:A/B & C',source:'STRUCTURE',revision:'77ed763a65528866',asOf:'2026-08-12'};
 assert.deepEqual(readEvidenceContext(evidenceHref(context)),context);
 assert.deepEqual(readEvidenceContext(evidenceHref(context).replace('#backtest?tab=study&','#strategy-lab?')),context);
 assert.equal(readEvidenceContext(evidenceHref({...context,revision:'bad'})),null);
 assert.equal(readEvidenceContext(evidenceHref({...context,asOf:'2026-02-31'})),null);
});

test('Forward groups only the revision configuration and excludes observations after cutoff',()=>{
 const current={...ticket,decision:{revision:'current',setup:'BASE',signalAt:ticket.session,confirmedAt:ticket.session,settingsId:'A'}};
 const other={...current,id:'other',decision:{...current.decision,revision:'other',settingsId:'B'}};
 const later={...other,knownAt:at(calendar[2]),observedAt:at(calendar[2])};
 const legacy={...ticket,id:'legacy'};
 assert.deepEqual(forwardCases([current,other,legacy,later],calendar[0],'B','current'),
  {cases:[{id:current.id,symbol:current.symbol,session:current.session,setup:'BASE',source:current.source,
   revision:'current',signalOn:ticket.session,confirmedOn:ticket.session,issued:true,ticket:current}],
   legacy:1,excludedProfiles:1,settingsId:'A'});
});

test('RS ablation compares ranks on one common cohort and abstains on constant scores',async()=>{
 const {pairedRank}=await import('../src/validation/rank-ablation');
 const r=pairedRank([
  {symbol:'AAA',pattern:3,rs20:1,rs60:1,excess:-.03},
  {symbol:'BBB',pattern:3,rs20:2,rs60:2,excess:0},
  {symbol:'CCC',pattern:3,rs20:3,rs60:3,excess:.03},
  {symbol:'DDD',pattern:9,rs20:null,rs60:9,excess:1},
 ]);
 assert.equal(r?.symbols,3);
 assert.equal(r?.baseline.ic,null);
 assert.equal(r?.withRs.ic,1);
 assert.deepEqual(r?.withRs.top,['CCC']);
 assert.equal(r?.withRs.topVsEqualPct,3);
});
