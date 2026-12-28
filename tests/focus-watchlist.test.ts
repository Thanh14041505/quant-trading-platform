import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_WATCHLIST,FULL_WATCHLIST,LEGACY_FULL_WATCHLIST,WATCHLIST_ADDED} from '../src/quant/config';
import {SCREENSHOT_WATCHLIST,TYPED_WATCHLIST,REQUESTED_WATCHLIST} from '../src/quant/watchlist-additions';
import {analyze,demoFeeds,defaults,parseWatchlist} from '../src/model';
import type {Analysis,Feed} from '../src/model';
import {makeLongTicket} from '../src/execution';
import {focusRead,buildFocusReport} from '../src/focus';
import {saveFeeds,restoreFeeds,restoreLargeFeeds} from '../src/data';
import {readFileSync} from 'node:fs';
const demo=demoFeeds(['FPT'],400),template=analyze('FPT',demo.FPT,demo.VNINDEX,defaults,true);
function scenario(symbol='FPT'):{a:Analysis;benchmark:Feed;asOf:string}{
 const a=structuredClone(template),lastTime=a.feed.candles.at(-1)!.time;
 const c=Array.from({length:400},(_,i)=>({time:lastTime-(399-i)*86400,open:9000+i*2.5,close:9000+i*2.5,high:9050+i*2.5,low:8950+i*2.5,volume:1e6}));
 c[c.length-1]={...c.at(-1)!,open:9970,close:10000,high:10100,low:9900};
 const bm=c.map((b,i)=>({...b,open:1000+i*.05,close:1000+i*.05,high:1000+i*.05+.5,low:1000+i*.05-1}));
 const asOf=new Date(lastTime*1000).toLocaleDateString('en-CA',{timeZone:'Asia/Ho_Chi_Minh'}),benchmark={...a.feed,candles:bm,source:'test-price',sessionDate:asOf};
 a.feed={...a.feed,candles:c,source:'test-price',sessionDate:asOf};a.row.symbol=symbol;a.row.price=10000;a.row.status='OK';a.row.regime='BULL';a.row.sessionDate=asOf;a.hasBenchmark=true;a.cmf=.12;a.decision='BUY_NOW';a.primaryId='MA_BB';
 Object.assign(a.technical.bands.D,{ma9:10000,ma20:9900,maBase:true,squeeze:true,maLoss:false,percentile:10});a.technical.dgBroken=[];a.technical.strongResistance=null;
 a.research.frames.D.divergences=[];a.ticket=makeLongTicket({low:9900,high:10100,sl:9500,targets:[11200,12000],entrySource:'test',targetSource:'test'},10000,defaults);
 a.playbooks=[{...a.playbooks[0],id:'MA_BB',candidate:true,triggerOk:true,blockers:[],decision:'BUY_NOW',ticket:a.ticket}];if(a.row.smc)a.row.smc.held='HOLD';
 return {a,benchmark,asOf};
}
test('expanded universe is exactly the deduplicated union; every supplied code remains present',()=>{
 const union=new Set([...LEGACY_FULL_WATCHLIST,...SCREENSHOT_WATCHLIST,...TYPED_WATCHLIST,...REQUESTED_WATCHLIST]);
 assert.deepEqual(FULL_WATCHLIST,[...union]);assert.equal(WATCHLIST_ADDED.length,union.size-LEGACY_FULL_WATCHLIST.length);
 for(const s of [...LEGACY_FULL_WATCHLIST,...SCREENSHOT_WATCHLIST,...TYPED_WATCHLIST,...REQUESTED_WATCHLIST])assert.ok(FULL_WATCHLIST.includes(s),s);
 assert.deepEqual(FULL_WATCHLIST.slice(0,LEGACY_FULL_WATCHLIST.length),LEGACY_FULL_WATCHLIST);assert.ok(FULL_WATCHLIST.includes('CK8'));assert.ok(FULL_WATCHLIST.includes('HIO'));assert.ok(FULL_WATCHLIST.includes('CQN'));assert.ok(!FULL_WATCHLIST.includes('CON'));
 assert.equal(parseWatchlist([...FULL_WATCHLIST,'ZZTEST','FPT'].join(',')).length,FULL_WATCHLIST.length+1);
});
test('bốn mã mới xuất hiện đúng một lần trong rổ mặc định và rổ rộng',()=>{
 for(const symbol of ['L14','THD','HTN','VCP']){
  assert.equal(parseWatchlist(defaults.watchlist).filter(s=>s===symbol).length,1);
  assert.equal(FULL_WATCHLIST.filter(s=>s===symbol).length,1);
 }
 assert.equal(DEFAULT_WATCHLIST.length,24);
 assert.equal(FULL_WATCHLIST.length,358);
});
test('watchlist accepts more than300 and caps at1000, with no truncation',()=>{
 assert.equal(parseWatchlist(FULL_WATCHLIST.join(',')).length,FULL_WATCHLIST.length);const many=Array.from({length:1000},(_,i)=>'Z'+i);assert.equal(parseWatchlist(many.join(',')).length,1000);assert.throws(()=>parseWatchlist([...many,'EXTRA'].join(',')));
});
test('focus accepts an executable candidate without changing its original ticket or decision',()=>{
 const {a,benchmark,asOf}=scenario(),before=JSON.stringify(a),r=focusRead(a,benchmark,defaults,asOf);
 assert.equal(r.eligible,true);assert.equal(r.buy,'READY');assert.ok(r.score>=60&&r.score<=100);assert.ok(r.score<=r.coverage);assert.equal(JSON.stringify(a),before);assert.equal(r.held,'HOLD');
});
test('a good base without executable levels stays WAIT and never invents a buy ticket',()=>{
 const {a,benchmark,asOf}=scenario();a.ticket=null;a.decision='NO_PLAN';a.playbooks[0].ticket=null;const r=focusRead(a,benchmark,defaults,asOf);assert.ok(r.eligible);assert.equal(r.buy,'WAIT');assert.equal(a.ticket,null);
});
test('a confirmed breakout can remain a focus candidate after its Bollinger squeeze has expanded',()=>{
 const {a,benchmark,asOf}=scenario();a.technical.bands.D.maBase=false;a.technical.bands.D.squeeze=false;a.technical.dgTest=[];if(a.row.smc)a.row.smc.retestOk=false;a.primaryId='BREAKOUT';a.playbooks[0].id='BREAKOUT';
 const r=focusRead(a,benchmark,defaults,asOf);assert.equal(r.eligible,true);assert.equal(r.buy,'READY');assert.equal(r.terms[1].points,15);
});
test('focus rejects stale, low-liquidity and extended setups, and never promotes bad reward/risk',()=>{
 const {a,benchmark,asOf}=scenario();let b=structuredClone(a);b.feed.sessionDate='2020-01-01';assert.equal(focusRead(b,benchmark,defaults,asOf).buy,'NO_NEW');
 b=structuredClone(a);for(const c of b.feed.candles)c.volume=1000;assert.equal(focusRead(b,benchmark,defaults,asOf).eligible,false);
 b=structuredClone(a);b.decision='EXTENDED';assert.equal(focusRead(b,benchmark,defaults,asOf).buy,'NO_NEW');
 b=structuredClone(a);b.ticket!.tp1=10050;assert.equal(focusRead(b,benchmark,defaults,asOf).buy,'WAIT');
 b=structuredClone(a);b.playbooks[0].triggerOk=false;assert.equal(focusRead(b,benchmark,defaults,asOf).buy,'WAIT');
 b=structuredClone(a);b.feed.candles.splice(-10,1);assert.equal(focusRead(b,benchmark,defaults,asOf).eligible,false);
 b=structuredClone(a);b.feed.candles.at(-1)!.volume=0;assert.equal(focusRead(b,benchmark,defaults,asOf).buy,'NO_NEW');
});
test('MA loss and confirmed bearish divergence redirect to management, not a fresh buy',()=>{
 const {a,benchmark,asOf}=scenario();a.technical.bands.D.maLoss=true;let r=focusRead(a,benchmark,defaults,asOf);assert.equal(r.eligible,false);assert.equal(r.held,'REDUCE');
 a.technical.bands.D.maLoss=false;const time=a.feed.candles.at(-1)!.time;a.research.frames.D.divergences=[{indicator:'RSI',kind:'bear_reg',frame:'D',a:370,b:390,confirmedAt:393,aTime:time-25*86400,bTime:time-9*86400,confirmationTime:time-6*86400,aPrice:10100,bPrice:10200,oscA:70,oscB:60}];a.cmf=-.1;
 // Cùng một phân kỳ từng chỉ báo, cờ tắt phải giống b439079.
 assert.ok(focusRead(a,benchmark,defaults,asOf).exclusions.some(x=>x.includes('Phân kỳ âm')));
 const unified={...defaults,alphaDivUnified:true};
 assert.ok(!focusRead(a,benchmark,unified,asOf).exclusions.some(x=>x.includes('Phân kỳ âm')));a.bearVeto=true;
 r=focusRead(a,benchmark,unified,asOf);assert.equal(r.buy,'NO_NEW');assert.equal(r.held,'REDUCE');assert.ok(r.exclusions.some(x=>x.includes('Phân kỳ âm')));
});
test('market policy blocks full buys in BEAR, all new buys in STRONG_BEAR, and requires explicit PROBE permission',()=>{
 const {a,benchmark,asOf}=scenario();a.row.regime='BEAR';assert.equal(focusRead(a,benchmark,defaults,asOf).buy,'WAIT');a.decision='PROBE';assert.equal(focusRead(a,benchmark,defaults,asOf).buy,'WAIT');assert.equal(focusRead(a,benchmark,{...defaults,allowCountertrend:true},asOf).buy,'PROBE');a.row.regime='STRONG_BEAR';assert.equal(focusRead(a,benchmark,{...defaults,allowCountertrend:true},asOf).buy,'NO_NEW');
});
test('shortlist is capped, deterministic, may be empty and never fills with failed candidates',()=>{
 const {a,benchmark,asOf}=scenario(),rows=Array.from({length:20},(_,i)=>{const v=structuredClone(a);v.row.symbol='S'+i;return v;});const r=buildFocusReport(rows,benchmark,defaults,{asOf});assert.equal(r.shortlist.length,10);assert.deepEqual(r.shortlist,buildFocusReport([...rows].reverse(),benchmark,defaults,{asOf}).shortlist);
 for(const v of rows)v.decision='EXTENDED';assert.equal(buildFocusReport(rows,benchmark,defaults,{asOf}).shortlist.length,0);
});
test('unavailable browser persistence reports failure instead of pretending an in-memory save is durable',async()=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),store=new Map<string,string>();
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>store.get(k)||null,setItem:(k:string,v:string)=>store.set(k,v)}});
 try{const {a,benchmark}=scenario(),feeds={FPT:a.feed,VNINDEX:benchmark};await assert.rejects(saveFeeds(feeds),/IndexedDB/);assert.equal(store.has('tplus.snapshot'),false);
  store.set('tplus.snapshot',JSON.stringify({version:1,feeds}));assert.deepEqual(restoreFeeds(),feeds);assert.deepEqual(await restoreLargeFeeds(),feeds);
 }finally{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else delete (globalThis as any).localStorage;}
});
test('real OCB moved past its old entry is excluded from the next-session shortlist',t=>{
 t.mock.method(Date,'now',()=>Date.parse('2026-10-25T10:00:00+07:00'));
 const f=JSON.parse(readFileSync(new URL('./fixtures/ocb-2026-10-23.json',import.meta.url),'utf8'));
 const feed=(rows:number[][]):Feed=>({candles:rows.map(([time,open,high,low,close,volume])=>({time,open,high,low,close,volume})),source:f.source,sessionDate:f.session,cached:false,fetchedAt:Date.now()});
 const benchmark=feed(f.VNINDEX),a=analyze('OCB',feed(f.OCB),benchmark,defaults),r=buildFocusReport([a],benchmark,defaults,{asOf:'2026-10-25'});
 assert.equal(a.row.price,10800);assert.equal(a.decision,'EXTENDED');assert.equal(r.shortlist.length,0);assert.equal(r.reads[0].buy,'NO_NEW');assert.ok(r.reads[0].exclusions.some(x=>x.includes('Không')||x.includes('không mua đuổi')));
});

