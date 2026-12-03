import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {renderToStaticMarkup} from 'react-dom/server';
import {defaults} from '../src/model';
import type {Feed} from '../src/model';
import type {Candle} from '../src/quant/types';
import {prepareFrame} from '../src/research';
import type {DivEvent} from '../src/research';
import {smartExecutionAt,ruleMembershipAt,historicalEligible} from '../src/strategy-lab/rules';
import {SMART_PRESETS,SMART_WATCH} from '../src/smart-filters';
import type {SmartId} from '../src/smart-filters';
import {buildSignalEvents,createEventContext,confirmedFrameDivergences,prefixFeatures} from '../src/signal-events/engine';
import {computeFeatures} from '../src/quant/indicators';
import {detectDivergence} from '../src/quant/divergence';
import {signalQuality,SIGNAL_RECIPES} from '../src/signal-events/quality';
import {SignalQualityDetails,SignalEventsPanel,eventComparisonKey} from '../src/signal-events/SignalEventsPanel';
import {signalEventsCacheKey} from '../src/signal-events/cache';
const date=(t:number)=>new Date((t+25200)*1000).toISOString().slice(0,10);
function bars(n=300):Candle[]{const out:Candle[]=[];let day=Date.parse('2025-01-01T00:00:00+07:00')/1000;while(out.length<n){const d=new Date(day*1000).getUTCDay();if(d!==5&&d!==6){const close=10000+out.length*10;out.push({time:day,open:close-5,close,high:close+40,low:close-50,volume:1e6});}day+=86400;}return out;}
const feed=(candles:Candle[]):Feed=>({candles,source:'TEST SYNTHETIC ONLY',sessionDate:date(candles.at(-1)!.time),fetchedAt:Date.parse(date(candles.at(-1)!.time)+'T18:00:00+07:00'),cached:true});
function loss(){const c=bars();for(let k=c.length-3;k<c.length;k++){const close=c[k-1].close*(k===c.length-3?.95:.999);c[k]={...c[k],open:close*1.01,close,high:close*1.02,low:close*.999,volume:2e6};}return c;}
test('registry covers all36 strategies with fixed weights summing100 and distinct relevant profiles',()=>{
 assert.ok(SMART_PRESETS.some(p=>p.id==='VSA_STOP_TEST_SOS'));assert.deepEqual(Object.keys(SIGNAL_RECIPES).sort(),SMART_PRESETS.map(p=>p.id).sort());
 for(const r of Object.values(SIGNAL_RECIPES))assert.equal(r.weights.reduce((s,v)=>s+v,0),100);
 assert.notEqual(SIGNAL_RECIPES.BASE_MACD.profile,SIGNAL_RECIPES.MACD_TREND.profile);
 assert.notEqual(SIGNAL_RECIPES.QUIET_FIB.profile,SIGNAL_RECIPES.DONCHIAN_RS.profile);
 assert.notEqual(SIGNAL_RECIPES.RSI_PULLBACK.profile,SIGNAL_RECIPES.BASE_RSI.profile);
 assert.notEqual(SIGNAL_RECIPES.NR7_BREAK.profile,SIGNAL_RECIPES.BB_BREAK.profile);
});
test('a condition that was already true before the window is not manufactured into a new confirmation',()=>{
 const f=feed(bars()),p=buildSignalEvents('AAA',f,f,defaults),{ctx}=createEventContext(f,f,defaults),i=f.candles.length-1;
 assert.equal(smartExecutionAt(ctx,i,'MA_FAST','D').buy,true);assert.equal(ruleMembershipAt(ctx,i,'MA_FAST','D').buy,true);
 assert.equal(p.events.filter(e=>e.origin==='SMART'&&e.ruleId==='MA_FAST').length,0);
 assert.equal(p.events.filter(e=>e.origin==='ADVANCED'&&e.ruleId==='ICHI_D').length,0);
});
test('two closes under MA9 create one warning, and future recovery changes status without rewriting its old score',()=>{
 const c=loss(),f=feed(c),p=buildSignalEvents('AAA',f,f,defaults),losses=p.events.filter(e=>e.ruleId==='MA_LOSS');
 assert.equal(losses.length,1);const e=losses[0];assert.equal(e.age,1);assert.equal(e.confirmedDate,date(c.at(-2)!.time));assert.equal(e.stage,'RISK');assert.equal(e.side,'BEAR');
 const next={...c.at(-1)!,time:c.at(-1)!.time+4*86400,open:c.at(-1)!.close*1.08,close:c.at(-1)!.close*1.1,high:c.at(-1)!.close*1.12,low:c.at(-1)!.close*1.07};
 const after=feed([...c,next]),changed=buildSignalEvents('AAA',after,after,defaults).events.find(x=>x.id===e.id)!;
 assert.deepEqual(changed.quality,e.quality);assert.equal(changed.state,'ENDED');assert.equal(changed.stateDate,date(next.time));
});
test('unclosed last daily candle cannot create events or modify confirmation scores',()=>{
 const c=loss(),f=feed(c),before=buildSignalEvents('AAA',f,f,defaults),next={...c.at(-1)!,time:c.at(-1)!.time+4*86400,close:20000,high:21000,low:9000,volume:9e7};
 const live=feed([...c,next]);live.fetchedAt=Date.parse(date(next.time)+'T14:00:00+07:00');
 const after=buildSignalEvents('AAA',live,live,defaults);assert.equal(after.provisional,true);assert.equal(after.session,before.session);assert.deepEqual(after.events,before.events);
});
test('oscillator-specific depth and leg alter divergence score without rewarding correlated indicator count',()=>{
 const p=prepareFrame(bars(),'D',defaults),i=p.candles.length-1;
 const base={indicator:'RSI',kind:'bull_reg',frame:'D',a:i-18,b:i-3,confirmedAt:i,aTime:p.candles[i-18].time,bTime:p.candles[i-3].time,confirmationTime:p.candles[i].time,aPrice:13000,bPrice:12800,oscA:30,oscB:35} as DivEvent;
 const r={ready:true,buy:true,sell:false,anchor:12800,stop:12800,reason:'synthetic'};
 const weak=signalQuality(p,i,r,SIGNAL_RECIPES.BASE_RSI,'TRIGGER',base),strong=signalQuality(p,i,r,SIGNAL_RECIPES.BASE_RSI,'TRIGGER',{...base,oscA:15,oscB:40});
 assert.ok(strong.score!>weak.score!);assert.equal(weak.terms.length,4);
 const mfi=signalQuality(p,i,r,SIGNAL_RECIPES.BASE_MFI,'TRIGGER',{...base,indicator:'MFI',oscA:25,oscB:30});assert.notDeepEqual(mfi.terms.map(t=>t.max),weak.terms.map(t=>t.max));
 const macd=signalQuality(p,i,r,SIGNAL_RECIPES.BASE_MACD,'TRIGGER',{...base,indicator:'MACD',oscA:-200,oscB:-50});assert.equal(macd.terms[0].unit,'ATR');
});
test('a weekly rule is released on Friday once; a holiday-short Thursday is not known until next period',()=>{
 const start=Date.parse('2018-01-01T00:00:00+07:00')/1000,n=260;
 const daily=Array.from({length:n},(_,w)=>Array.from({length:5},(_,d)=>{const close=20000+w*30;return {time:start+w*7*86400+d*86400,open:close+(w===n-2?100:-100),close,high:close+200,low:close-200,volume:1e6};})).flat();
 const full=feed(daily),thursday=feed(daily.slice(0,-1)),a=buildSignalEvents('AAA',full,full,defaults),b=buildSignalEvents('AAA',thursday,thursday,defaults);
 const event=a.events.find(e=>e.origin==='SMART'&&e.ruleId==='MA_FAST'&&e.frame==='W'&&e.age===0);assert.ok(event);assert.equal(event.confirmedDate,full.sessionDate);assert.equal(b.events.some(e=>e.ruleId==='MA_FAST'&&e.frame==='W'&&e.confirmedDate===thursday.sessionDate),false);
 const monday={...daily.at(-1)!,time:daily.at(-1)!.time+3*86400};const holiday=feed([...daily.slice(0,-1),monday]);
 const late=buildSignalEvents('AAA',holiday,holiday,defaults).events.find(e=>e.origin==='SMART'&&e.ruleId==='MA_FAST'&&e.frame==='W'&&e.age===0);
 assert.ok(late);assert.equal(late.barDate,thursday.sessionDate);assert.equal(late.confirmedDate,holiday.sessionDate);
});
test('pivot awareness uses the confirmation bar, cannot leak the next pivot, and weekly evidence is not repeated daily',()=>{
 const f=feed(bars()),{ctx}=createEventContext(f,f,defaults),i=ctx.daily.length-1,p=ctx.d;
 const e={indicator:'RSI',kind:'bull_reg',frame:'D',a:i-20,b:i-3,confirmedAt:i,aTime:p.candles[i-20].time,bTime:p.candles[i-3].time,confirmationTime:p.candles[i].time,aPrice:13000,bPrice:12900,oscA:25,oscB:35} as DivEvent;
 p.divergences=[e];assert.deepEqual(confirmedFrameDivergences(ctx,i-1,'D'),[]);assert.deepEqual(confirmedFrameDivergences(ctx,i,'D'),[e]);
 const wi=ctx.wIndex[i],available=ctx.wIndex.indexOf(wi);if(available<i){ctx.w.divergences=[{...e,frame:'W',confirmedAt:wi,confirmationTime:ctx.w.candles[wi].time,bPrice:1,aPrice:2}];assert.equal(confirmedFrameDivergences(ctx,i,'W').length,0);}
});
test('quality formulas are bounded, missing values are not rescaled, and preparation is not a forecast',()=>{
 const p=prepareFrame(bars(),'D',defaults),i=p.candles.length-1,r={ready:true,buy:true,sell:false,anchor:p.candles[i].close,stop:9000,reason:'synthetic'};
 for(const recipe of Object.values(SIGNAL_RECIPES)){const q=signalQuality(p,i,r,recipe,'PREPARE');assert.ok(q.score==null||q.score>=0&&q.score<=100);for(const t of q.terms)assert.ok(t.points>=0&&t.points<=t.max);}
 const empty=signalQuality(p,i,r,SIGNAL_RECIPES.QUIET_RANGE,'PREPARE');assert.equal(empty.score,null);assert.equal(empty.coverage,0);
 const q=signalQuality(p,i,r,SIGNAL_RECIPES.BB_WATCH,'PREPARE');assert.ok(q.limits.join(' ').includes('không phải xác suất'));
});
test('reused feature prefixes are identical to recomputation and cannot include a later shock',()=>{
 const c=loss(),i=c.length-4,f=computeFeatures(c),prefix=prefixFeatures(f,i),fresh=computeFeatures(c.slice(0,i+1));
 assert.deepEqual(prefix,fresh);assert.deepEqual(detectDivergence(prefix),detectDivergence(fresh));
 const changed=c.map((b,j)=>j>i?{...b,high:b.high*2,close:b.close*1.8,volume:1e8}:b);
 assert.deepEqual(prefixFeatures(computeFeatures(changed),i),prefix);
});
test('closed monthly context does not release a shortened month before the first next-month session',()=>{
 const c=bars().filter(b=>date(b.time)<'2026-10-01'),base=c.at(-1)!,make=(d:string)=>({...base,time:Date.parse(d+'T00:00:00+07:00')/1000});
 const october=[make('2026-10-28'),make('2026-10-29')],before=feed([...c,...october]),after=feed([...c,...october,make('2026-11-02')]);
 const a=createEventContext(before,before,defaults).ctx,b=createEventContext(after,after,defaults).ctx;
 assert.equal(a.m.candles.some(x=>date(x.time).startsWith('2026-10')),false);
 const j=b.m.candles.findIndex(x=>date(x.time)==='2026-10-29');assert.ok(j>=0);assert.equal(b.mIndex.indexOf(j),b.daily.length-1);
});
test('event cache invalidates on changed history, benchmark, closed-bar availability and rule settings, not risk-budget tweaks',()=>{
 const c=bars(),f=feed(c),feeds={VNINDEX:f,AAA:f},a=signalEventsCacheKey(feeds,['AAA'],defaults,'live');
 assert.equal(a,signalEventsCacheKey(feeds,['AAA'],{...defaults,capital:1e6,risk:.5},'live'));
 assert.notEqual(a,signalEventsCacheKey(feeds,['AAA'],{...defaults,tenkanPeriod:10},'live'));
 const changed=feed(c.map((b,i)=>i===180?{...b,volume:b.volume+1}:b));assert.notEqual(a,signalEventsCacheKey({...feeds,AAA:changed},['AAA'],defaults,'live'));
 assert.notEqual(a,signalEventsCacheKey({...feeds,VNINDEX:changed},['AAA'],defaults,'live'));
 const early={...f,fetchedAt:Date.parse(f.sessionDate+'T14:00:00+07:00')};assert.notEqual(a,signalEventsCacheKey({...feeds,AAA:early},['AAA'],defaults,'live'));
 assert.notEqual(a,signalEventsCacheKey(feeds,['AAA'],defaults,'demo'));
});
test('real saved-provider SMART events match shared rules exactly and W/M events release only at availability',()=>{
 const {feeds}=JSON.parse(fs.readFileSync('docs/entry-audit/provider-sample.json','utf8')),f=feeds.VSC as Feed,bm=feeds.VNINDEX as Feed,{ctx}=createEventContext(f,bm,defaults),p=buildSignalEvents('VSC',f,bm,defaults),last=ctx.daily.length-1;
 assert.ok(p.events.some(e=>e.origin==='SMART'));assert.equal(new Set(p.events.map(e=>e.id)).size,p.events.length);
 for(const e of p.events){assert.ok(e.age>=0&&e.age<=10);assert.ok(e.confirmedDate>=e.barDate);assert.equal(e.confirmationClose,ctx.daily[last-e.age].close);
  if(e.origin==='SMART'){const id=e.ruleId as SmartId,i=last-e.age,hit=e.stage==='PREPARE'?ruleMembershipAt(ctx,i,id,e.frame as 'D'|'W'):smartExecutionAt(ctx,i,id,e.frame as 'D'|'W'),before=e.stage==='PREPARE'?ruleMembershipAt(ctx,i-1,id,e.frame as 'D'|'W'):smartExecutionAt(ctx,i-1,id,e.frame as 'D'|'W');assert.equal(hit.buy,true);assert.equal(before.buy,false);assert.equal(e.eligibleAtConfirmation,historicalEligible(ctx.daily,i,defaults));assert.deepEqual(e.backtest,{id,frame:e.frame});if(e.stage==='PREPARE')assert.ok(SMART_WATCH.has(id));}
  if(e.frame!=='D'){const indices=e.frame==='W'?ctx.wIndex:ctx.mIndex,i=last-e.age;assert.notEqual(indices[i],indices[i-1]);}
 }
});
test('UI distinguishes signal quality from stock strength and blocks global cross-strategy score sorting',()=>{
 const f=feed(loss()),e=buildSignalEvents('AAA',f,f,defaults).events.find(e=>e.ruleId==='MA_LOSS')!;
 const html=renderToStaticMarkup(<SignalQualityDetails e={e}/>);assert.ok(html.includes('Điểm đóng băng'));assert.ok(html.includes('SIG-1'));assert.ok(html.includes('Độ xuyên mốc'));
 const board=renderToStaticMarkup(<SignalEventsPanel analyses={[]} feeds={{}} settings={defaults} scope={[]} mode="live" working={false} onOpen={()=>{}} onWatch={()=>{}}/>);
 for(const x of ['Kích hoạt kỹ thuật gần đây','Chính phiên chốt cuối','cần chọn1 tín hiệu','khác điểm Sức mạnh cổ phiếu','Nâng cao'])assert.ok(board.includes(x),x);
 assert.match(board,/value="strength" disabled=""/);assert.notEqual(eventComparisonKey(e),eventComparisonKey({...e,stage:'TRIGGER'}));
});
test('worker reports per-symbol errors, continues on the next request and rejects mixed Demo provenance',async()=>{
 const before=Object.getOwnPropertyDescriptor(globalThis,'self'),sent:any[]=[],surface:{onmessage?:Function;postMessage:(v:unknown)=>void}={postMessage:v=>sent.push(v)};
 Object.defineProperty(globalThis,'self',{configurable:true,value:surface});
 try{
  await import('../src/signal-events/worker');const f=feed(bars(260));
  surface.onmessage!({data:{type:'configure',settings:defaults,benchmark:f,mode:'live'}});
  surface.onmessage!({data:{job:1,symbol:'MISSING'}});assert.equal(sent.at(-1).symbol,'MISSING');assert.ok(sent.at(-1).error);
  surface.onmessage!({data:{job:2,symbol:'AAA',feed:f}});assert.equal(sent.at(-1).job,2);assert.equal(sent.at(-1).pack.symbol,'AAA');
  surface.onmessage!({data:{job:3,symbol:'DEMO',feed:{...f,source:'DEMO tổng hợp'}}});assert.match(sent.at(-1).error,/Không trộn/);
 }finally{if(before)Object.defineProperty(globalThis,'self',before);else Reflect.deleteProperty(globalThis,'self');}
});
