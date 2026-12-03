import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {QuietBaseDetail} from '../src/strategy-lab/QuietBaseDetail';
import test from 'node:test';import assert from 'node:assert/strict';
import {dryupFixture} from './fixtures/wyckoff-dryup';import {prepareFrame} from '../src/research';import {defaults,analyze} from '../src/model';
import {quietMembership,quietExecution,priorRvol} from '../src/strategy-lab/quiet-base';import {createRuleContext,smartExecutionAt,buildSmartSnapshot} from '../src/strategy-lab/rules';
import {runStrategySymbol,strategyDefaults} from '../src/strategy-lab/backtest';import {preparePortfolioSeries,portfolioDefaults} from '../src/portfolio/engine';import {smartMatches,SMART_WATCH,D_ONLY_SMART} from '../src/smart-filters';import {quietCompare} from '../src/scanner-sort';import type {Analysis} from '../src/model';
const ids=['QUIET_RANGE','QUIET_FIB'] as const;
function fixture(flat=false){const c=dryupFixture();for(let i=285;i<=296;i++)c[i]={...c[i],open:10055,close:10060,high:10120,low:9950,volume:flat?200000:500000*.8**(i-285)};c[297]={...c[297],open:10120,close:10400,high:10480,low:10060,volume:2e6};return c;}
const feed=(c=fixture())=>({candles:c,source:'TEST SYNTHETIC ONLY',sessionDate:new Date(c.at(-1)!.time*1000).toISOString().slice(0,10),fetchedAt:c.at(-1)!.time*1000+17*3600000,cached:false});
test('RVOL denominator is exactly20 previous bars and excludes current volume',()=>{const c=fixture();c[200].volume=800000;const p=prepareFrame(c,'D',defaults);assert.equal(priorRvol(p,200),.8);assert.equal(priorRvol(p,19),null);});
test('both quiet preparations count contiguous low RVOL and freeze pre-base structure, with canonical Fib orientation',()=>{
 const c=fixture(),p=prepareFrame(c,'D',defaults);for(const id of ids){const r=quietMembership(p,296,id),q=r.quiet!;assert.ok(r.buy,id+r.reason);assert.equal(q.lowRun,12);assert.equal(q.baseBars,12);assert.equal(q.startTime,c[285].time);assert.ok(q.rvol<=.8);assert.ok(q.structureKnownTime<q.startTime);assert.ok(q.declining);assert.ok(r.stop!<q.floor);assert.equal(quietExecution(p,296,id).buy,false);assert.ok(SMART_WATCH.has(id));assert.ok(D_ONLY_SMART.has(id));}
 const q=quietMembership(p,296,'QUIET_FIB').quiet!;assert.ok(Math.abs(q.zoneHigh-(11120-.618*(11120-9880)))<1e-6);
});
test('flat low raw volume can have rising rolling RVOL: range variant permits it but declining-Fib variant refuses',()=>{
 const p=prepareFrame(fixture(true),'D',defaults),range=quietMembership(p,296,'QUIET_RANGE');assert.ok(range.buy);assert.equal(range.quiet?.declining,false);assert.ok(range.quiet!.volumeTrend>1);assert.equal(quietMembership(p,296,'QUIET_FIB').buy,false);
});
test('volume zero or a high-RVOL interruption resets the contiguous streak instead of counting dry nontrading sessions',()=>{
 for(const v of [0,2e6]){const c=fixture();c[295].volume=v;for(const id of ids)assert.equal(quietMembership(prepareFrame(c,'D',defaults),296,id).buy,false);}
});
test('falling prices, broken floor and price above Fib fail even with tiny declining volume',()=>{
 for(const scenario of ['FALL','LOW','ABOVE']){const c=fixture();if(scenario==='FALL')for(let j=285;j<=296;j++)c[j]={...c[j],close:10060-(j-285)*100,open:10070-(j-285)*100,high:10120-(j-285)*100,low:9950-(j-285)*100};if(scenario==='LOW')c[296].low=9500;if(scenario==='ABOVE'){c[296].close=10400;c[296].high=10450;}const p=prepareFrame(c,'D',defaults);assert.equal(quietMembership(p,296,'QUIET_FIB').buy,false,scenario);}
});
test('paper entry needs later demand breakout, preserves original stop and skips chase/weak volume/broken floor',()=>{
 const c=fixture(),p=prepareFrame(c,'D',defaults);for(const id of ids){const prep=quietMembership(p,296,id),go=quietExecution(p,297,id);assert.ok(go.buy,id+go.reason);assert.equal(go.stop,prep.stop);assert.equal(go.anchor,prep.quiet?.ceiling);assert.equal(go.preparedAt,296);assert.deepEqual(go.quiet,prep.quiet);}
 for(const change of [{volume:1e5},{close:10060},{close:11000,high:11100},{low:9500}]){const x=fixture();Object.assign(x[297],change);for(const id of ids)assert.equal(quietExecution(prepareFrame(x,'D',defaults),297,id).buy,false,JSON.stringify(change));}
});
test('preparation expires after10 bars without inventing a new setup from high-volume holding bars',()=>{
 const c=fixture();for(let j=297;j<=306;j++)c[j]={...c[j],open:10055,close:10060,high:10120,low:9950,volume:1e6};c[307]={...c[307],open:10120,close:10400,high:10480,low:10060,volume:2e6};const p=prepareFrame(c,'D',defaults);for(const id of ids)assert.equal(quietExecution(p,307,id).buy,false);
});
test('positive preparation/trigger are prefix-causal and future mutations cannot alter known evidence',()=>{
 const c=fixture(),full=createRuleContext(c,c,defaults);for(const i of [296,297]){const prefix=createRuleContext(c.slice(0,i+1),c.slice(0,i+1),defaults);for(const id of ids)assert.deepEqual(smartExecutionAt(full,i,id,'D'),smartExecutionAt(prefix,i,id,'D'));}
 const changed=structuredClone(c);for(let i=298;i<changed.length;i++)changed[i]={...changed[i],close:1e8,high:1e8,volume:1e12};for(const id of ids)assert.deepEqual(quietExecution(prepareFrame(c,'D',defaults),297,id),quietExecution(prepareFrame(changed,'D',defaults),297,id));
});
test('weekly input stays explicitly unavailable rather than interpreting20 weeks as20 sessions',()=>{const c=fixture(),p=prepareFrame(c,'W',defaults);for(const id of ids){assert.equal(quietMembership(p,296,id).ready,false);assert.equal(quietExecution(p,297,id).buy,false);}assert.equal(runStrategySymbol('TEST',feed(),feed(),defaults,{...strategyDefaults(defaults),ids:[...ids],frame:'W'}).length,0);});
test('snapshot, exact-rule Lab and portfolio share trigger/stop, while Scanner does not automatically add quiet-rule tickets',()=>{
 const f=feed(),ctx=createRuleContext(f.candles,f.candles,defaults);for(const id of ids){const o={...strategyDefaults(defaults),ids:[id]},r=runStrategySymbol('TEST',f,f,defaults,o)[0],t=r.full.trades.find(t=>t.signalTime===f.candles[297].time)!;assert.ok(t);assert.equal(t.entryTime,f.candles[298].time);assert.equal(t.stop,smartExecutionAt(ctx,297,id,'D').stop);const portfolio=preparePortfolioSeries('TEST',f,f,defaults,{...portfolioDefaults(defaults),id});assert.equal(portfolio.signals.get(new Date(f.candles[297].time*1000).toISOString().slice(0,10))!.stop,t.stop);}
 const short=feed(f.candles.slice(0,298)),snapshot=buildSmartSnapshot(short.candles,short.candles,defaults,undefined,short.fetchedAt,short.fetchedAt);assert.equal(snapshot.reads.D.QUIET_FIB.trigger,true);assert.equal(snapshot.reads.D.QUIET_FIB.quiet?.lowRun,12);const a=analyze('TEST',short,short,defaults,true,false,short.fetchedAt);assert.ok(!a.playbooks.some(p=>p.ruleId?.startsWith('QUIET_')));const html=renderToStaticMarkup(React.createElement(QuietBaseDetail,{a}));assert.match(html,/12 phiên RVOL/);assert.match(html,/Fib0.618/);assert.ok(!html.includes('undefined'));
});
test('preparation is filterable without pretending it has an entry date, and partial current candle cannot trigger',()=>{
 const f=feed(fixture().slice(0,297)),snapshot=buildSmartSnapshot(f.candles,f.candles,defaults,undefined,f.fetchedAt,f.fetchedAt),a={row:{status:'OK',sessionLagDays:0,price:10060},feed:f,smartSnapshot:snapshot} as Analysis;
 assert.equal(smartMatches(a,'QUIET_FIB','D','new'),true);assert.equal(snapshot.reads.D.QUIET_FIB.stage,'PREPARE');assert.equal(snapshot.reads.D.QUIET_FIB.timing.signalDate,null);
 const c=fixture().slice(0,298),early=c.at(-1)!.time*1000+5*3600000;assert.equal(buildSmartSnapshot(c,c,defaults,undefined,early,early).reads.D.QUIET_FIB.trigger,false);
});
test('quiet sorting uses duration then proximity then liquidity, without changing evidence scores',()=>{
 const make=(days:number,location:number)=>({row:{symbol:'TEST',score:50},feed:feed(),smartSnapshot:{reads:{D:{QUIET_FIB:{buy:true,quiet:{lowRun:days,location}}}}}} as unknown as Analysis);assert.ok(quietCompare(make(12,.5),make(6,.1))<0);assert.ok(quietCompare(make(12,.2),make(12,.7))<0);
});
