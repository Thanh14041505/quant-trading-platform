import assert from 'node:assert/strict';
import test from 'node:test';
import {analyze, defaults, type Analysis, type Feed} from '../src/model';
import {vnDateFromUnix} from '../src/quant/dates';
import type {EarlyDivergenceRead} from '../src/quant/early-divergence';
import type {Candle} from '../src/quant/types';
import type {DivEvent} from '../src/research';
import {structureConfluence, type StructureConfluenceOptions} from '../src/recommend/structure-confluence';
import {buildSessionOpportunities} from '../src/recommend/session-opportunities';
import {captureSessionPlan} from '../src/desk/session-plan';

const dates=Array.from({length:110},(_,i)=>new Date(Date.UTC(2026,4,i+1)))
  .filter(date=>![0,6].includes(date.getUTCDay())).map(date=>date.toISOString().slice(0,10));

function boxBars():Candle[]{
  const candles=dates.slice(0,50).map(day=>({time:Date.parse(`${day}T07:00:00+07:00`)/1000,
    open:10_350,high:10_500,low:10_300,close:10_400,volume:1e6}));
  candles[30].high=12_000;
  candles[33].low=10_000;
  candles[45].low=9_930;
  Object.assign(candles[48],{open:10_050,high:10_270,low:10_000,close:10_020});
  Object.assign(candles[49],{open:10_025,high:10_120,low:10_000,close:10_050});
  return candles;
}

function fixture(candles:Candle[], localHour='17:00:00'):Analysis{
  const sessionDate=vnDateFromUnix(candles.at(-1)!.time);
  const fetchedAt=Date.parse(`${sessionDate}T${localHour}+07:00`);
  const feed:Feed={candles,source:'TEST SYNTHETIC',sessionDate,fetchedAt,cached:false,frequency:'D1'};
  const a=analyze('TEST',feed,undefined,defaults,false,false,fetchedAt);
  // Keep genuine candle-derived structures. Supply the upstream scan admission context independently.
  Object.assign(a,{scanGates:[],hasBenchmark:true,decision:'WAIT_SETUP',cmf:.1,vsa:'NONE'});
  a.row.status='OK';
  a.technical.levels=[];
  a.research.frames.D.divergences=[];
  a.research.frames.D.earlyDivergences=[];
  return a;
}

function strict(candles:Candle[]):DivEvent{
  return {indicator:'RSI',kind:'bull_reg',frame:'D',a:33,b:45,confirmedAt:48,
    aTime:candles[33].time,bTime:candles[45].time,confirmationTime:candles[48].time,
    aPrice:candles[33].low,bPrice:candles[45].low,oscA:24,oscB:38,qualityVersion:'DIV-STRICT-1'};
}

function early(candles:Candle[]):EarlyDivergenceRead{
  const pair=strict(candles),b=48,statusAt=49,statusTime=candles[statusAt].time;
  return {...pair,id:'test-early',b,bTime:candles[b].time,bPrice:candles[b].low,
    a:45,aTime:candles[45].time,aPrice:candles[45].low,kind:'bull_hid',
    earlyAt:statusAt,earlyTime:statusTime,reactionPrice:candles[statusAt].close,reactionOsc:39,
    reclaimPrice:10_040,invalidationPrice:candles[b].low,expectedConfirmAt:b+3,
    qualityVersion:'DIV-STRICT-1',qualityReason:'Fixture',status:'EARLY',statusAt,statusTime,statusReason:'Fixture',
    confirmedAt:null,confirmationTime:null,transitions:[{status:'EARLY',at:statusAt,time:statusTime,reason:'Fixture'}]};
}

function read(a:Analysis, options:StructureConfluenceOptions={}, settings=defaults){
  return structureConfluence(a,settings,{marketSession:a.feed.sessionDate,marketRegime:'SIDEWAYS',...options});
}