test('research-only freeze rerun rechecks R:R and independent veto; default remains frozen',()=>{
 const {a,benchmark,asOf}=scenario();
 a.row.regime='STRONG_BEAR';
 const original=focusRead(a,benchmark,defaults,asOf);
 assert.equal(original.buy,'NO_NEW');
 const without=()=>focusRead(a,benchmark,defaults,asOf,'STRONG_BEAR',a.feed.fetchedAt,{ignoreMarketFreeze:true});
 assert.equal(without().buy,'READY');
 a.ticket=makeLongTicket({low:9900,high:10100,sl:9500,targets:[10080],entrySource:'boundary test',targetSource:'boundary test'},10000,defaults);
 assert.equal(without().buy,'WAIT');
 a.technical.bands.D.maLoss=true;
 assert.equal(without().buy,'NO_NEW');
 assert.equal(focusRead(a,benchmark,defaults,asOf).buy,'NO_NEW');
});

import {freezeDecision,scannerDefaults} from '../src/portfolio/scanner';
test('Ý định bán có hai cờ độc lập và đều cần phiên hợp lệ',()=>{
 const {a}=scenario();
 a.row.status='OK';a.scanGates=[];a.priceBasis=undefined;
 const read=(alphaExitMa9=false)=>freezeDecision(a,undefined,scannerDefaults,{...defaults,alphaExitMa9}).sell;
 for(const signal of ['SELL','EXIT','HOLD'] as const){
  a.row.consensus.signal=signal;
  a.bearVeto=false;a.technical.bands.D.maLoss=false;
  assert.equal(read(),signal!=='HOLD');
  assert.equal(read(true),false);
  a.bearVeto=true;
  assert.equal(read(true),true);
  assert.equal(read(),signal!=='HOLD');
 }
 a.feed.candles.at(-1)!.volume=0;
 assert.equal(read(true),false);
});
