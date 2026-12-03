import assert from 'node:assert/strict';
import test from 'node:test';
import type {Analysis, Feed, Ticket} from '../src/model';
import {readAttentionRadar} from '../src/recommend/attention-radar';
import {shortRadar} from '../src/recommend/short-radar';
import type {ShortRadarRead} from '../src/recommend/short-radar';
import type {ScanRelativeRow} from '../src/workspace/scan-relative';
import {replayClock,replayPrefix} from '../src/replay/engine';

const days = Array.from({length:40},(_,i) => Date.parse('2026-09-01') + i*86_400_000)
  .filter(t => ![0,6].includes(new Date(t).getUTCDay()))
  .slice(0,26).map(t => new Date(t).toISOString().slice(0,10));
const day = days.at(-1)!;
const clock = Date.parse(day+'T17:00:00+07:00');

function feed(scale = 1): Feed {
  return {
    source:'VNDirect',sessionDate:day,cached:false,fetchedAt:clock,
    candles:days.map((d,i)=>({
      time:Date.parse(d+'T07:00:00+07:00')/1000,open:100_000,high:106_000,low:99_000,
      close:i===25?105_000:100_000,volume:scale*(i<20?20_000:i<25?10_000:40_000),
    })),
    activity:{
      source:'VNDirect stock_prices',fetchedAt:clock,
      rows:days.map((date,i)=>({
        date,matchedVolume:1,matchedValue:scale*(i<20?2_000_000_000:i<25?1_000_000_000:4_000_000_000),
        putThroughValue:0,putThroughVolume:0,
      })),
    },
  };
}

const signal = (override: Partial<ShortRadarRead> = {}): ShortRadarRead => ({
  ...shortRadar(undefined,undefined),
  state:'HEATING',asOf:day,price:105_000,eventDay:day,trigger:103_000,invalidation:99_000, ...override,
});

function select(f: Feed, maxBuyPrice: number): NonNullable<Parameters<typeof readAttentionRadar>[0]['analysis']> {
  const ticket: Ticket = {
    low:101_000,high:107_000,entry:104_000,sl:98_000,tp1:119_000,tp2:null,maxBuyPrice,
    rr:2,rrWorst:1.7,rrNow:2,netRR:1.6,netRRNow:1.9,targetSource:'test',invalidation:'Dưới SL',entrySource:'test',
    shares:100,position:10_500_000,loss:700_000,riskMultiplier:1,state:'IN_ZONE',
  };
  return {feed:f,ticket,row:{price:105_000} as Analysis['row']};
}

test('last-day turnover growth leaves the prior quiet-window comparison unchanged', () => {
  const f = feed();
  const result = readAttentionRadar({feed:f,radar:signal(),now:clock});
  assert.equal(result.quiet,'QUIET');
  assert.equal(result.quietRatio,.5);
  assert.equal(result.recentMedianValue,1e9);
  assert.equal(result.priorMedianValue,2e9);
  assert.equal(result.currentValueRatio,2);
  assert.equal(result.liquidityBasis,'MATCHED');
  assert.equal(result.demand,'FRESH');
  assert.equal(result.knownAt,Date.parse(day+'T16:00:00+07:00'));
  assert.equal(result.signalDay,day);
  assert.equal(result.zone,'NO_TICKET');
  assert.equal(result.executionStatus,null);
});

test('thinning or mistaking a capped zone cannot upgrade the original execution state', () => {
  const thin = readAttentionRadar({feed:feed(.02),radar:signal(),now:clock});
  assert.equal(thin.quiet,'QUIET');
  assert.equal(thin.demand,'SUPPRESSED');
  assert.equal(thin.liquidity,'THIN');
  const spike = feed(.02);
  spike.activity!.rows.at(-1)!.matchedValue = 20e9;
  const thinBeforeSpike = readAttentionRadar({feed:spike,radar:signal(),now:clock});
  assert.ok(thinBeforeSpike.avgValue20! > .5e9);
  assert.ok(thinBeforeSpike.priorAvgValue20! < .5e9);
  assert.equal(thinBeforeSpike.demand,'SUPPRESSED');

  const f = feed();
  const inside = readAttentionRadar({
    feed:f,radar:signal(),analysis:select(f,106_000),execution:{status:'WAIT',gates:[]},now:clock,
  });
  assert.equal(inside.zone,'IN_ZONE');
  assert.equal(inside.demand,'FRESH');
  assert.equal(inside.executionStatus,'WAIT');
  const ran = readAttentionRadar({
    feed:f,radar:signal(),analysis:select(f,104_500),execution:{status:'WAIT',gates:[]},now:clock,
  });
  assert.equal(ran.zone,'ABOVE_CAP');
  assert.equal(ran.demand,'ALREADY_RAN');
  assert.equal(ran.cap,104_500);
});

test('invalidations and source cutoffs stay separate from news and original decisions', () => {
  const f = feed();
  const broken = readAttentionRadar({feed:f,radar:signal({invalidation:105_400}),now:clock});
  assert.equal(broken.quiet,'QUIET');
  assert.equal(broken.demand,'INVALIDATED');
  assert.ok(broken.invalidationBufferPct! < 0);
  const priorDay = days.at(-2)!;
  const replay = readAttentionRadar({feed:f,asOf:priorDay,now:replayClock(priorDay)});
  assert.equal(replay.liquidityBasis,'ESTIMATED');
  assert.equal(replay.asOf,priorDay);
  assert.equal(replay.price,100_000);
  assert.equal(replay.quiet,'NO_DATA');
  const prefix = readAttentionRadar({feed:replayPrefix(f,priorDay),asOf:priorDay,now:replayClock(priorDay)});
  assert.equal(replay.avgValue20,prefix.avgValue20);
  assert.equal(replay.knownAt,prefix.knownAt);
  assert.equal(replay.demand,prefix.demand);
});

test('exact matched turnover preserves reported zero and falls back for a duplicate session', () => {
  const f = feed();
  f.activity!.rows.at(-2)!.matchedValue = 0;
  const matched = readAttentionRadar({feed:f,radar:signal(),now:clock});
  assert.equal(matched.liquidityBasis,'MATCHED');
  assert.equal(matched.avgValue20,1.8e9);

  f.activity!.rows.push({...f.activity!.rows.at(-2)!});
  const estimate = readAttentionRadar({feed:f,radar:signal(),now:clock});
  assert.equal(estimate.liquidityBasis,'ESTIMATED');
  assert.equal(estimate.avgValue20,1.86e9);
  assert.equal(estimate.currentValue,4.2e9);
});

test('peer strength requires a same-session rising quote and turnover confirmation on a cross', () => {
  const relative = {horizons:{5:{to:day,excessPp:2.3}}} as ScanRelativeRow;
  const f = feed();
  const idle = signal({state:'NO_SETUP',eventDay:null});
  assert.equal(readAttentionRadar({
    feed:f,radar:idle,relative,priorExcess5:-.4,now:clock,
  }).demand,'FRESH');
  assert.equal(readAttentionRadar({
    feed:f,radar:idle,relative,priorExcess5:.4,now:clock,
  }).demand,'NO_SIGNAL');
  f.activity!.rows.at(-1)!.matchedValue = 2e9;
  assert.equal(readAttentionRadar({
    feed:f,radar:idle,relative,priorExcess5:-.4,now:clock,
  }).demand,'NO_SIGNAL');
});
