import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import {STRATEGY_FAMILIES,SMART_FAMILIES,leadFamilies,allLeading,playbookIsLead,profileLabel} from '../src/strategy-profile';
import {SMART_PRESETS} from '../src/smart-filters';import {analyze,defaults} from '../src/model';import type {Analysis} from '../src/model';import {selectPlaybook,decide,makeLongTicket,validLongLevels} from '../src/execution';import type {Playbook} from '../src/execution';import {focusRead} from '../src/focus';import {confluenceRead} from '../src/confluence';import {priceVolumeAt} from '../src/price-volume';import {computeFeatures} from '../src/quant/indicators';import type {Candle} from '../src/quant/types';import {ConfluenceBoard} from '../src/workspace/ConfluenceBoard';import {settingsKey} from '../src/desk/engine';import {signalEventsCacheKey} from '../src/signal-events/cache';import {strategyCacheKey,strategyDefaults} from '../src/strategy-lab/backtest';import {nextWatch} from '../src/workspace/session-brief';
const data=JSON.parse(fs.readFileSync('docs/entry-audit/provider-sample.json','utf8')),feeds=data.feeds,at=Date.parse('2026-10-27T18:00:00+07:00');
const original=analyze('POW',feeds.POW,feeds.VNINDEX,defaults,false,false,at);
const profile={...defaults,strategyLeads:'ICHIMOKU'};
const ticket=makeLongTicket({low:9900,high:10100,sl:9500,targets:[12000,14000],entrySource:'UNIT',targetSource:'UNIT'},10000,defaults)!;
const play=(id:Playbook['id'],score=80):Playbook=>({id,name:id,setup:'PULLBACK_UPTREND',sources:[],thesis:'UNIT',trigger:'UNIT',triggerOk:true,candidate:true,countertrend:false,evidence:[],score,ticket,blockers:[],decision:'BUY_NOW',reason:'UNIT'});
test('leading config validates nonempty canonical families, defaults and explicit all-seven are equivalent',()=>{
 assert.equal(defaults.strategyLeads,'all');assert.equal(allLeading({}),true);assert.equal(allLeading({strategyLeads:STRATEGY_FAMILIES.join(',')}),true);assert.deepEqual(leadFamilies({strategyLeads:'SMC,ICHIMOKU'}),['ICHIMOKU','SMC']);
 for(const strategyLeads of ['',',','MA,MA','NOPE','MA,NOPE'])assert.throws(()=>leadFamilies({strategyLeads}));
 assert.deepEqual(Object.keys(SMART_FAMILIES).sort(),SMART_PRESETS.map(p=>p.id).sort());assert.match(profileLabel(profile),/Ichimoku/);
});
test('selector requires a leading candidate, preserves all mode priority, and reference-only plans stay available',()=>{
 const ma=play('MA_RETEST',100),ichi=play('DG_RETEST',75);assert.equal(selectPlaybook([ma,ichi])?.id,'MA_RETEST');assert.equal(selectPlaybook([ma,ichi],profile)?.id,'DG_RETEST');assert.equal(selectPlaybook([ma],profile),null);assert.equal(selectPlaybook([ma],{...defaults,strategyLeads:'SMC,MA'})?.id,'MA_RETEST');assert.equal(playbookIsLead(play('RULE_TRIGGER:QUIET_RANGE'),{strategyLeads:'WYCKOFF'}),true);assert.equal(playbookIsLead(play('RULE_TRIGGER:BASE_CONFLUENCE'),profile),true);assert.deepEqual(selectPlaybook([ma,ichi],{...defaults,strategyLeads:STRATEGY_FAMILIES.join(',')}),selectPlaybook([ma,ichi]));assert.equal(ma.candidate,true);
});
test('leading preference never bypasses blockers, long geometry, fees, R:R or countertrend opt-in',()=>{
 const p=play('DG_RETEST');assert.equal(decide({...p,blockers:['DATA ERROR']},10000,profile).decision,'BLOCKED');assert.equal(decide({...p,countertrend:true},10000,profile).decision,'COUNTERTREND_OFF');assert.equal(decide(p,10000,{...profile,minRR:100}).decision,'LOW_RR');assert.ok(validLongLevels(ticket.low,ticket.high,ticket.sl,ticket.tp1,ticket.tp2));
});
test('real-provider profiles keep STRENGTH-1 and reference evidence, every selected plan belongs to a leading family',()=>{
 for(const strategyLeads of ['all','ICHIMOKU','MA','BB','SMC','DIVERGENCE','WYCKOFF','PRICE_VOLUME']){
  const s={...defaults,strategyLeads},a=analyze('POW',feeds.POW,feeds.VNINDEX,s,false,false,at);assert.deepEqual(a.strength,original.strength);assert.deepEqual(a.smartSnapshot,original.smartSnapshot);assert.deepEqual(a.priceVolume,original.priceVolume);assert.equal(a.strategyProfile,strategyLeads);
  const p=a.playbooks.find(p=>p.id===a.primaryId);if(p)assert.ok(playbookIsLead(p,s));for(const p of a.playbooks)if(p.ticket)assert.ok(validLongLevels(p.ticket.low,p.ticket.high,p.ticket.sl,p.ticket.tp1,p.ticket.tp2));
 }
});
test('custom focus keeps MA9 warning without a universal MA veto for Ichimoku; weighted terms max100',()=>{
 const a=structuredClone(original);a.technical.bands.D.maLoss=true;a.technical.dgBroken=['D'];a.primaryId='DG_RETEST';a.playbooks=[play('DG_RETEST'),play('MA_RETEST')];a.decision='WAIT_CONFIRMATION';a.ticket=ticket;
 const old=focusRead(a,feeds.VNINDEX,defaults,a.feed.sessionDate),custom=focusRead(a,feeds.VNINDEX,profile,a.feed.sessionDate);assert.ok(old.exclusions.some(x=>x.includes('MA9')));assert.equal(custom.exclusions.some(x=>x.includes('MA9')||x.includes('DG ngày')),false);assert.equal(custom.terms.reduce((s,t)=>s+t.max,0),100);assert.equal(custom.terms[0].max,40);assert.ok(['PROTECT','REVIEW'].includes(custom.held));
});
test('confluence deduplicates same-family D/W and composite ingredients, retains opposite and unavailable evidence',()=>{
 const a=structuredClone(original);for(const frame of ['D','W'] as const)for(const r of Object.values(a.smartSnapshot!.reads[frame]))Object.assign(r,{ready:false,buy:false,trigger:false,sell:false});
 for(const frame of ['D','W'] as const)Object.assign(a.smartSnapshot!.reads[frame].BASE_CONFLUENCE,{ready:true,trigger:true,buy:true,sell:true,timing:{signalDate:'2026-10-23',signalAge:2}});
 const c=confluenceRead(a,profile);assert.deepEqual(c.positive,['ICHIMOKU']);assert.ok(c.mixed);assert.ok(c.unready>0);assert.equal(c.newTriggers.length,2);assert.equal(c.items.filter(i=>i.id==='BASE_CONFLUENCE'&&i.kind==='TRIGGER').length,2);assert.ok(c.items.some(i=>i.kind==='RISK'));assert.ok(c.items.filter(i=>i.id==='BASE_CONFLUENCE').every(i=>i.lead));
 Object.assign(a.smartSnapshot!.reads.D.QUIET_RANGE,{ready:true,buy:true,trigger:false,sell:false});const q=confluenceRead(a,profile).items.find(i=>i.id==='QUIET_RANGE')!;assert.equal(q.kind,'PREPARE');assert.equal(q.date,null);assert.equal(q.age,null);
});
test('advanced W/M forming states are context, daily MA loss is risk, and absence never means selling',()=>{
 const a=structuredClone(original);a.technical.bands.W.squeeze=true;a.technical.bands.W.provisional=true;a.technical.bands.D.maLoss=true;const c=confluenceRead(a,profile);assert.equal(c.items.find(i=>i.id==='BB_SQUEEZE'&&i.frame==='W')?.kind,'CONTEXT');assert.equal(c.items.find(i=>i.id==='MA_LOSS')?.kind,'RISK');
 const early={...a,feed:{...a.feed,fetchedAt:Date.parse(a.feed.sessionDate+'T14:00:00+07:00')}};assert.equal(confluenceRead(early,profile).items.some(i=>i.id==='MA_LOSS'),false);
});
test('profile is part of ledger and derived result cache identity, no price refetch required',()=>{
 assert.notEqual(settingsKey(defaults),settingsKey(profile));assert.notEqual(signalEventsCacheKey(feeds,['POW'],defaults,'live'),signalEventsCacheKey(feeds,['POW'],profile,'live'));assert.notEqual(strategyCacheKey('POW',feeds.POW,feeds.VNINDEX,defaults,strategyDefaults(defaults)),strategyCacheKey('POW',feeds.POW,feeds.VNINDEX,profile,strategyDefaults(defaults)));
});
test('next-session ideas honor leading families without relabeling WATCH as BUY',()=>{
 const a=structuredClone(original);a.row.status='OK';a.row.price=10000;a.feed.sessionDate=feeds.VNINDEX.sessionDate;a.playbooks=[play('MA_RETEST'),play('DG_RETEST')];a.playbooks[0].name='MA_ONLY';a.playbooks[1].name='ICHI_ONLY';const r=nextWatch([a],feeds,profile);assert.ok(r.every(x=>x.name!=='MA_ONLY'));
});
test('SSR board exposes formulas, opposing evidence, liquidity sorting and preparation versus activation dates',()=>{
 const html=renderToStaticMarkup(<ConfluenceBoard analyses={[original]} settings={profile} working={false} onOpen={()=>{}} onWatch={()=>{}}/>);for(const word of ['Hợp lưu','GTGD20','Giá–volume','Ichimoku','không là nhiều bằng chứng độc lập','Xóa bộ lọc'])assert.ok(html.includes(word),word);
});
const base=(trend=.2):Candle[]=>Array.from({length:80},(_,i)=>{const close=100+trend*i;return {time:Date.parse('2026-06-01')/1000+i*86400,open:close-.2,close,high:close+2,low:close-2,volume:1e6};});
const last=(c:Candle[],bar:Partial<Candle>)=>{c[c.length-1]={...c.at(-1)!,...bar};return c;};
test('PV four quadrants use exactly20 prior volume bars, not an average contaminated by today',()=>{
 for(const [close,volume,q] of [[117,2e6,'UP_HIGH'],[117,.5e6,'UP_LOW'],[115,2e6,'DOWN_HIGH'],[115,.5e6,'DOWN_LOW']] as const){const r=priceVolumeAt(last(base(),{close,high:118,low:114,volume}));assert.equal(r.quadrant,q);assert.equal(r.rvol,volume/1e6);assert.ok(r.ready);}
});
test('low-volume upward continuation and low-volume breakout have different contextual hypotheses',()=>{
 const a=priceVolumeAt(last(base(),{open:115.6,close:116,high:116.3,low:115.5,volume:5e5}));assert.ok(a.tags.includes('UP_QUIET_TREND'));const b=priceVolumeAt(last(base(),{open:118.4,close:118.6,high:118.8,low:118.3,volume:5e5}));assert.ok(b.tags.includes('UP_QUIET_UNCONFIRMED'));assert.equal(b.tags.includes('UP_QUIET_TREND'),false);
});
test('low-volume broken downtrend is not a successful supply test, whereas support-holding retracement remains conditional',()=>{
 const a=priceVolumeAt(last(base(-.2),{open:84.4,close:83,high:84.5,low:82.9,volume:5e5}));assert.ok(a.tags.includes('DOWN_QUIET_WEAK'));assert.equal(a.tags.includes('DOWN_QUIET_RETEST'),false);
 const c=base();const f=computeFeatures(c),m=f.ma20.at(-1)!;const b=priceVolumeAt(last(c,{open:115.5,close:115.3,high:115.6,low:m,volume:5e5}));assert.ok(b.tags.includes('DOWN_QUIET_RETEST'));assert.match(b.constructive.join(' '),/chưa xác nhận/);
});
test('high-volume failed progress and loss of support expose risk; a reclaimed low is only a watch candidate',()=>{
 const a=priceVolumeAt(last(base(),{open:116.5,close:116,high:118,low:115.5,volume:2e6}));assert.ok(a.tags.includes('UP_STALL'));assert.ok(a.tags.includes('EFFORT_NO_PROGRESS'));
 const b=priceVolumeAt(last(base(),{open:113,close:108,high:113.1,low:107.8,volume:2e6}));assert.ok(b.tags.includes('DOWN_SUPPLY'));
 const c=base();const lo=Math.min(...c.slice(-21,-1).map(b=>b.low));const r=priceVolumeAt(last(c,{open:lo+1,close:lo+.5,high:lo+1.5,low:lo-4,volume:2e6}));assert.ok(r.tags.includes('DOWN_RECLAIM'));assert.match(r.confirm,/Chờ close vượt/);
});
test('PV rejects zero-volume nontrading and warmup; feature reuse cannot read future observations',()=>{
 assert.equal(priceVolumeAt(last(base(),{volume:0})).ready,false);assert.equal(priceVolumeAt(base().slice(0,20)).ready,false);
 const c=base(),i=65,expected=priceVolumeAt(c.slice(0,i+1)),changed=c.map((b,j)=>j>i?{...b,close:1000,high:1001,low:999,volume:1e9}:b);assert.deepEqual(priceVolumeAt(changed,i,computeFeatures(changed)),expected);
});
test('worker projection uses last closed daily candle for PV, not unfinished daily volume',()=>{
 const f={...feeds.POW,fetchedAt:Date.parse(feeds.POW.sessionDate+'T14:00:00+07:00')},a=analyze('POW',f,feeds.VNINDEX,defaults,false,false,at);assert.notEqual(a.priceVolume?.session,f.sessionDate);assert.deepEqual(a.priceVolume,priceVolumeAt(f.candles.slice(0,-1)));
});
