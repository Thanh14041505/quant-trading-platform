import test from 'node:test';import assert from 'node:assert/strict';import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import {continuationAnchor,swingProjection} from '../src/continuation';import {computeFeatures} from '../src/quant/indicators';import {defaults,analyze} from '../src/model';import type {Analysis,Feed} from '../src/model';import type {Candle} from '../src/quant/types';import {makeLongTicket,decide} from '../src/execution';import type {Playbook} from '../src/execution';import {pinPlan,reviewPinnedPlan} from '../src/replay/pinned-plan';import {PinnedPlanReview} from '../src/replay/PinnedPlan';import {vnDateFromUnix as day} from '../src/quant/dates';import {buildContext} from '../src/quant/context';import {buildPlaybooks} from '../src/execution';import {DEFAULT_CONFIG} from '../src/quant/config';
function series():Candle[]{const c=Array.from({length:150},(_,i)=>({time:Date.parse('2024-01-01')/1000+i*86400,open:10000+i*10-20,close:10000+i*10,high:10000+i*10+10,low:10000+i*10-80,volume:1e6}));for(let i=135;i<140;i++)c[i]={...c[i],open:11380,close:11400,high:11450,low:11100};c[140]={...c[140],open:11400,close:11550,high:11580,low:11390,volume:2e6};for(let i=141;i<150;i++)c[i]={...c[i],open:11540,close:11560,high:11590,low:11480,volume:1e6};return c;}
test('CONT-1 event keeps its entry, SL, projection and session across later nonbreaking bars',()=>{const c=series(),a=continuationAnchor(c.slice(0,141),computeFeatures(c.slice(0,141)),defaults)!;assert.equal(a.index,140);const b=continuationAnchor(c.slice(0,145),computeFeatures(c.slice(0,145)),defaults)!;for(const k of ['index','session','ceiling','floor','low','high','sl','projectedTarget','projectionSource'] as const)assert.equal(b[k],a[k],k);assert.equal(b.expired,false);});
test('CONT-1 is absent before its event and expires after8 subsequent bars without renewed trigger',()=>{const c=series();assert.notEqual(continuationAnchor(c.slice(0,140),computeFeatures(c.slice(0,140)),defaults)?.index,140);const a=continuationAnchor(c,computeFeatures(c),defaults)!;assert.equal(a.index,140);assert.equal(a.expired,true);});
test('CONT-1 SL breach cannot be revived by a rebound during the same episode',()=>{const c=series(),a=continuationAnchor(c.slice(0,141),computeFeatures(c.slice(0,141)),defaults)!;c[141]={...c[141],open:a.sl+10,close:a.sl+20,low:a.sl-1,high:a.sl+40};for(let i=142;i<c.length;i++)c[i]={...c[i],volume:1};const b=continuationAnchor(c.slice(0,145),computeFeatures(c.slice(0,145)),defaults)!;assert.equal(b.index,140);assert.equal(b.invalidated,true);});
test('CONT-1 does not use future OHLCV when selecting an event or projection',()=>{const c=series(),a=continuationAnchor(c.slice(0,141),computeFeatures(c.slice(0,141)),defaults),b=structuredClone(c);for(let i=141;i<b.length;i++)b[i]={...b[i],open:1,close:1e6,high:1e6,low:1,volume:1e12};assert.deepEqual(a,continuationAnchor(b.slice(0,141),computeFeatures(b.slice(0,141)),defaults));});
test('forming daily event cannot create a CONT-1 Scanner ticket',()=>{const c=series().slice(0,141),at=Date.parse(day(c.at(-1)!.time)+'T14:00:00+07:00'),ctx=buildContext('AAA',c,c,'BULL',70,DEFAULT_CONFIG),p=buildPlaybooks(ctx,[],defaults,[],undefined,undefined,at).find(p=>p.id==='TREND_CONTINUATION')!;assert.equal(p.candidate,false);assert.equal(p.ticket,null);});
test('reopening an intraday snapshot after close cannot create a closed CONT-1 candidate',()=>{
 const c=series().slice(0,141),session=day(c.at(-1)!.time);
 const intraday=Date.parse(session+'T14:00:00+07:00'),after=Date.parse(session+'T16:05:00+07:00');
 const stock={...feed(c),fetchedAt:intraday};
 const open=analyze('AAA',stock,stock,defaults,false,true,intraday,true);
 const restored=analyze('AAA',stock,stock,defaults,false,true,after,true);
 const closed=analyze('AAA',{...stock,fetchedAt:after},{...stock,fetchedAt:after},defaults,false,true,after,true);
 const continuation=(a:Analysis)=>a.playbooks.find(p=>p.id==='TREND_CONTINUATION')!;
 assert.equal(open.priceBasis?.needsRefresh,false);
 assert.equal(restored.priceBasis?.provisional,true);
 assert.equal(restored.priceBasis?.needsRefresh,true);
 assert.equal(restored.priceBasis?.lastClosedSession,day(c.at(-2)!.time));
 assert.equal(restored.decision,'BLOCKED');
 assert.match(restored.reason,/Cần quét lại để có nến chốt phiên/);
 assert.equal(continuation(restored).candidate,false);
 assert.equal(continuation(restored).ticket,null);
 assert.equal(continuation(closed).candidate,true);
 assert.equal(continuation(closed).ticket?.planSession,session);
});
test('a restorable quote and VNINDEX require synchronized dates and confirmed availability',()=>{
 const c=series(),session=day(c.at(-1)!.time),before=Date.parse(session+'T14:00:00+07:00'),after=Date.parse(session+'T16:05:00+07:00');
 const stock={...feed(c),fetchedAt:after}, bm={...stock,fetchedAt:before};
 const mismatched=analyze('AAA',stock,{...feed(c.slice(0,-1)),fetchedAt:before},defaults,false,true,after);
 assert.equal(mismatched.decision,'BLOCKED');
 assert.match(mismatched.reason,/VNINDEX cũ hơn phiên giá của mã/);
 const mixedClose=analyze('AAA',stock,bm,defaults,false,true,after);
 assert.equal(mixedClose.priceBasis?.benchmarkNeedsRefresh,true);
 assert.equal(mixedClose.decision,'BLOCKED');
 assert.match(mixedClose.reason,/Snapshot VNINDEX được tải trước/);
 assert.equal(mixedClose.marketContext?.market,'UNKNOWN');
});

