import test from 'node:test';import assert from 'node:assert/strict';
import {SMART_PRESETS,smartRule,smartMatches} from '../src/smart-filters';import {prepareFrame} from '../src/research';import {defaults,analyze,demoFeeds} from '../src/model';
const c=Array.from({length:400},(_,i)=>({time:1600000000+i*86400,open:10000+i*3-10,close:10000+i*3,high:10100+i*3,low:9900+i*3,volume:1e6}));
test('all presets are causal at historical endpoints and do not consume oscillator votes',()=>{
 const p=prepareFrame(c,'D',defaults),prefix=prepareFrame(c.slice(0,300),'D',defaults);
 for(const x of SMART_PRESETS)assert.deepEqual(smartRule(p,299,x.id),smartRule(prefix,299,x.id));
 for(const id of ['MA_FAST','MA_SLOW','BB_WATCH','BB_BREAK','ICHI_PULLBACK','ICHI_RIDE'] as const){const a=smartRule(p,399,id);p.features.cmf20[399]=-1;p.features.rsi14[399]=1;assert.deepEqual(smartRule(p,399,id),a);}

});
test('MA retest works without Ichimoku or BB and rejects non-recovery candle',()=>{
 const b=structuredClone(c);b[399]={...b[399],open:11100,close:11198,high:11200,low:11100};const p=prepareFrame(b,'D',defaults);p.cloudBot[399]=null;p.tenkan[399]=null;p.kijun[399]=null;
 assert.equal(smartRule(p,399,'MA_FAST').buy,true);b[399].open=11200;assert.equal(smartRule(prepareFrame(b,'D',defaults),399,'MA_FAST').buy,false);
});
test('warm-up is explicit and watch squeeze is not used as an actionable backtest rule',()=>{const p=prepareFrame(c.slice(0,50),'D',defaults);assert.equal(smartRule(p,49,'MA_SLOW').ready,false);assert.equal(smartRule(p,49,'BB_BREAK').ready,false);assert.equal(smartRule(p,49,'BB_WATCH').ready,false);});
test('smart live match retains quality/staleness/volume guards',()=>{const f=demoFeeds(['TEST'],400),a=analyze('TEST',f.TEST,f.VNINDEX,defaults,true,false);a.row.status='FILTERED';for(const x of SMART_PRESETS)assert.equal(smartMatches(a,x.id),false);a.row.status='OK';a.row.sessionLagDays=4;assert.equal(smartMatches(a,'MA_FAST'),false);});
import {smartRead,SMART_WATCH} from '../src/smart-filters';
import type {DivEvent} from '../src/research';
import {closedFrameSeries} from '../src/hold/technical.mjs';
test('regular bullish divergence must be confirmed and lower price; newer bearish event supersedes it',()=>{
 const p=prepareFrame(c,'D',defaults),i=399;for(let j=394;j<=399;j++)p.ma[20][j]=12000-(j-394)*10;
 const e:DivEvent={indicator:'RSI',kind:'bull_reg',frame:'D',a:380,b:393,confirmedAt:396,aTime:c[380].time,bTime:c[393].time,confirmationTime:c[396].time,aPrice:11000,bPrice:10900,oscA:20,oscB:25};p.divergences=[e];
 assert.equal(smartRule(p,i,'DIV_WATCH').buy,true);p.divergences=[{...e,confirmedAt:400,confirmationTime:c[399].time+86400}];assert.equal(smartRule(p,i,'DIV_WATCH').buy,false);
 p.divergences=[e,{...e,kind:'bear_reg',confirmedAt:398}];assert.equal(smartRule(p,i,'DIV_WATCH').buy,false);
 p.divergences=[{...e,bPrice:11010}];assert.equal(smartRule(p,i,'DIV_WATCH').buy,false);
});
test('divergence reclaim requires price recovery and flow, not merely a lower low',()=>{
 const b=structuredClone(c);b[399]={...b[399],open:11100,close:11220,high:11230,low:11090};const p=prepareFrame(b,'D',defaults);p.features.cmf20[399]=.1;p.divergences=[{indicator:'MACD',kind:'bull_reg',frame:'D',a:380,b:393,confirmedAt:396,aTime:b[380].time,bTime:b[393].time,confirmationTime:b[396].time,aPrice:11000,bPrice:10900,oscA:-20,oscB:-10}];
 // Prior high11294 still blocks activation.
 assert.equal(smartRule(p,399,'DIV_RECLAIM').buy,false);p.candles[398].high=11200;assert.equal(smartRule(p,399,'DIV_RECLAIM').buy,true);assert.ok(smartRule(p,399,'DIV_RECLAIM').stop!<=10900*.98);
 p.features.cmf20[399]=-.1;assert.equal(smartRule(p,399,'DIV_RECLAIM').buy,false);
});
test('Ichimoku ride is a preparation filter with repeated support, not automatic buy authorization',()=>{
 const p=prepareFrame(c,'D',defaults);for(let j=390;j<400;j++){p.tenkan[j]=11100+(j-390)*3;p.kijun[j]=11000+(j-390)*3;p.cloudBot[j]=10900;}
 assert.equal(smartRule(p,399,'ICHI_RIDE').buy,true);assert.ok(SMART_WATCH.has('ICHI_RIDE'));p.tenkan[399]=10000;assert.equal(smartRule(p,399,'ICHI_RIDE').buy,false);
});
test('weekly preset uses closed weekly bars and publishes exact as-of date',()=>{
 const f=demoFeeds(['TEST'],1000),a=analyze('TEST',f.TEST,f.VNINDEX,defaults,true,false),closed=closedFrameSeries(a.feed.candles,'W').bars;
 const r=smartRead(a,'ICHI_RIDE','W');assert.equal(r.asOf,new Date(closed.at(-1)!.time*1000).toISOString().slice(0,10));assert.ok(r.reason.includes('tuần đã đóng'));
});
import {readFileSync} from 'node:fs';
test('real AAS capture recognizes line-riding but explicitly warns of extension instead of granting a buy',()=>{
 const f=JSON.parse(readFileSync(new URL('./fixtures/aas-2026-10-23.json',import.meta.url),'utf8')),p=prepareFrame(f.candles,'D',defaults),r=smartRule(p,p.candles.length-1,'ICHI_RIDE');assert.equal(r.buy,true);assert.equal(r.anchor,10200);assert.ok(r.reason.includes('đã giãn'));assert.ok(SMART_WATCH.has('ICHI_RIDE'));
});
