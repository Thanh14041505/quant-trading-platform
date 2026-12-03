import test from 'node:test';
import assert from 'node:assert/strict';
import {clusterTargets,daggerSupportPlan,targetLevel} from '../src/trade-structure';
import type {TargetLevel,TargetStructure} from '../src/trade-structure';
import type {Level} from '../src/technical';
import {makeLongTicket,decide,ticketPolicy,buildPlaybooks,validLongLevels} from '../src/execution';
import type {Playbook} from '../src/execution';
import {defaults,demoFeeds,confirmedPivots,analyze} from '../src/model';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {TradeGuidance} from '../src/Guidance';
import {Chart} from '../src/Chart';
import {buildContext} from '../src/quant/context';
import {buildTechnicalMap} from '../src/technical';
import {DEFAULT_CONFIG} from '../src/quant/config';

const level=(value:number,label:string,major=true):TargetLevel=>({value,label,major,kind:'SWING',frame:'D'});
const structure=(levels:TargetLevel[],atr=100):TargetStructure=>({levels,atr,minProfitPct:3,stopSource:'test structural low minus ATR buffer'});
const seed={low:9900,high:10100,sl:9500,targets:[],entrySource:'support',targetSource:'structure'};
function play(ticket:ReturnType<typeof makeLongTicket>):Playbook{return {id:'PULLBACK',name:'test',setup:'PULLBACK_UPTREND',sources:[],thesis:'test',trigger:'hold',triggerOk:true,candidate:true,countertrend:false,evidence:[{label:'support',ok:true,role:'lead',weight:1,source:'test'}],score:100,ticket,blockers:[],decision:'WAIT_SETUP',reason:''};}
test('bounded-span target clusters merge duplicate nearby levels without transitive whole-range inflation',()=>{
 const z=clusterTargets([level(11000,'swing'),level(11050,'Kumo'),level(11100,'MA'),level(11000,'swing'),level(NaN,'bad')],10000,100);
 assert.equal(z.length,2);assert.deepEqual(z[0],{low:11000,high:11050,labels:['swing','Kumo'],major:true});assert.equal(z[1].low,11100);
});
test('fast MA is an intermediate checkpoint; nearest major resistance remains the conservative TP1 zone',()=>{
 const t=makeLongTicket({...seed,structure:structure([level(10180,'MA9 D',false),level(11200,'swing'),level(11250,'Kumo'),level(11500,'high2')])},10000,defaults)!;
 assert.equal(t.tp1,11200);assert.equal(t.tp1Zone!.high,11250);assert.equal(t.obstacles![0].low,10180);assert.equal(t.obstacles![0].major,false);
 assert.equal(t.tp2,11500);assert.ok(validLongLevels(t.low,t.high,t.sl,t.tp1,t.tp2));assert.equal(t.targetSource,'swing + Kumo');
 assert.equal(decide(play(t),10000,defaults).decision,'BUY_NOW');
});
test('a close major barrier is never bypassed to manufacture profit room or reward/risk',()=>{
 const t=makeLongTicket({...seed,sl:9800,structure:structure([level(10180,'major Kumo'),level(12000,'far high')])},10000,defaults)!;
 assert.equal(t.tp1,10180);assert.equal(decide(play(t),10000,defaults).decision,'LOW_REWARD');
 assert.ok(t.maxProfitBuyPrice!<t.low);assert.equal(ticketPolicy(t,defaults,1,.5).maxBuyPrice,t.maxProfitBuyPrice);
});
test('profit room checks both percentage and ATR, even when narrow stop makes R:R look excellent',()=>{
 const t=makeLongTicket({...seed,low:9980,high:10020,sl:9950,structure:structure([level(10400,'major high')],500)},10000,defaults)!;
 assert.ok(t.netRRNow!>1.3);assert.equal(decide(play(t),10000,defaults).decision,'LOW_REWARD');assert.equal(t.maxProfitBuyPrice,9900);
 const mixed=makeLongTicket({...seed,sl:9800,structure:structure([level(10300,'high')],100)},9900,defaults)!;
 assert.ok(mixed.maxProfitBuyPrice!>=mixed.low&&mixed.maxProfitBuyPrice!<mixed.high);
 assert.notEqual(decide(play(mixed),9900,defaults).decision,'LOW_REWARD');assert.equal(decide(play(mixed),10050,defaults).decision,'LOW_REWARD');
});
test('TP2 must be separated from TP1; a skipped close major checkpoint stays visible and makes TP2 conditional',()=>{
 const t=makeLongTicket({...seed,structure:structure([level(11000,'TP1'),level(11150,'middle barrier'),level(11500,'far barrier')])},10000,defaults)!;
 assert.equal(t.tp2,11500);assert.equal(t.tp2Conditional,true);assert.ok(t.obstacles!.some(z=>z.major&&z.low===11150));
 const single=makeLongTicket({...seed,structure:structure([level(11000,'TP1'),level(11150,'nearby')])},10000,defaults)!;
 assert.equal(single.tp2,null);assert.equal(single.tp2Zone,undefined);
});