const t=makeLongTicket({low:9900,high:10100,sl:9500,targets:[12000,14000],entrySource:'UNIT',targetSource:'UNIT'},10000,defaults)!;
function sample():Analysis{return {row:{symbol:'AAA',price:10000},feed:{sessionDate:'2024-01-01',source:'TEST'},primaryId:'PULLBACK',ticket:t,playbooks:[{id:'PULLBACK',name:'UNIT',trigger:'Frozen trigger',ticket:t}],action:'WAIT',reason:'UNIT'} as Analysis;}
const bar=(date:string,low:number,high:number,close:number):Candle=>({time:Date.parse(date)/1000,open:close,low,high,close,volume:1e6});
function feed(c:Candle[]):Feed{return {candles:c,source:'TEST',fetchedAt:Date.parse('2024-02-01'),sessionDate:day(c.at(-1)!.time),cached:false};}
test('pinned replay reports a gap over the original cap and does not skip a missing first exchange session',()=>{
 const plan=pinPlan(sample(),defaults)!;
 plan.ticket={...plan.ticket,low:17050,high:17360,maxBuyPrice:16947.21,tp1:18000,tp2:19000};
 const first=bar('2024-01-01',16800,17500,17200),next=bar('2024-01-02',17150,17800,17400),later=bar('2024-01-03',17300,17700,17500);
 const market=feed([first,next,later]);
 const current={...sample(),feed:{...sample().feed,sessionDate:'2024-01-03'}};
 const html=renderToStaticMarkup(<PinnedPlanReview pin={plan} current={current} feed={market} benchmark={market} settings={defaults} onClear={()=>{}}/>);
 assert.match(html,/2024-01-02 · Mở 17\.40 nghìn đồng · mở vượt mua tối đa khoảng 450 đồng · lợi suất tại giá mở —/);
 assert.deepEqual(reviewPinnedPlan(plan,feed([first,later]),current,defaults,market).nextOpen,{session:'2024-01-02',open:null,overMax:null});
 assert.equal(reviewPinnedPlan(plan,market,sample(),defaults,market).nextOpen,null);
});
test('pinned plan is a deep snapshot; changing Scanner targets cannot move old entry/SL/TP',()=>{const a=sample(),p=pinPlan(a,defaults)!;a.ticket={...t,tp1:15000,high:11000};const r=reviewPinnedPlan(p,feed([bar('2024-01-02',9900,10200,10000)]),{...a,feed:{...a.feed,sessionDate:'2024-01-02'}},defaults);assert.equal(p.ticket.tp1,12000);assert.equal(r.status,'IN_ZONE');assert.equal(r.samePlan,false);assert.equal(pinPlan(a,defaults,'ABSENT'),null);});
test('pinned plan ignores the pin-day and future bars, reports same-bar ambiguity without invented fills',()=>{const p=pinPlan(sample(),defaults)!,a={...sample(),feed:{...sample().feed,sessionDate:'2024-01-02'}};const r=reviewPinnedPlan(p,feed([bar('2024-01-01',9000,13000,10000),bar('2024-01-02',9400,12100,10000),bar('2024-01-03',1,1e7,1)]),a,defaults);assert.equal(r.events.length,3);assert.ok(r.events.every(e=>e.date==='2024-01-02'));assert.equal(r.status,'INVALIDATED');const html=renderToStaticMarkup(<PinnedPlanReview pin={p} current={a} feed={feed([bar('2024-01-02',9400,12100,10000)])} settings={defaults} onClear={()=>{}}/>);assert.match(html,/Không mô phỏng khớp lệnh/);assert.match(html,/không xác định/);});
test('pinned plan reports changed settings, expiry and unattainable cap separately',()=>{const p=pinPlan(sample(),defaults)!,f=feed([bar('2024-01-01',9900,10100,10000),bar('2024-01-02',9900,10100,10000)]),a={...sample(),feed:{...sample().feed,sessionDate:'2024-01-02'}};assert.equal(reviewPinnedPlan(p,f,a,{...defaults,minRR:2}).status,'CONFIG_CHANGED');p.ticket.validForBars=0;assert.equal(reviewPinnedPlan(p,f,a,defaults).status,'EXPIRED');delete p.ticket.validForBars;p.ticket.maxBuyPrice=9800;assert.equal(reviewPinnedPlan(p,f,a,defaults).status,'NO_EXECUTABLE_PRICE');});
test('near geometric projection yields a transparent thin plan, not an invented further goal; minRR cannot move geometry',()=>{const seed={low:9900,high:10100,sl:9500,targets:[],entrySource:'UNIT',targetSource:'UNIT',projectedTarget:10200,projectedTargetSource:'UNIT DỰ PHÓNG',structure:{entryAnchor:10000,levels:[],atr:100,minProfitPct:3,stopSource:'UNIT'}};const a=makeLongTicket(seed,10000,defaults)!,b=makeLongTicket(seed,10000,{...defaults,minRR:100})!;assert.equal(a.tp1,10200);assert.equal(b.tp1,a.tp1);assert.equal(b.sl,a.sl);assert.match(a.targetSource,/UNIT/);assert.equal(decide({candidate:true,triggerOk:true,countertrend:false,evidence:[],blockers:[],ticket:a} as unknown as Playbook,10000,defaults).decision,'LOW_RR');});
test('no confirmed L-H-higher-L wave means no AB=CD target',()=>{assert.equal(swingProjection(series().slice(0,80),defaults),null);});

