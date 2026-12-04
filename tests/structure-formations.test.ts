import assert from 'node:assert/strict';
import test from 'node:test';
import {formations} from '../src/structure/engine.mjs';
import type {Candle} from '../src/quant/types';

const candles = (count: number, close = 108): Candle[] => Array.from({length:count},(_,i)=>({
  time:Date.parse('2026-01-01T00:00:00Z')/1_000+i*86_400,
  open:close,high:close+1,low:close-1,close,volume:100,
}));
const pivot = (i: number, price: number, kind: 'H'|'L') => ({i,price,kind,confirmedI:i+3});
function quote(bars: Candle[], i: number, close: number, volume = 100) {
  bars[i] = {...bars[i],open:close,close,high:close+1,low:close-1,volume};
}

test('both wedge directions compare the current close with their projected envelopes', () => {
  const bars = candles(50), points = [pivot(20,120,'H'),pivot(28,104,'L'),pivot(36,114,'H'),pivot(44,101,'L')];
  const mapped = bars.map((b,i)=>b.time+(i===47?86_400:0));
  const forming = formations(bars,points,mapped).find(p=>p.family==='WEDGE')!;
  assert.equal(forming.phase,'FORMING');
  assert.equal(forming.level,109.125);
  assert.equal(forming.stop,100.0625);
  assert.equal(forming.knownIndex,47);
  assert.equal(forming.knownTime,mapped[47]);
  assert.deepEqual(forming.geometry.lines.map(x=>x.role),['upper','lower']);
  assert.deepEqual(forming.geometry.lines[0].points.at(-1),{i:49,price:forming.level});
  assert.equal(formations(bars,[...points,pivot(48,500,'H')]).find(p=>p.family==='WEDGE')!.id,forming.id);

  quote(bars,49,110);
  assert.equal(formations(bars,points).find(p=>p.family==='WEDGE')!.phase,'BREAKOUT_UNCONFIRMED');
  quote(bars,49,110,150);
  const up = formations(bars,points).find(p=>p.family==='WEDGE')!;
  assert.equal(up.phase,'CONFIRMED');
  assert.equal(up.breakoutIndex,49);
  assert.equal(up.breakoutTime,bars[49].time);

  const mirror = (n: number)=>230-n;
  const opposite = bars.map(b=>({...b,open:mirror(b.open),high:mirror(b.low),low:mirror(b.high),close:mirror(b.close)}));
  const down = formations(opposite,points.map(p=>({...p,price:mirror(p.price),kind:p.kind==='H'?'L':'H'})))
    .find(p=>p.family==='WEDGE')!;
  assert.equal(down.phase,'CONFIRMED');
  assert.equal(down.sign,'giảm');
  assert.equal(down.level,mirror(up.level));
  assert.equal(down.stop,mirror(up.stop));
  assert.equal(formations(bars,[...points.slice(0,2),pivot(36,100,'H'),pivot(44,101,'L')]).some(p=>p.family==='WEDGE'),false);
});

test('VCP uses rising lows, shrinking complete pulls and frozen dry-up before the volume breakout', () => {
  const bars = candles(64,124);
  for (let i=0;i<19;i++) quote(bars,i,91);
  for (let i=53;i<=60;i++) bars[i].volume=60;
  const points = [pivot(20,132,'H'),pivot(26,108,'L'),pivot(36,128,'H'),pivot(44,116,'L'),pivot(52,127,'H'),pivot(57,121,'L')];
  const find = () => formations(bars,points).find(p=>p.family==='VCP');
  const forming = find()!;
  assert.ok(forming);
  assert.equal(forming.phase,'FORMING');
  assert.equal(forming.level,127);
  assert.equal(forming.stop,121);
  assert.equal(forming.knownIndex,60);
  assert.equal(forming.evidence?.dryVolumeRatio,.6);
  assert.deepEqual(forming.evidence?.contractions?.map(x=>[x.fromIndex,x.toIndex]),[[20,26],[36,44],[52,57]]);
  assert.equal(forming.geometry.lines.filter(l=>l.role==='contraction').length,3);

  quote(bars,63,128,200);
  assert.equal(find()!.phase,'CONFIRMED');
  assert.equal(find()!.evidence?.dryVolumeRatio,.6);
  assert.equal(find()!.id,forming.id);
  quote(bars,63,128,0);
  assert.equal(find()!.phase,'BREAKOUT_UNCONFIRMED');
  assert.equal(find()!.rvol,null);
  for (let i=53;i<=60;i++) bars[i].volume=100;
  assert.equal(find(),undefined);
});

test('cup and handle returns separate geometry, handle invalidation and cup measured depth', () => {
  const bars = candles(52,115);
  quote(bars,7,100);
  for (let i=23;i<=27;i++) quote(bars,i,103);
  const points = [pivot(15,120,'H'),pivot(25,101,'L'),pivot(38,120,'H'),pivot(44,112,'L')];
  quote(bars,51,121,150);
  const cup = formations(bars,points).find(p=>p.family==='CUP_HANDLE')!;
  assert.equal(cup.phase,'CONFIRMED');
  assert.equal(cup.height,19);
  assert.equal(cup.target,139);
  assert.equal(cup.stop,112);
  assert.deepEqual(cup.geometry.lines.map(l=>l.role),['cup','handle','trigger']);
  assert.deepEqual(cup.geometry.lines[0].points.map(p=>p.i),[15,20,25,31,38]);
  assert.equal(formations(bars,[...points.slice(0,-1),pivot(44,108,'L')]).some(p=>p.family==='CUP_HANDLE'),false);
});

test('flag and pennant exclude the breakout candle from the pole and two boundary shapes', () => {
  for (const family of ['FLAG','PENNANT']) {
    const bars = candles(40,100);
    for (let i=22;i<=32;i++) quote(bars,i,100+(i-22)*2.3);
    for (let i=33;i<=38;i++) {
      const j=i-33;
      if(family==='FLAG') quote(bars,i,122-j*.6);
      else {
        const high=127-.8*j,low=116+.8*j;
        bars[i] = {...bars[i],high,low,open:(high+low)/2,close:(high+low)/2};
      }
    }
    quote(bars,39,125,180);
    const pattern = formations(bars,[]).find(p=>p.family===family)!;
    assert.ok(pattern,family);
    assert.equal(pattern.phase,'CONFIRMED');
    assert.equal(pattern.knownIndex,38);
    assert.ok(pattern.points.every(i=>i<39));
    assert.deepEqual(pattern.geometry.lines.map(l=>l.role),['pole','upper','lower']);
    assert.equal(pattern.geometry.lines[1].points.at(-1)?.price,pattern.level);
    assert.equal(pattern.geometry.lines[2].points.at(-1)?.price,pattern.stop);

    quote(bars,39,135,180);
    const higher = formations(bars,[]).find(p=>p.family===family)!;
    assert.equal(higher.id,pattern.id);
    assert.deepEqual(higher.geometry,pattern.geometry);
  }
});