const dg=(value:number,id:string,frame:'D'|'W'|'M'='D'):Level=>({id,label:id,frame,value,strength:frame==='D'?1:2,kind:id.includes('129')?'DG129':'DG65',distancePct:0,role:'SUPPORT',near:true,broken:false,tested:true});
test('DXP screenshot arithmetic: 14.60 / 14.45 DG pair forms one reclaimed support, with stop below the pair',()=>{
 // A calculation example from screenshot labels, NOT an OHLCV fixture or live DXP recommendation.
 const d65=dg(14600,'DG65 D'),d129=dg(14450,'DG129 D');
 const p=daggerSupportPlan(d65,[d65,d129,dg(13100,'DG65 W','W')],300,2);
 assert.deepEqual(p.labels,['DG65 D','DG129 D']);assert.equal(p.bottom,14450);assert.equal(p.top,14600);
 assert.equal(p.low,14527);assert.equal(p.high,14746);assert.equal(p.sl,14375);assert.ok(p.sl<p.bottom&&p.sl<p.low);
 const t=makeLongTicket({low:p.low,high:p.high,sl:p.sl,targets:[],entrySource:'pair retest',targetSource:'structure',structure:{...structure([level(15270,'minor MA',false),level(15500,'confirmed high'),level(16000,'next high')],300),stopSource:p.stopSource}},15000,defaults)!;
 assert.equal(t.tp1,15500);assert.equal(t.tp2,16000);assert.equal(t.obstacles![0].low,15270);
 assert.equal(decide(play(t),15000,defaults).decision,'WAIT_PRICE'); // 15.00 is outside entry; not BUY_NOW.
});
test('a nearby DG overhead joins the reclaim condition, rather than becoming a tiny TP',()=>{
 const d65=dg(10000,'DG65 D'),d129=dg(10100,'DG129 D');const candles=demoFeeds(['TEST'],400).TEST.candles;
 candles[candles.length-1]={...candles.at(-1)!,open:10020,close:10050,high:10150,low:10000,volume:1e6};
 const ctx=buildContext('TEST',candles,candles,'BULL',70,DEFAULT_CONFIG);Object.assign(ctx.snap,{aboveMa50:true,ma50Slope:.01,cmf20:.1,atr14:100});ctx.divergence.confirmed=false;ctx.vsa='NONE' as any;
 const tech=buildTechnicalMap(candles,defaults);tech.levels=[d65,d129,{...dg(11500,'DG65 W','W'),role:'RESISTANCE',distancePct:-12.6,near:false}];tech.bands.D.maLoss=false;
 const p=buildPlaybooks(ctx,confirmedPivots(candles),defaults,[],tech).find(p=>p.id==='DG_RETEST')!;
 assert.equal(p.candidate,true);assert.equal(p.triggerOk,false);assert.ok(!p.evidence.find(e=>e.role==='lead')!.ok);
 assert.notEqual(p.decision,'BUY_NOW');assert.notEqual(p.decision,'PROBE');assert.ok(p.ticket!.tp1>10100);assert.ok(p.ticket!.stopSource!.includes('DG129 D'));
});
test('target significance is explicit: MA9 is context; slower higher-frame averages and cloud/DG remain material',()=>{
 const ma=(label:string,frame:Level['frame']='D')=>({...dg(11000,label,frame),kind:'MA' as const,label});
 for(const l of [ma('MA9 D'),ma('MA20 D'),ma('MA9 W','W')])assert.equal(targetLevel(l).major,false);
 for(const l of [ma('MA50 D'),ma('MA200 D'),ma('MA20 W','W'),dg(11000,'DG129 D')])assert.equal(targetLevel(l).major,true);
});
test('no major target is invented from minor checkpoints; projected targets remain explicitly marked',()=>{
 const policy=structure([level(10200,'MA9',false)]);
 assert.equal(makeLongTicket({...seed,structure:policy},10000,defaults),null);
 const t=makeLongTicket({...seed,structure:policy,projectedTarget:11500},10000,defaults)!;
 assert.equal(t.tp1Zone,undefined);assert.ok(t.targetSource.includes('DỰ PHÓNG'));assert.equal(t.tp2,null);assert.equal(t.obstacles![0].low,10200);
 assert.equal(makeLongTicket({...seed,structure:{...policy,atr:NaN}},10000,defaults),null);
});

test('passing the first major target expires the old entry thesis instead of silently upgrading to a farther TP',()=>{
 const t=makeLongTicket({...seed,structure:structure([level(10300,'first major'),level(12000,'far major')])},10500,defaults)!;
 assert.equal(t.tp1,10300);assert.equal(t.state,'TARGET_PASSED');assert.equal(decide(play(t),10500,defaults).decision,'EXTENDED');
});

test('supports below the strategy anchor do not become tiny targets merely because they sit above entryLow',()=>{
 const t=makeLongTicket({...seed,structure:{...structure([level(9950,'support DG'),level(11200,'next major')]),entryAnchor:10000}},10000,defaults)!;
 assert.equal(t.tp1,11200);assert.equal(t.state,'IN_ZONE');
});

test('detail renders the structural reason even with no executable price; chart renders real TP zones and conditional TP2',()=>{
 const f=demoFeeds(['TEST'],400),a=analyze('TEST',f.TEST,f.VNINDEX,defaults,true);
 const t=makeLongTicket({...seed,sl:9800,structure:structure([level(10180,'near cloud'),level(10300,'middle high'),level(11200,'far high')])},10000,defaults)!;
 a.ticket=t;a.primaryId='PULLBACK';a.playbooks=[play(t)];a.decision='LOW_REWARD';a.row.price=10000;
 const html=renderToStaticMarkup(createElement(TradeGuidance,{a,s:defaults}));
 assert.ok(html.includes('near cloud'));assert.ok(html.includes('test structural low minus ATR buffer'));assert.ok(html.includes('đồng thời đạt R:R'));
 const chart=renderToStaticMarkup(createElement(Chart,{a}));
 assert.ok(chart.includes('VÙNG TP1'));assert.ok(chart.includes('VÙNG TP2 · có điều kiện'));assert.ok(chart.includes('Cản 1'));
});