import {contextualTargets} from '../src/trade-structure';import type {TargetLevel} from '../src/trade-structure';
const tl=(kind:TargetLevel['kind'],frame:TargetLevel['frame']='D',reactionAtr?:number,barrier=false):TargetLevel=>({value:11000,label:'UNIT',kind,frame,reactionAtr,major:true,barrier});
test('TARGETS-3 separates minor daily pauses from strong swings independently of desired return',()=>{const levels=[tl('SWING','D',2),tl('SWING','D',3),tl('SWING','D',undefined),tl('SWING','W',1),tl('RANGE','D',1)];const q=contextualTargets(levels,true);assert.deepEqual(q.map(x=>x.major),[false,true,true,true,true]);assert.ok(q[0].note?.includes('checkpoint'));assert.ok(levels.every(l=>l.major));assert.deepEqual(contextualTargets(levels,false),levels);});
test('TARGETS-3 never demotes a supplied rejection or key higher-frame DG/Kumo/Kijun',()=>{const levels=[tl('SWING','D',1,true),tl('MA','D',undefined,true),tl('DG','W'),tl('KUMO','M'),tl('KIJUN','W')];assert.ok(contextualTargets(levels,true).every(l=>l.major));});
test('untested moving averages are visible checkpoints in TARGETS-3; conservative policy keeps them as objectives',()=>{const levels=[tl('MA','W'),tl('VP'),tl('TENKAN'),tl('KIJUN')];assert.ok(contextualTargets(levels,true,true).every(l=>!l.major));assert.ok(contextualTargets(levels,false).every(l=>l.major));});
test('strong near swing still limits TP1 in contextual mode; desired R:R never skips it',()=>{const levels=contextualTargets([tl('SWING','D',3.5),{...tl('SWING','D',5),value:15000}],true);const seed={low:9900,high:10100,sl:9600,targets:[],entrySource:'UNIT',targetSource:'UNIT',structure:{levels,atr:100,minProfitPct:3,stopSource:'UNIT'}};assert.equal(makeLongTicket(seed,10000,defaults)!.tp1,11000);assert.equal(makeLongTicket(seed,10000,{...defaults,minRR:99})!.tp1,11000);});
test('same CONT-1 event carries identical target geometry and plan ID across Scanner prefixes',()=>{const c=series(),at=(n:number)=>Date.parse(day(c[n-1].time)+'T17:00:00+07:00'),run=(n:number)=>{const p=c.slice(0,n),ctx=buildContext('AAA',p,p,'BULL',70,DEFAULT_CONFIG);return buildPlaybooks(ctx,[],defaults,[],undefined,undefined,at(n)).find(p=>p.id==='TREND_CONTINUATION')!;},a=run(141),b=run(145);assert.ok(a.ticket);assert.ok(b.ticket);for(const k of ['low','high','sl','tp1','tp2','maxBuyPrice','planId','planSession'] as const)assert.equal(a.ticket[k],b.ticket[k],k);});

test('without a separate target or projection, TARGETS-3 retains the only objective rather than hiding it',()=>{const levels=[tl('MA','W')];assert.equal(contextualTargets(levels,true)[0].major,true);});
