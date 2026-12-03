import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import {DEFAULT_SMC_SWING_PCT,smcSwingPercent,smcSwingFraction} from '../src/quant/smc-config';
import {defaults,analyze} from '../src/model';import type {Candle} from '../src/quant/types';
import {analyzeSmc,significantZigZag} from '../src/quant/smc';import {buildTurns} from '../src/turns';
import {prepareFrame,ruleAt} from '../src/research';import {createRuleContext,ruleMembershipAt} from '../src/strategy-lab/rules';
import {signalQuality,SIGNAL_RECIPES} from '../src/signal-events/quality';import {signalEventsCacheKey} from '../src/signal-events/cache';
import {strategyCacheKey,strategyDefaults} from '../src/strategy-lab/backtest';import {quietMembership} from '../src/strategy-lab/quiet-base';
import {holdFrameAnalysis,holdTechnicalSignals,closedFrameSeries} from '../src/hold/technical.mjs';
import {createHoldPipeline} from '../src/hold/analysis-pipeline.mjs';
import {preparePortfolioSeries,portfolioDefaults} from '../src/portfolio/engine';
import {runBacktest,backtestDefaults} from '../src/backtest';import {TurnDetail,TurnBoard} from '../src/workspace/TurnBoard';
import {dryupFixture} from './fixtures/wyckoff-dryup';import {settingsKey} from '../src/desk/engine';
const c:Candle[]=Array.from({length:320},(_,i)=>{const close=10000+Math.sin(i/5)*350+i*3;return {time:Date.parse('2024-01-01')/1000+i*86400,open:close-10,close,high:close+20,low:close-20,volume:1e6};});
const feed={candles:c,source:'SYNTHETIC UNIT ONLY',sessionDate:'2024-11-15',fetchedAt:Date.parse('2024-11-16T18:00:00+07:00'),cached:true};
test('one percentage default is6.5, legacy absent settings migrate to it, invalid ranges and units fail',()=>{
 assert.equal(DEFAULT_SMC_SWING_PCT,6.5);assert.equal(defaults.smcSwingPct,6.5);assert.equal(smcSwingPercent({}),6.5);assert.equal(smcSwingFraction(),.065);
 for(const pct of [6,6.5,8,12])assert.equal(smcSwingFraction({smcSwingPct:pct}),pct/100);
 for(const v of [0,.065,31,NaN,Infinity,null,'6.5'])assert.throws(()=>smcSwingPercent({smcSwingPct:v as number}));
 assert.notEqual(settingsKey(defaults),settingsKey({...defaults,smcSwingPct:8}));
});
test('Quorum daily map and confirmed turns use exactly the shared percentage, not the old ATR floor',()=>{
 for(const pct of [6,6.5,8,12]){
  const config={...defaults,smcSwingPct:pct},raw=significantZigZag(c,pct/100),plan=analyzeSmc(c,config);
  assert.deepEqual(plan.zigzag,raw.length>14?raw.slice(-14):raw);
  const turns=buildTurns(c,feed.fetchedAt,config);assert.equal(turns.smcSwingPct,pct);
  for(const e of [turns.reads.MAJOR.low,turns.reads.MAJOR.high])if(e)assert.ok(raw.some(p=>p.i===e.pivotI&&Math.max(7,p.confirmedI)===e.confirmedI&&p.kind===e.kind));
 }
 assert.ok(significantZigZag(c,.065).length>significantZigZag(c,.08).length);
});
test('actual frozen POW confirmation changes with configuration; local3/3 remains unchanged',()=>{
 const f=JSON.parse(fs.readFileSync('docs/entry-audit/provider-sample.json','utf8')).feeds.POW,a=buildTurns(f.candles,f.fetchedAt,{smcSwingPct:6.5}),b=buildTurns(f.candles,f.fetchedAt,{smcSwingPct:8});
 assert.equal(a.reads.MAJOR.high?.confirmedDate,'2026-10-06');assert.equal(b.reads.MAJOR.high?.confirmedDate,'2026-10-15');assert.deepEqual(a.reads.LOCAL,b.reads.LOCAL);
});
test('each configured swing stays causal under prefixes, incomplete bars and mutated future data',()=>{
 for(const pct of [6.5,8,12]){const s={smcSwingPct:pct},pack=buildTurns(c,feed.fetchedAt,s);
  for(const e of [pack.reads.MAJOR.low,pack.reads.MAJOR.high]){if(!e)continue;const prefix=c.slice(0,e.confirmedI+1),at=prefix.at(-1)!.time*1000+17*3600000,p=buildTurns(prefix,at,s);assert.ok([p.reads.MAJOR.low,p.reads.MAJOR.high].some(x=>x?.pivotI===e.pivotI&&x.confirmedI===e.confirmedI&&x.age===0));
   const changed=c.map((b,i)=>i>e.confirmedI?{...b,high:b.high*3,close:b.close*2}:b);assert.deepEqual(buildTurns(changed.slice(0,e.confirmedI+1),at,s),p);
  }
  const early=c.at(-1)!.time*1000+5*3600000;assert.deepEqual(buildTurns(c,early,s).reads,buildTurns(c.slice(0,-1),early,s).reads);
 }
});
test('independent SMC, Smart rule and portfolio preparation share exact same setting and price anchors',()=>{
 for(const pct of [6.5,8,12]){const s={...defaults,smcSwingPct:pct,minValue:0,minVol:0},ctx=createRuleContext(c,c,s),series=preparePortfolioSeries('TEST',feed,feed,s,{...portfolioDefaults(s),id:'BASE_SMC'});
  assert.equal(ctx.d.smcSwingPct,pct);for(let i=249;i<c.length;i++){const raw=ruleAt(ctx.d,i,'SMC',s,s.dgTolerance),smart=ruleMembershipAt(ctx,i,'BASE_SMC','D');assert.deepEqual(smart,raw);const p=series.signals.get(new Date(c[i].time*1000).toISOString().slice(0,10));if(p)assert.equal(p.anchor,raw.anchor);}
  assert.match(ruleAt(ctx.d,c.length-1,'SMC',s).reason,new RegExp(pct+'%'));
 }
});
test('SMC signal quality evaluates swing lows from its configured FramePack',()=>{
 for(const pct of [6.5,8]){const p=prepareFrame(c,'D',{...defaults,smcSwingPct:pct}),i=c.length-1,r=ruleAt(p,i,'SMC',{...defaults,smcSwingPct:pct}),q=signalQuality(p,i,r,SIGNAL_RECIPES.BASE_SMC,'TRIGGER'),lows=significantZigZag(c,pct/100).filter(z=>z.kind==='L').slice(-2),term=q.terms.find(t=>t.label==='Đáy swing nâng / ATR')!;
  const expected=lows.length===2?(lows[1].price-lows[0].price)/p.features.atr14[i]!:null;if(expected==null)assert.equal(term.value,null);else assert.ok(Math.abs(term.value!-expected)<1e-8);
 }
});
test('quiet Fib caches are separated by frame config and freeze configured pre-base anchors',()=>{
 const bars=dryupFixture();for(let i=285;i<=296;i++)bars[i]={...bars[i],open:10055,close:10060,high:10120,low:9950,volume:500000*.8**(i-285)};
 const p=prepareFrame(bars,'D',{...defaults,smcSwingPct:6.5}),a=quietMembership(p,296,'QUIET_FIB');assert.ok(a.buy);assert.match(a.quiet!.basis,/SMC6.5%/);
 const b=quietMembership(prepareFrame(bars,'D',{...defaults,smcSwingPct:30}),296,'QUIET_FIB');assert.equal(b.buy,false);assert.strictEqual(quietMembership(p,296,'QUIET_FIB'),a);
});
test('changing the shared threshold invalidates strategy/event caches and captures it in Backtest Lab output',()=>{
 const s8={...defaults,smcSwingPct:8},o=strategyDefaults(defaults);assert.notEqual(strategyCacheKey('TEST',feed,feed,defaults,o),strategyCacheKey('TEST',feed,feed,s8,o));assert.notEqual(signalEventsCacheKey({TEST:feed,VNINDEX:feed},['TEST'],defaults,'live'),signalEventsCacheKey({TEST:feed,VNINDEX:feed},['TEST'],s8,'live'));
 const config={...backtestDefaults(defaults),family:'SMC' as const};for(const pct of [6.5,8]){const r=runBacktest(c,config,{...defaults,smcSwingPct:pct},false);assert.equal(r.indicatorConfig.smcSwingPct,pct);assert.match(r.ruleDefinition,new RegExp(pct+'%'));}
});
test('Hold frames, cache and technical backtest use common input rather than fixed8%',()=>{
 const bars=Array.from({length:2500},(_,i)=>{const close=10000+Math.sin(i/40)*1700+i*2;return {...c[0],time:c[0].time+i*86400,open:close-5,close,high:close+40,low:close-40};});
 const a=holdFrameAnalysis(bars,{smcSwingPct:6.5}),b=holdFrameAnalysis(bars,{smcSwingPct:12});assert.notStrictEqual(a,b);assert.strictEqual(a,holdFrameAnalysis(bars,{smcSwingPct:6.5}));
 const grouped=closedFrameSeries(bars,'W'),config={...defaults,smcSwingPct:12},p=prepareFrame(grouped.bars,'W',config),signals=holdTechnicalSignals(bars,{frame:'W',family:'SMC',smcSwingPct:12}).signals;
 for(let i=0;i<grouped.bars.length;i++){const r=ruleAt(p,i,'SMC',config);assert.equal(signals.get(grouped.available[i]).buy,r.buy);}
});
test('Hold worker queue treats a threshold change as input, ignores stale reply, and sends no duplicate feeds',()=>{
 const sent:any[]=[],states:any[]=[],companies={TEST:{}},membership={},weights={},feeds={TEST:feed},p=createHoldPipeline({postMessage:(x:any)=>sent.push(x)},(s:any)=>states.push(s));
 p.update({companies,membership,weights,feeds,smcSwingPct:6.5});p.update({companies,membership,weights,feeds,smcSwingPct:8});p.receive({job:sent[0].job,result:{records:[{symbol:'TEST',stale:true}],sectors:[]}});assert.equal(sent.length,2);assert.equal(sent[1].smcSwingPct,8);assert.equal(Object.keys(sent[1].delta).length,0);assert.ok(!states.some(x=>x.result?.records[0]?.stale));p.receive({job:sent[1].job,result:{records:[{symbol:'TEST'}],sectors:[]}});assert.equal(states.at(-1).result.processedSwingPct,8);p.dispose();
});
test('detail and board expose the actual configured threshold rather than a stale8% label',()=>{
 const x=JSON.parse(fs.readFileSync('docs/entry-audit/provider-sample.json','utf8')),a=analyze('POW',x.feeds.POW,x.feeds.VNINDEX,{...defaults,smcSwingPct:6},false,false),detail=renderToStaticMarkup(<TurnDetail a={a}/>),board=renderToStaticMarkup(<TurnBoard analyses={[]} smcSwingPct={6} onOpen={()=>{}} onWatch={()=>{}}/>);
 assert.match(detail,/6%/);assert.match(board,/6%/);assert.ok(!board.includes('nhất8%'));assert.equal(a.technical.config.smcSwingPct,6);assert.equal(a.turns?.smcSwingPct,6);
});
