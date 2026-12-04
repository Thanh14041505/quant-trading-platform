import assert from 'node:assert/strict';
import test from 'node:test';
import {closedDaily} from '../src/money-flow/pack';
import {DIVERGENCE_VERSION} from '../src/quant/divergence-policy';
import type {DivergenceKind,Oscillator} from '../src/quant/divergence-policy';
import {EARLY_DIVERGENCE_VERSION,detectEarlyDivergences,readEarlyDivergencesAt} from '../src/quant/early-divergence';
import {computeFeatures} from '../src/quant/indicators';
import type {Candle} from '../src/quant/types';
import {detectOscillatorDivergences} from '../src/research';

const a = 60, b = 70, count = 80;
const indicatorKey = {RSI:'rsi14',MACD:'macd',MFI:'mfi14',CMF:'cmf20'} as const;
const readings = {
  RSI:{bull:[25,35],bear:[75,65],turn:2},
  MFI:{bull:[24,34],bear:[76,66],turn:2},
  MACD:{bull:[-30,-20],bear:[30,20],turn:2},
  CMF:{bull:[-.20,-.10],bear:[.20,.10],turn:.02},
} satisfies Record<Oscillator,{bull:number[];bear:number[];turn:number}>;
const kinds = ['bull_reg','bull_hid','bear_reg','bear_hid'] as const;
const indicators = Object.keys(indicatorKey) as Oscillator[];

function fixture(kind: DivergenceKind, indicator: Oscillator) {
  const candles: Candle[] = Array.from({length:count},(_,i)=>({
    time:Date.parse('2026-01-01T00:00:00Z')/1_000 + i*86_400,
    open:1_000,high:1_025,low:975,close:1_000,volume:1_000_000,
  }));
  const bull = kind.startsWith('bull'), hidden = kind.endsWith('hid');
  const side = bull ? 'low' : 'high', sign = bull ? 1 : -1;
  const priceA = bull ? 930 : 1_070, priceB = priceA - sign*25;
  candles[a][side] = hidden ? priceB : priceA;
  candles[b][side] = hidden ? priceA : priceB;
  candles[b + 1].close += sign * 8;
  candles[b + 2].close += sign * 9;
  const features = computeFeatures(candles);
  for (const key of Object.values(indicatorKey)) features[key].fill(null);
  const osc = features[indicatorKey[indicator]];
  const [first, second] = readings[indicator][bull ? 'bull' : 'bear'];
  osc[a] = hidden ? second : first;
  osc[b] = hidden ? first : second;
  osc[b + 1] = osc[b]! + sign*readings[indicator].turn;
  osc[b + 2] = osc[b + 1]! + sign*readings[indicator].turn;
  features.atr14.fill(40);
  features.ma20 = candles.map((_,i)=>1_000 + sign*i);
  features.ma50.fill(1_000);
  return {candles,features,osc};
}

test('all four oscillator and divergence types alert one closed reaction later and confirm the exact strict pair', () => {
  for (const indicator of indicators) {
    for (const kind of kinds) {
      const {candles,features,osc} = fixture(kind,indicator);
      const episodes = detectEarlyDivergences(candles,'D',{features});
      const [event] = episodes;
      assert.equal(episodes.length,1,indicator+' '+kind);
      assert.equal(event.kind,kind);
      assert.equal(event.indicator,indicator);
      assert.equal(event.a,a);
      assert.equal(event.b,b);
      assert.equal(event.earlyAt,b+1);
      assert.equal(event.earlyTime,candles[b+1].time);
      assert.equal(event.expectedConfirmAt,b+3);
      assert.equal(event.invalidationPrice,event.bPrice);
      assert.equal(event.qualityVersion,DIVERGENCE_VERSION);
      assert.ok(event.id.startsWith(EARLY_DIVERGENCE_VERSION));
      assert.deepEqual(event.transitions.map(t=>[t.status,t.at]),[
        ['EARLY',b+1],['CONFIRMED',b+3],['EXPIRED',b+7],
      ]);
      const strict = detectOscillatorDivergences(candles,osc,indicator,'D',3,3,features)
        .find(e=>e.a === a && e.b === b);
      assert.ok(strict);
      assert.equal(strict.kind,event.kind);
      assert.equal(strict.confirmedAt,event.expectedConfirmAt);
      assert.equal(strict.qualityReason,event.qualityReason);
      assert.equal(readEarlyDivergencesAt(episodes,b+1)[0].confirmedAt,null);
      assert.equal(readEarlyDivergencesAt(episodes,b+3)[0].confirmedAt,strict.confirmedAt);
    }
  }
});

