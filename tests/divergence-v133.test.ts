import test from 'node:test';import assert from 'node:assert/strict';
import {computeFeatures} from '../src/quant/indicators';
import {divergenceQuality,activeDivergences,DIVERGENCE_VERSION} from '../src/quant/divergence-policy';
import type {DivergenceGeometry} from '../src/quant/divergence-policy';
import {detectOscillatorDivergences} from '../src/research';
import type {Candle} from '../src/quant/types';
const bars=():Candle[]=>Array.from({length:100},(_,i)=>({time:1700000000+i*86400,open:10000,close:10000,high:10100,low:9900,volume:1e6}));
const event=(indicator:DivergenceGeometry['indicator']='RSI',kind:DivergenceGeometry['kind']='bull_reg',a=25,b=35):DivergenceGeometry=>({indicator,kind,a:60,b:75,aPrice:10000,bPrice:kind==='bull_reg'||kind==='bear_hid'?9900:10100,oscA:a,oscB:b,confirmedAt:78,confirmationTime:bars()[78].time});
const features=()=>{const f=computeFeatures(bars());f.atr14[75]=200;return f;};
test('RSI threshold30/70 applies at either pivot and requires oscillator separation',()=>{
 const f=features();assert.ok(divergenceQuality(event('RSI','bull_reg',30,35),f).ok);assert.equal(divergenceQuality(event('RSI','bull_reg',35,45),f).ok,false);assert.equal(divergenceQuality(event('RSI','bull_reg',29,32),f).ok,false);assert.ok(divergenceQuality(event('RSI','bear_reg',70,65),f).ok);assert.equal(divergenceQuality(event('RSI','bear_reg',65,55),f).ok,false);
});
test('MFI uses requested25/75, not silently substituted20/80, with symmetric bearish gate',()=>{
 const f=features();assert.ok(divergenceQuality(event('MFI','bull_reg',25,31),f).ok);assert.equal(divergenceQuality(event('MFI','bull_reg',26,35),f).ok,false);assert.ok(divergenceQuality(event('MFI','bear_reg',75,70),f).ok);assert.equal(divergenceQuality(event('MFI','bear_reg',74,65),f).ok,false);f.volume[60]=0;assert.equal(divergenceQuality(event('MFI','bull_reg',20,30),f).ok,false);
});
test('MACD is ATR-normalized, respects zero side and rejects tiny or flat divergences',()=>{
 const f=features();assert.ok(divergenceQuality(event('MACD','bull_reg',-120,-60),f).ok);assert.equal(divergenceQuality(event('MACD','bull_reg',-10,-2),f).ok,false);assert.equal(divergenceQuality(event('MACD','bull_reg',-120,20),f).ok,false);assert.equal(divergenceQuality(event('MACD','bull_reg',-120,-110),f).ok,false);assert.ok(divergenceQuality(event('MACD','bear_reg',120,60),f).ok);
 const e=event('MACD','bull_reg',-120,-60),scaled={...e,aPrice:e.aPrice*100,bPrice:e.bPrice*100,oscA:e.oscA*100,oscB:e.oscB*100},sf=features();sf.atr14[75]=20000;assert.equal(divergenceQuality(scaled,sf).ok,divergenceQuality(e,f).ok);
});
test('CMF extreme and improvement are independent gates; crossing zero is allowed, not required',()=>{
 const f=features();assert.ok(divergenceQuality(event('CMF','bull_reg',-.15,-.08),f).ok);assert.ok(divergenceQuality(event('CMF','bull_reg',-.15,.02),f).ok);assert.equal(divergenceQuality(event('CMF','bull_reg',-.04,.03),f).ok,false);assert.equal(divergenceQuality(event('CMF','bull_reg',-.11,-.09),f).ok,false);assert.ok(divergenceQuality(event('CMF','bear_reg',.15,.08),f).ok);
});
test('hidden divergence needs continuation trend at pivot B and the same extreme gate',()=>{
 const f=features(),e=event('RSI','bull_hid',36,25);assert.equal(divergenceQuality(e,f).ok,false);f.ma20[75]=10100;f.ma50[75]=10000;f.ma20[72]=10050;assert.ok(divergenceQuality(e,f).ok);assert.equal(divergenceQuality({...e,oscA:45,oscB:35},f).ok,false);
 const bear=event('MFI','bear_hid',70,76);f.ma20[75]=9900;f.ma50[75]=10000;f.ma20[72]=9950;assert.ok(divergenceQuality(bear,f).ok);
});
test('a numerical wiggle is rejected even at oscillator extremes, and missing ATR is not fabricated',()=>{
 const f=features(),e={...event(),bPrice:9990};assert.equal(divergenceQuality(e,f).ok,false);f.atr14[75]=null;assert.equal(divergenceQuality(event(),f).ok,false);
});
test('active evidence expires3 bars after confirmation and cannot resurrect after a close breaks B',()=>{
 const c=bars(),e=event();assert.equal(activeDivergences(c,[e],81).length,1);assert.equal(activeDivergences(c,[e],82).length,0);c[79].close=9850;c[80].close=10050;assert.equal(activeDivergences(c,[e],80).length,0);
});
test('bearish invalidation is symmetric, and newer opposite evidence supersedes without future leakage',()=>{
 const c=bars(),bear=event('RSI','bear_reg',75,65);c[79].close=10200;assert.equal(activeDivergences(c,[bear],79).length,0);
 const bull=event(),next={...bear,confirmedAt:80,confirmationTime:c[80].time};assert.equal(activeDivergences(c,[bull,next],79).at(-1)?.kind,'bull_reg');assert.equal(activeDivergences(c,[bull,next],80).at(-1)?.kind,'bear_reg');
});
test('strict producer rejects midrange geometry, retains qualifying pivot, and confirms only after3 right bars',()=>{
 const c=bars();c[60].low=9600;c[75].low=9500;const osc:number[]=c.map((_,i)=>i===60?35:i===75?45:50);assert.equal(detectOscillatorDivergences(c,osc,'RSI','D').some(e=>e.b===75),false);
 osc[60]=25;osc[75]=35;const f=computeFeatures(c),events=detectOscillatorDivergences(c,osc,'RSI','D',3,3,f);const e=events.find(e=>e.b===75)!;assert.equal(e.confirmedAt,78);assert.equal(e.qualityVersion,DIVERGENCE_VERSION);assert.ok(e.qualityReason?.includes('≤30'));
 assert.equal(detectOscillatorDivergences(c.slice(0,78),osc.slice(0,78),'RSI','D').some(e=>e.b===75),false);assert.deepEqual(events.filter(e=>e.confirmedAt<=80),detectOscillatorDivergences(c.slice(0,81),osc.slice(0,81),'RSI','D'));
 const changed=c.map((b,i)=>i>80?{...b,close:20000,high:22000,volume:9e7}:b);assert.deepEqual(events.filter(e=>e.confirmedAt<=80),detectOscillatorDivergences(changed,osc,'RSI','D').filter(e=>e.confirmedAt<=80));
});