test('a confirmed box retest plus strict support earns a bounded, after-fee ticket',()=>{
  const candles=boxBars(),a=fixture(candles);
  a.research.frames.D.divergences=[strict(candles)];
  const [row]=read(a);
  assert.equal(row.formation.kind,'BOX');
  assert.equal(row.status,'READY');
  assert.equal(row.formation.knownAt,vnDateFromUnix(candles[36].time));
  assert.equal(row.formation.triggerAt,a.feed.sessionDate);
  assert.equal(row.evidence.divergence?.status,'CONFIRMED');
  assert.equal(row.entry?.[0],10_000);
  assert.equal(row.target,12_000);
  assert.ok(row.ticket && row.ticket.sl < row.ticket.low && row.ticket.low <= a.row.price);
  assert.equal(row.ticket.planId,row.id);
  assert.equal(row.ticket.planSession,a.feed.sessionDate);
  assert.equal(row.ticket.validForBars,1);
  assert.ok(row.ticket.shares>=100 && row.netRR!>=defaults.minRR);
  assert.equal(row.gates.length,0);

  const next=[...candles,{...candles[49],time:Date.parse(`${dates[50]}T07:00:00+07:00`)/1000,close:10_055}];
  const nextAnalysis=fixture(next);
  nextAnalysis.research.frames.D.divergences=[strict(next)];
  const later=read(nextAnalysis).find(candidate=>candidate.id===row.id);
  assert.equal(later?.ticket?.planId,row.ticket.planId);
  assert.notEqual(later?.ticket?.planSession,row.ticket.planSession);
});

test('a structure ticket reaches the session shortlist and freezes its own levels',()=>{
  const candles=boxBars(),a=fixture(candles);
  a.research.frames.D.divergences=[strict(candles)];
  const [row]=read(a);
  const opportunities = buildSessionOpportunities([a],new Map(),{},new Map([['TEST',{
    source:'STRUCTURE',status:'READY',structure:row,gates:[],
  }]]));
  assert.equal(opportunities.focus[0].priority,'BUY');
  const plan = captureSessionPlan({day:a.feed.sessionDate,mode:'live',scope:['TEST'],settings:defaults,
    ordered:opportunities.ranked,now:a.feed.fetchedAt});
  assert.equal(plan.rows[0].ticket?.key,row.id);
  assert.equal(plan.rows[0].ticket?.cap,row.cap);
  assert.equal(plan.rows[0].ticket?.confirmationSession,row.formation.triggerAt);
  assert.equal(plan.rows[0].setup,row.formation.name);
  assert.equal(plan.rows[0].scannerDecision,'WAIT_SETUP');

  const watch = {...row,status:'WAIT_PRICE' as const,ticket:null};
  const pending = buildSessionOpportunities([a],new Map(),{},new Map([['TEST',{
    source:'STRUCTURE',status:'WAIT',structure:watch,gates:[],
  }]]));
  assert.equal(pending.focus[0].priority,'WATCH');
  const observed = captureSessionPlan({day:a.feed.sessionDate,mode:'live',scope:['TEST'],settings:defaults,
    ordered:pending.ranked,now:a.feed.fetchedAt});
  assert.equal(observed.rows[0].ticket,null);
  assert.equal(observed.rows[0].rawTicket?.cap,row.cap);
  assert.equal(observed.rows[0].rawTicket?.key,row.id);
});

