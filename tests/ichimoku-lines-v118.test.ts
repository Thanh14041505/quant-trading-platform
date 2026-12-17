import test from 'node:test';
import assert from 'node:assert/strict';
import {computeTf,DEFAULT_ICHI} from '../src/quant/ichimoku';
import {buildTechnicalMap} from '../src/technical';
import {prepareFrame,ruleAt,supportTouches} from '../src/research';
import {buildContext} from '../src/quant/context';
import {DEFAULT_CONFIG} from '../src/quant/config';
import {defaults as currentDefaults,confirmedPivots,analyze,demoFeeds} from '../src/model';
// Preserve the original policy for historical decision fixtures.
const defaults={...currentDefaults,planMode:'CLASSIC' as const};

import {buildPlaybooks} from '../src/execution';
import {targetLevel} from '../src/trade-structure';
import {closedFrameSeries,holdFrameAnalysis} from '../src/hold/technical.mjs';
import {Chart} from '../src/Chart';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const c=Array.from({length:900},(_,i)=>({time:Date.parse('2022-01-01T00:00:00Z')/1000+i*86400,open:9990,close:10000,high:10100,low:9900,volume:1e6}));
test('Tenkan9/Kijun17 are midpoint extremes, unshifted, and identical in research/chart series',()=>{
 const b=structuredClone(c.slice(0,50));b[49]={...b[49],high:11000};const tf=computeTf(b),pack=prepareFrame(b,'D',DEFAULT_ICHI);
 assert.equal(tf.tenkan,10450);assert.equal(tf.kijun,10450);assert.equal(pack.tenkan[49],tf.tenkan);assert.equal(pack.kijun[49],tf.kijun);
 assert.equal(computeTf(b.slice(0,8)).tenkan,null);assert.equal(computeTf([]).tenkan,null);assert.equal(computeTf(b.slice(0,16)).kijun,null);
 const custom={...DEFAULT_ICHI,tenkanPeriod:3,kijunPeriod:5};assert.equal(prepareFrame(b,'D',custom).kijun[49],computeTf(b,custom).kijun);
});
test('D W M levels and Hold levels include both lines; W/M recommendation levels use only closed bars',()=>{
 const tech=buildTechnicalMap(c,defaults);
 for(const f of ['D','W','M'] as const){const bars=f==='D'?c:closedFrameSeries(c,f).bars,tf=computeTf(bars);
  assert.equal(tech.levels.find(l=>l.kind==='TENKAN'&&l.frame===f)!.value,tf.tenkan);assert.equal(tech.levels.find(l=>l.kind==='KIJUN'&&l.frame===f)!.value,tf.kijun);
 }
 const h=holdFrameAnalysis(c);for(const f of ['W','M'] as const)for(const label of ['Tenkan','Kijun'])assert.ok(h.frames[f].levels.some((l:{label:string})=>l.label===label));
 const touches=supportTouches(c,defaults);assert.ok(touches.some(t=>t.labels.some(s=>s.startsWith('Tenkan'))));
});
test('independent Ichimoku rule can buy Tenkan retest away from Kijun; exits after two closed bars lose Kijun',()=>{
 const b=structuredClone(c.slice(0,100));for(let i=83;i<91;i++)b[i]={...b[i],low:8000};
 const pack=prepareFrame(b,'D',defaults),r=ruleAt(pack,99,'ICHIMOKU',defaults);
 assert.equal(pack.tenkan[99],10000);assert.equal(pack.kijun[99],9050);assert.equal(r.buy,true);assert.equal(r.anchor,10000);
 b[98]={...b[98],open:8000,close:7900,low:7800};b[99]={...b[99],open:7900,close:7850,low:7750};assert.equal(ruleAt(prepareFrame(b,'D',defaults),99,'ICHIMOKU',defaults).sell,true);
 // Appending future extreme candles cannot alter a historical bar's signal/line.
 const extended=prepareFrame([...c.slice(0,100),...c.slice(100,110).map(b=>({...b,high:50000}))],'D',defaults);
 assert.deepEqual(ruleAt(extended,99,'ICHIMOKU',defaults),ruleAt(prepareFrame(c.slice(0,100),'D',defaults),99,'ICHIMOKU',defaults));
});
test('new retest playbook honors confirmation, clustered support stop, countertrend opt-in and market veto',()=>{
 const b=structuredClone(c.slice(0,300));b[299]={...b[299],open:10000,close:10020,low:9960,high:10040};
 const ctx=buildContext('TEST',b,b,'BULL',70,DEFAULT_CONFIG);Object.assign(ctx.snap,{aboveMa50:true,ma50Slope:.01,cmf20:.1,atr14:100});ctx.vsa='NONE' as any;ctx.divergence.confirmed=false;ctx.smc.swingHigh=12000;ctx.vp.vah=10040;
 const tech=buildTechnicalMap(b,defaults);tech.levels=tech.levels.filter(l=>l.frame==='D'&&(l.kind==='TENKAN'||l.kind==='KIJUN'));tech.levels.push({id:'far',label:'DG65 M',frame:'M',value:11500,strength:3,kind:'DG65',distancePct:-13,role:'RESISTANCE',near:false,broken:false,tested:false});
 const get=(s=defaults)=>buildPlaybooks(ctx,confirmedPivots(b),s,[],tech).find(p=>p.id==='ICHI_RETEST')!;
 const p=get();assert.equal(p.candidate,true);assert.equal(p.triggerOk,true);assert.equal(p.decision,'BUY_NOW');assert.ok(p.ticket!.sl<Math.min(...tech.levels.filter(l=>l.frame==='D').map(l=>l.value)));assert.ok(p.ticket!.tp1>p.ticket!.high&&p.ticket!.tp1>ctx.snap.close);
 Object.assign(ctx.snap,{aboveMa50:false,ma50Slope:-.01});assert.equal(get().decision,'COUNTERTREND_OFF');assert.equal(get({...defaults,allowCountertrend:true}).decision,'PROBE');
 ctx.regime='STRONG_BEAR';assert.equal(get({...defaults,allowCountertrend:true}).decision,'BLOCKED');
});
test('fast Ichimoku lines are checkpoints, Kijun higher frames are material; chart controls and live line legends render',()=>{
 const tech=buildTechnicalMap(c,defaults);assert.equal(targetLevel(tech.levels.find(l=>l.kind==='TENKAN'&&l.frame==='M')!).major,false);assert.equal(targetLevel(tech.levels.find(l=>l.kind==='KIJUN'&&l.frame==='W')!).major,true);
 const f=demoFeeds(['TEST'],300),a=analyze('TEST',f.TEST,f.VNINDEX,defaults,true);const html=renderToStaticMarkup(createElement(Chart,{a}));
 assert.ok(html.includes('Tenkan/Kijun · khung đang xem'));assert.ok(html.includes('TK/KJ W'));assert.ok(html.includes('Tenkan D · midpoint'));assert.ok(html.includes('Kijun D · midpoint'));
});
test('pending higher-frame spikes do not move closed W/M recommendation lines',()=>{
 const end=Date.parse('2026-10-21T00:00:00Z')/1000,b=c.map((x,i)=>({...x,time:end-(c.length-1-i)*86400})),old=buildTechnicalMap(b,defaults);
 b[b.length-1]={...b.at(-1)!,high:50000};const now=buildTechnicalMap(b,defaults);
 for(const frame of ['W','M'])for(const kind of ['TENKAN','KIJUN'])assert.equal(now.levels.find(l=>l.frame===frame&&l.kind===kind)!.value,old.levels.find(l=>l.frame===frame&&l.kind===kind)!.value);
 assert.notEqual(now.levels.find(l=>l.frame==='D'&&l.kind==='TENKAN')!.value,old.levels.find(l=>l.frame==='D'&&l.kind==='TENKAN')!.value);
});
