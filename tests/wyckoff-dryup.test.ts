import test from 'node:test';
import assert from 'node:assert/strict';
import {dryupFixture} from './fixtures/wyckoff-dryup';
import {dryupMembership,dryupExecution} from '../src/strategy-lab/wyckoff-dryup';
import {createRuleContext,ruleMembershipAt,smartExecutionAt,buildSmartSnapshot} from '../src/strategy-lab/rules';
import {strategyDefaults,runStrategySymbol} from '../src/strategy-lab/backtest';
import {preparePortfolioSeries,portfolioDefaults} from '../src/portfolio/engine';
import {SMART_WATCH,smartMatches} from '../src/smart-filters';
import {defaults,analyze} from '../src/model';
import type {Feed,Analysis} from '../src/model';
import {vnDateFromUnix as day} from '../src/quant/dates';
import {matchResearch,emptyResearchFilter} from '../src/ResearchPanel';
const feed=(c= dryupFixture()):Feed=>({candles:c,sessionDate:day(c.at(-1)!.time),fetchedAt:Date.parse(day(c.at(-1)!.time)+'T17:00:00+07:00'),source:'TEST SYNTHETIC',cached:false});
test('WD-1 preparation measures disjoint volume windows and an already confirmed lower-range structure',()=>{
 const c=dryupFixture(),r=dryupMembership(c,296);assert.ok(r.buy);assert.equal(r.volume5,360000);assert.equal(r.volumeRatio5,360000/840000);assert.equal(r.volumeRatio20,360000/960000);assert.ok(r.range!.knownAt<296);assert.ok(r.location!<=.35);assert.ok(r.stop!<r.range!.low);assert.ok(r.triggerLevel!>r.anchor!);assert.match(r.reason,/chưa xác nhận mua gom/);assert.equal(dryupExecution(c,296).buy,false);assert.ok(SMART_WATCH.has('WYCKOFF_DRYUP'));
});
test('WD-1 trigger requires a later demand reaction and preserves the preparation range and stop',()=>{
 const c=dryupFixture(),a=dryupMembership(c,296),r=dryupExecution(c,297);assert.ok(r.buy);assert.equal(r.preparedAt,296);assert.equal(r.anchor,a.triggerLevel);assert.equal(r.stop,a.stop);assert.deepEqual(r.range,a.range);assert.equal(r.sell,false);
 for(const change of [{volume:100000},{close:10100},{low:9700},{close:10600,high:10700}]){const x=structuredClone(c);Object.assign(x[297],change);assert.equal(dryupExecution(x,297).buy,false,JSON.stringify(change));}
});
test('volume collapse without a held bottom, meaningful drawdown, or nonzero trading never qualifies',()=>{
 const c=dryupFixture();for(const kind of ['ZERO','FALLING','TOP','NO_CONTRACTION']){const x=structuredClone(c);if(kind==='ZERO')x[294].volume=0;if(kind==='FALLING'){x[296].close=9700;x[296].low=9680;}if(kind==='TOP')for(let j=177;j<220;j++)x[j]={...x[j],open:11000,close:11000,high:11120,low:10880};if(kind==='NO_CONTRACTION')for(let j=291;j<=296;j++)x[j].volume=1e6;assert.equal(dryupMembership(x,296).buy,false,kind);}
 const trend=c.map((b,i)=>({...b,open:20000-i*20,close:20000-i*20,high:20020-i*20,low:19980-i*20}));assert.equal(dryupMembership(trend,296).buy,false);
});
test('invalidated or expired preparations cannot resurrect via redrawn support',()=>{
 const c=dryupFixture(),failed=structuredClone(c);failed[296].low=9700;assert.equal(dryupExecution(failed,297).buy,false);
 const late=structuredClone(c);for(let i=297;i<307;i++)late[i]={...late[i],open:10000,close:10000,high:10100,low:9850,volume:1e6};late[307]={...late[297],time:late[307].time,open:10040,close:10220,high:10300,low:10000,volume:2e6};assert.equal(dryupExecution(late,307).buy,false);
});
test('D/W shared rules are strictly prefix causal even after future prices and volume are replaced',()=>{
 const c=dryupFixture(),ctx=createRuleContext(c,c,defaults);
 for(const at of [296,297,315]){const prefix=createRuleContext(c.slice(0,at+1),c.slice(0,at+1),defaults);for(const frame of ['D','W'] as const){assert.deepEqual(ruleMembershipAt(ctx,at,'WYCKOFF_DRYUP',frame),ruleMembershipAt(prefix,at,'WYCKOFF_DRYUP',frame));assert.deepEqual(smartExecutionAt(ctx,at,'WYCKOFF_DRYUP',frame),smartExecutionAt(prefix,at,'WYCKOFF_DRYUP',frame));}}
 const changed=structuredClone(c);for(let j=298;j<changed.length;j++)changed[j]={...changed[j],open:1e8,high:1e8,low:1e8,close:1e8,volume:1e12};assert.deepEqual(dryupExecution(c,297),dryupExecution(changed,297));
});
test('a positive W trigger becomes available on weekly close, never on the preceding Thursday',()=>{
 const weekly=dryupFixture(),start=Date.parse('2020-01-06T00:00:00Z')/1000;
 const daily=weekly.flatMap((b,w)=>Array.from({length:5},(_,d)=>({...b,time:start+w*7*86400+d*86400,volume:b.volume/5})));
 const ctx=createRuleContext(daily,daily,defaults),thursday=297*5+3,friday=297*5+4;
 assert.equal(smartExecutionAt(ctx,thursday,'WYCKOFF_DRYUP','W').buy,false);
 assert.equal(smartExecutionAt(ctx,friday,'WYCKOFF_DRYUP','W').buy,true);
 const prefix=createRuleContext(daily.slice(0,friday+1),daily.slice(0,friday+1),defaults);
 assert.deepEqual(smartExecutionAt(ctx,friday,'WYCKOFF_DRYUP','W'),smartExecutionAt(prefix,friday,'WYCKOFF_DRYUP','W'));
});
test('snapshot uses executable reaction anchor/stop, includes trigger in filter, and excludes incomplete daily candle',()=>{
 const f=feed(dryupFixture().slice(0,298)),s=buildSmartSnapshot(f.candles,f.candles,defaults,undefined,f.fetchedAt,f.fetchedAt),r=s.reads.D.WYCKOFF_DRYUP;assert.ok(r.trigger);assert.equal(r.stage,'TRIGGER');assert.equal(r.anchor,dryupMembership(f.candles,296).triggerLevel);assert.match(r.reason,/phản ứng|phản ứng/i);
 const a={row:{status:'OK',sessionLagDays:0,price:10220},feed:f,smartSnapshot:s} as Analysis;assert.ok(smartMatches(a,'WYCKOFF_DRYUP','D'));
 const early=Date.parse(f.sessionDate+'T14:00:00+07:00'),partial=buildSmartSnapshot(f.candles,f.candles,defaults,undefined,early,early).reads.D.WYCKOFF_DRYUP;assert.equal(partial.trigger,false);assert.ok(partial.provisional);
});
test('Strategy Lab and portfolio reuse WD-1; fills happen after trigger, original stop survives and splits start flat',()=>{
 const f=feed(),opts={...strategyDefaults(defaults),ids:['WYCKOFF_DRYUP' as const]},r=runStrategySymbol('TEST',f,f,defaults,opts)[0],p=preparePortfolioSeries('TEST',f,f,defaults,{...portfolioDefaults(defaults),id:'WYCKOFF_DRYUP'});assert.ok(r.full.breakdown!.rawTriggers>=1);assert.equal(p.signals.get(day(f.candles[297].time))!.buy,true);assert.equal(p.signals.get(day(f.candles[297].time))!.stop,dryupExecution(f.candles,297).stop);assert.ok(r.full.trades.length>0);const t=r.full.trades.find(t=>t.signalTime===f.candles[297].time)!;assert.ok(t);assert.equal(t.entryTime,f.candles[298].time);assert.equal(t.stop,dryupExecution(f.candles,297).stop);for(const t of r.test.trades)assert.ok(day(t.signalTime)>=r.splitDate);
});
test('independent lens and scanner ticket expose the same trigger without granting unconditional BUY',()=>{
 const f=feed(dryupFixture().slice(0,298)),a=analyze('TEST',f,f,defaults,true,false,f.fetchedAt);assert.ok(a.playbooks.some(p=>p.ruleId==='WYCKOFF_DRYUP'));assert.ok(matchResearch(a,{...emptyResearchFilter,wyckoff:'DRYUP_TRIGGER'}));assert.equal(matchResearch(a,{...emptyResearchFilter,frame:'M',wyckoff:'DRYUP_TRIGGER'}),false);const prep=feed(dryupFixture().slice(0,297)),b=analyze('TEST',prep,prep,defaults,true,false,prep.fetchedAt);assert.equal(b.playbooks.some(p=>p.ruleId==='WYCKOFF_DRYUP'),false);assert.ok(matchResearch(b,{...emptyResearchFilter,wyckoff:'DRYUP_WATCH'}));
});