test('early divergence, weak volume, stale market, supply and lot size never bypass the execution gates',()=>{
  const candles=boxBars();
  candles[48].low=9_990;
  const a=fixture(candles);
  const research=a.research.frames.D;
  research.earlyDivergences=[early(candles)];
  const [watch]=read(a);
  assert.equal(watch.status,'WAIT_CONFIRMATION');
  assert.equal(watch.evidence.divergence?.status,'EARLY');
  assert.equal(watch.ticket,null);
  research.earlyDivergences=[];
  research.divergences=[strict(candles)];
  assert.equal(read(a,{marketRegime:'STRONG_BEAR'})[0].status,'BLOCKED');
  assert.equal(read(a,{marketSession:'2026-12-04'})[0].status,'BLOCKED');
  assert.equal(read(a,{}, {...defaults,capital:1000})[0].ticket,null);
  a.vsa='DISTRIBUTION';
  assert.equal(read(a)[0].status,'BLOCKED');
  a.vsa='NONE';
  a.decision='BLOCKED';
  a.reason='Fixture veto';
  assert.equal(read(a)[0].reason,'Fixture veto');

  const quiet=boxBars();
  quiet[49].volume=5e5;
  const noVolume=fixture(quiet);
  noVolume.research.frames.D.divergences=[strict(quiet)];
  const [unconfirmed]=read(noVolume);
  assert.equal(unconfirmed.status,'WAIT_CONFIRMATION');
  assert.equal(unconfirmed.ticket,null);
  assert.ok(unconfirmed.gates.some(gate=>gate.id==='volume'));
});

test('an unbuyable close distinguishes an attainable lower cap from chasing',()=>{
  const candles=boxBars(),a=fixture(candles);
  a.research.frames.D.divergences=[strict(candles)];
  const [lowerPrice]=read(a,{}, {...defaults,minRR:13});
  assert.equal(lowerPrice.status,'WAIT_PRICE');
  assert.ok(lowerPrice.entry&&lowerPrice.cap!>=lowerPrice.entry[0]&&lowerPrice.cap!<a.row.price);
  assert.equal(lowerPrice.ticket,null);

  candles[49].high=10_750;
  candles[49].close=10_700;
  const chased=fixture(candles);
  chased.research.frames.D.divergences=[strict(candles)];
  const [muchHigher]=read(chased);
  assert.equal(muchHigher.status,'EXTENDED');
  assert.equal(muchHigher.ticket,null);
});

test('past geometry and early evidence do not use a future or provisional candle',()=>{
  const clean=boxBars(),a=fixture(clean);
  a.research.frames.D.divergences=[strict(clean)];
  const expected=read(a)[0];
  const after=[...clean,{...clean[49],time:Date.parse(`${dates[50]}T07:00:00+07:00`)/1000,
    high:50_000,close:49_000,volume:1e8}];
  const extended=fixture(after);
  extended.research.frames.D.divergences=[strict(clean)];
  const [later]=read(extended,{clock:a.feed.fetchedAt,marketSession:a.feed.sessionDate});
  assert.deepEqual(later.formation,expected.formation);
  assert.deepEqual(later.evidence,expected.evidence);
  assert.equal(later.status,'BLOCKED');
  assert.equal(later.ticket,null);

  const open=fixture(after,'15:00:00');
  open.research.frames.D.divergences=[{...strict(clean),confirmedAt:50,confirmationTime:after[50].time}];
  assert.deepEqual(read(open),[]);
});

test('a same-period FVG can support a watch after a reaction, and a completed fill removes it',()=>{
  const candles=boxBars();
  candles[45].low=10_125;
  Object.assign(candles[41],{open:10_010,close:10_015,low:10_005,high:10_020});
  Object.assign(candles[42],{open:10_020,close:10_100,low:10_015,high:10_130});
  Object.assign(candles[43],{open:10_185,close:10_260,low:10_180,high:10_300});
  for(let i=44;i<=48;i++)Object.assign(candles[i],{open:10_165,close:10_160,low:10_125,high:10_200});
  Object.assign(candles[49],{open:10_100,high:10_190,low:10_035,close:10_130});
  const watch=read(fixture(candles)).find(candidate=>candidate.formation.name==='Hộp Darvas');
  assert.ok(watch);
  assert.equal(watch.evidence.divergence,null);
  assert.deepEqual(watch.evidence.zone,{kind:'FVG',low:10_020,high:10_180,role:'TRIGGER',
    knownAt:vnDateFromUnix(candles[43].time),reactionAt:vnDateFromUnix(candles[49].time)});
  assert.equal(watch.status,'WAIT_CONFIRMATION');
  assert.equal(watch.ticket,null);
  candles[49].low=10_019;
  assert.deepEqual(read(fixture(candles)),[]);
});
