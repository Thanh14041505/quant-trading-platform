import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {clusterTargets,swingIsActive} from '../src/trade-structure';
import {analyze,defaults as currentDefaults,confirmedPivots} from '../src/model';
// Preserve the original policy for historical decision fixtures.
const defaults={...currentDefaults,planMode:'CLASSIC' as const};

import {buildContext} from '../src/quant/context';
import {DEFAULT_CONFIG} from '../src/quant/config';
import {buildTechnicalMap} from '../src/technical';
import {buildPlaybooks,makeLongTicket,decide} from '../src/execution';
import type {Playbook} from '../src/execution';
import {analysisDiagnostics} from '../src/diagnostics';
const candles=Array.from({length:300},(_,i)=>({time:Date.parse('2025-01-01')/1000+i*86400,open:9800+i*.6-2,high:9900+i*.6,low:9700+i*.6,close:9800+i*.6,volume:1e6}));
function context(){const c=structuredClone(candles);c[c.length-1]={...c.at(-1)!,open:10000,close:10020,low:9960,high:10040};const ctx=buildContext('TEST',c,c,'BULL',70,DEFAULT_CONFIG);Object.assign(ctx.snap,{aboveMa50:true,ma50Slope:.01,cmf20:.1,atr14:100});ctx.vsa='NONE' as any;ctx.divergence.confirmed=false;ctx.vp.vah=10040;ctx.smc.swingHigh=12000;
 const tech=buildTechnicalMap(c,defaults);Object.assign(tech.bands.D,{ma9:10010,ma20:10000,maBase:false,squeeze:false,maLoss:false});tech.levels=[{id:'ma50',label:'MA50 D',value:11200,kind:'MA',frame:'D',strength:1,distancePct:-10,role:'RESISTANCE',near:false,broken:false,tested:false}];return {c,ctx,tech};}
test('soft checkpoints never drag a clustered major target down to their own price',()=>{const z=clusterTargets([{value:10050,label:'VAH',kind:'VP',frame:'D',major:false},{value:10100,label:'major high',kind:'SWING',frame:'D',major:true}],10000,100);assert.equal(z.length,1);assert.equal(z[0].low,10100);assert.equal(z[0].major,true);});
test('old high is retired only after two known closes above buffer; a later supply rejection reactivates it',()=>{
 const c=candles.slice(0,40).map(b=>({...b,open:9950,close:9950,high:9990,low:9900}));assert.equal(swingIsActive(c,10000,10,100),true);
 c[25]={...c[25],open:10080,close:10080,high:10100};c[26]={...c[26],open:10090,close:10090,high:10100};assert.equal(swingIsActive(c,10000,10,100),false);
 c[39]={...c[39],open:10000,close:9900,high:10010,volume:2e6};assert.equal(swingIsActive(c,10000,10,100),true);
 assert.equal(swingIsActive(c.slice(0,25),10000,10,100),true);
});
test('MA retest can buy without MA-base/BB squeeze; missing MA50 confirmation permits only opted-in reduced-risk probe',()=>{
 const {ctx,c,tech}=context(),plans=()=>buildPlaybooks(ctx,confirmedPivots(c),{...defaults,allowCountertrend:true},[],tech);
 const p=plans().find(p=>p.id==='MA_RETEST')!;assert.equal(plans().find(p=>p.id==='MA_BB')!.candidate,false);assert.equal(p.decision,'BUY_NOW');assert.ok(p.ticket!.tp1>ctx.snap.close);
 Object.assign(ctx.snap,{aboveMa50:false,ma50Slope:-.01});const q=plans().find(p=>p.id==='MA_RETEST')!;assert.equal(q.decision,'PROBE');assert.equal(q.ticket!.riskMultiplier,.5);
 assert.equal(buildPlaybooks(ctx,confirmedPivots(c),defaults,[],tech).find(p=>p.id==='MA_RETEST')!.decision,'COUNTERTREND_OFF');
 ctx.regime='STRONG_BEAR';assert.equal(plans().find(p=>p.id==='MA_RETEST')!.decision,'BLOCKED');
});
test('cloud containing price targets its exit edge instead of falsely expiring a new support setup at the entry edge',()=>{
 const {ctx,c,tech}=context();tech.levels.push(...[9980,11000].map((v,i)=>({id:'cloud'+i,label:'Kumo '+i,value:v,kind:'KUMO' as const,frame:'D' as const,strength:1,distancePct:0,role:'RESISTANCE' as const,near:false,broken:false,tested:false})));
 const p=buildPlaybooks(ctx,confirmedPivots(c),defaults,[],tech).find(p=>p.id==='MA_RETEST')!;assert.equal(p.ticket!.tp1,11000);assert.notEqual(p.decision,'EXTENDED');assert.ok(p.ticket!.targetSource.includes('mép thoát'));
});
test('confirmed support can probe across its valid technical zone, while costs, opt-in and targets still gate it',()=>{
 const t=makeLongTicket({low:9900,high:10200,sl:9400,targets:[11100],entrySource:'support',targetSource:'high'},10150,defaults)!;
 const p:Playbook={id:'DG_RETEST',setup:'MAJOR_REVERSAL',name:'support',sources:[],thesis:'support',trigger:'hold',candidate:true,triggerOk:true,countertrend:true,earlySupportEligible:true,evidence:[{label:'hold',ok:true,role:'lead',weight:1,source:'test'}],score:100,ticket:t,blockers:[],decision:'WAIT_SETUP',reason:''};
 assert.equal(decide(p,10150,defaults).decision,'COUNTERTREND_OFF');assert.equal(decide(p,10150,{...defaults,allowCountertrend:true}).probeKind,'EARLY_SUPPORT');assert.equal(decide(p,10300,{...defaults,allowCountertrend:true}).decision,'WAIT_PRICE');
});
test('at explicit8% SMC, captured KDH retains TARGETS-2 checkpoints; strict divergence no longer grants old reversal probe and remaining RR stays gated',t=>{
 t.mock.method(Date,'now',()=>Date.parse('2026-10-26T00:30:00+07:00'));
 const f=JSON.parse(readFileSync(new URL('./fixtures/review-prices-2026-10-23.json',import.meta.url),'utf8'));
 for(const symbol of ['KDH','DXP','MWG','VGT','PVB','MML']){const a=analyze(symbol,f.feeds[symbol],f.feeds.VNINDEX,{...defaults,smcSwingPct:8,allowCountertrend:true},false,false);
  if(symbol==='KDH'){assert.equal(a.row.price,15100);assert.equal(a.decision,'LOW_RR');assert.ok(a.ticket!.netRRNow!<defaults.minRR);assert.ok(!a.playbooks.some(p=>p.ruleId==='DIV_RECLAIM'));assert.equal(a.primaryId,'ICHI_RETEST');assert.ok(a.ticket!.obstacles!.some(z=>z.labels.some(x=>x.includes('Kumo'))&&!z.major));assert.ok(a.ticket!.sl<a.ticket!.low);const off=analyze(symbol,f.feeds[symbol],f.feeds.VNINDEX,{...defaults,allowCountertrend:false},false,false);assert.notEqual(off.decision,'BUY_NOW');}
  for(const p of a.playbooks)if(p.ticket)assert.ok(p.ticket.tp1>a.row.price,symbol+' '+p.id);
  const d=analysisDiagnostics(a,{...defaults,smcSwingPct:8});assert.equal(d.regime,a.row.regime);assert.equal(d.playbooks.filter(p=>!p.id.startsWith('RULE_TRIGGER')).length,9);assert.equal('watchlist' in d.settings,false);
 }
});