test('as-of projection agrees with each prefix and forming reaction bars never enter if the caller excludes them', () => {
  const {candles,features} = fixture('bull_reg','RSI');
  const full = detectEarlyDivergences(candles,'D',{features});
  for (let i=b-1;i<candles.length;i++) {
    const prefix = detectEarlyDivergences(candles.slice(0,i+1),'D',{features});
    assert.deepEqual(readEarlyDivergencesAt(full,i),readEarlyDivergencesAt(prefix,i));
  }
  const reaction = candles[b+1], beforeClose = reaction.time*1_000 + 8*3_600_000;
  const bars = closedDaily(candles.slice(0,b+2),beforeClose);
  assert.equal(bars.length,b+1);
  assert.deepEqual(detectEarlyDivergences(bars,'D',{features}),[]);
  const later = closedDaily(candles.slice(0,b+2),beforeClose + 2*3_600_000);
  const actual = detectEarlyDivergences(later,'D',{features,from:b+1});
  assert.equal(actual[0].earlyAt,b+1);
  assert.equal(actual[0].transitions.length,1);
  assert.deepEqual(detectEarlyDivergences(candles,'D',{features,from:b+2}),[]);
});

test('the first tiny reaction stays silent and a later qualified B+2 reaction can start the episode', () => {
  const {candles,features,osc} = fixture('bull_reg','RSI');
  candles[b+1].close = 1_000.5;
  osc[b+1] = osc[b]!+.5;
  assert.deepEqual(detectEarlyDivergences(candles.slice(0,b+2),'D',{features}),[]);
  assert.equal(detectEarlyDivergences(candles,'D',{features})[0].earlyAt,b+2);

  const hidden = fixture('bear_hid','MACD');
  hidden.features.ma20.fill(1_000);
  assert.deepEqual(detectEarlyDivergences(hidden.candles,'D',{features:hidden.features}),[]);
});

test('a strict-quality pair without a price or oscillator reaction appears only after the second closed right bar', () => {
  const {candles,features,osc} = fixture('bull_reg','RSI');
  candles[b+1].close = 1_000;
  candles[b+2].close = 998;
  osc[b+1] = osc[b]!;
  osc[b+2] = osc[b]!-1;
  assert.deepEqual(detectEarlyDivergences(candles.slice(0,b+2),'D',{features}),[]);
  const prefix = detectEarlyDivergences(candles.slice(0,b+3),'D',{features});
  const candidate = readEarlyDivergencesAt(prefix,b+2)[0];
  assert.equal(candidate.status,'FORMING');
  assert.equal(candidate.confirmedAt,null);
  assert.equal(candidate.reactionPrice,998);
  assert.match(candidate.statusReason,/Chờ giá và RSI/);
  assert.equal(detectOscillatorDivergences(candles.slice(0,b+3),osc,'RSI','D',3,3,features).length,0);
  const confirmed = detectEarlyDivergences(candles,'D',{features});
  assert.deepEqual(readEarlyDivergencesAt(confirmed,b+2),[candidate]);
  assert.equal(readEarlyDivergencesAt(confirmed,b+3)[0].status,'CONFIRMED');
  candles[b+3].low = candles[b].low;
  const broken = detectEarlyDivergences(candles,'D',{features});
  assert.deepEqual(readEarlyDivergencesAt(broken,b+2),[candidate]);
  assert.equal(readEarlyDivergencesAt(broken,b+3)[0].status,'INVALIDATED');
});

test('a wick retesting B invalidates before confirmation and a closed break invalidates after confirmation', () => {
  const bull = fixture('bull_reg','RSI');
  bull.candles[b+2].low = bull.candles[b].low;
  const shaken = detectEarlyDivergences(bull.candles,'D',{features:bull.features});
  assert.deepEqual(shaken[0].transitions.map(t=>t.status),['EARLY','INVALIDATED']);
  assert.equal(readEarlyDivergencesAt(shaken,b+2)[0].confirmedAt,null);
  assert.equal(detectOscillatorDivergences(bull.candles,bull.osc,'RSI','D',3,3,bull.features).some(e=>e.b===b),false);

  const bear = fixture('bear_reg','CMF');
  bear.candles[b+4].high = bear.candles[b].high + 1;
  bear.candles[b+4].close = bear.candles[b+4].high;
  const confirmed = detectEarlyDivergences(bear.candles,'D',{features:bear.features});
  assert.deepEqual(confirmed[0].transitions.map(t=>t.status),['EARLY','CONFIRMED','INVALIDATED']);
  const invalidated = readEarlyDivergencesAt(confirmed,b+4)[0];
  assert.equal(invalidated.status,'INVALIDATED');
  assert.equal(invalidated.statusAt,b+4);
  assert.equal(invalidated.confirmedAt,b+3);
});

test('higher-frame date mapping preserves pivot timestamps and the actual session releasing each transition', () => {
  const {candles,features} = fixture('bear_reg','MFI');
  const availableTimes = candles.map((c,i)=>c.time + (i===b+1?86_400:0));
  for (const frame of ['W','M'] as const) {
    const full = detectEarlyDivergences(candles,frame,{features,availableTimes});
    const episode = readEarlyDivergencesAt(full,b+1)[0];
    assert.equal(episode.frame,frame);
    assert.equal(episode.aTime,candles[a].time);
    assert.equal(episode.bTime,candles[b].time);
    assert.equal(episode.earlyTime,availableTimes[b+1]);
    assert.equal(episode.statusTime,episode.earlyTime);
    assert.equal(episode.confirmationTime,null);
    assert.equal(readEarlyDivergencesAt(full,b+3)[0].confirmationTime,availableTimes[b+3]);
  }
});
