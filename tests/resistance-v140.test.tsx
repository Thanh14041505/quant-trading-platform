import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import type {Candle} from '../src/quant/types';import type {TargetZone} from '../src/trade-structure';
import {resistanceAt,buildResistanceReport,matchResistance} from '../src/resistance';
import {ResistanceWorkspace,resistanceBadge} from '../src/ResistanceWorkspace';
import {analyze,defaults} from '../src/model';
const zone:TargetZone={low:100,high:100,labels:['TEST ZONE'],major:false};
const base=(n=64):Candle[]=>Array.from({length:n},(_,i)=>({time:Date.parse('2026-07-01T00:00:00+07:00')/1000+i*86400,open:95,high:95.3,low:94.7,close:95,volume:1e6}));
const reject=(c:Candle[],i:number,volume=2e6)=>{c[i]={...c[i],open:99.8,high:100.2,low:98.6,close:98.8,volume};};
const read=(c:Candle[],window:20|40=40)=>resistanceAt(c,zone,window,c.map(()=>1));
test('two independent mature price rejections with volume and recent evidence make a strong barrier;20 and40 may disagree',()=>{
 const c=base();reject(c,31);reject(c,55);const r=read(c);assert.equal(r.grade,'STRONG');assert.equal(r.episodes.length,2);assert.equal(r.qualified,2);assert.equal(r.activeQualified,2);assert.equal(r.status,'OVERHEAD');assert.equal(r.episodes[1].rvol,2);assert.equal(read(c,20).grade,'MODERATE');
});
test('untested is different from weak, and high volume in a region alone cannot manufacture resistance strength',()=>{
 const c=base();assert.equal(read(c).grade,'UNTESTED');c[55]={...c[55],open:99.8,low:99.6,high:100.2,close:100.1,volume:20e6};const r=read(c);assert.equal(r.grade,'THIN');assert.equal(r.qualified,0);assert.ok(r.estimatedVolumePct!>0);assert.ok(r.against.some(v=>v.includes('không chứng minh lực bán')));
});
test('a multi-day encounter is one episode and its first rejection is frozen rather than the largest later volume',()=>{
 const c=base();for(const i of [31,32,33])reject(c,i,i===31?1e6:20e6);const r=read(c);assert.equal(r.episodes.length,1);assert.equal(r.episodes[0].bars,3);assert.equal(r.episodes[0].rvol,1);assert.equal(r.highVolumeRejections,0);assert.notEqual(r.grade,'STRONG');
});
test('RVOL denominator uses exactly20 prior sessions, including warmup before the visible20/40-session window',()=>{
 const c=base();reject(c,25,20e6);const r=read(c);assert.equal(r.episodes[0].rvol,20);assert.equal(r.episodes[0].from,new Date((c[25].time+25200)*1000).toISOString().slice(0,10));
});
test('pending3-session followthrough and missing-volume paths do not count as completed rejection evidence',()=>{
 const c=base();reject(c,31);reject(c,62);const r=read(c);assert.equal(r.qualified,1);assert.ok(r.episodes.at(-1)!.pending);assert.notEqual(r.grade,'STRONG');
 const d=base();reject(d,31);reject(d,55);d[56].volume=0;const q=read(d);assert.equal(q.qualified,1);assert.ok(q.episodes[1].missingPath);assert.notEqual(q.grade,'STRONG');
});
test('two close acceptances retire old reactions; one later qualified rejection cannot revive the old strong grade',()=>{
 const c=base();reject(c,31);reject(c,55);for(const i of [60,61])c[i]={...c[i],open:101,high:102,low:100.5,close:101};let r=read(c);assert.equal(r.status,'RETIRED');assert.equal(r.activeQualified,0);assert.match(resistanceBadge(r),/chờ kiểm thử lại/);
 const longer=base(69);for(let i=0;i<c.length;i++)longer[i]=c[i];reject(longer,64);r=read(longer);assert.equal(r.qualified,3);assert.equal(r.activeQualified,1);assert.equal(r.grade,'MODERATE');assert.equal(r.status,'OVERHEAD');
});
test('a single close above the zone is provisional acceptance, and support tests from above are not counted as resistance touches',()=>{
 const c=base();c[63]={...c[63],open:101,high:102,low:100.8,close:101};const r=read(c);assert.equal(r.status,'ABOVE');assert.equal(r.lastBreak,null);assert.match(resistanceBadge(r),/chờ xác nhận/);
 const d=base();d[50]={...d[50],open:102,high:103,low:101,close:102};d[51]={...d[51],open:102,high:102,low:99.9,close:100};d[52]={...d[52],open:100,high:100.2,low:99.8,close:100};assert.equal(read(d).episodes.length,0);
});
test('volume allocation is bounded and only an explicit uniform H-L estimate, never a scoring term',()=>{
 const c=base();c[55]={...c[55],open:99,high:101,low:99,close:99.8,volume:1e6};const r=read(c);assert.ok(Math.abs(r.estimatedVolumePct!-(.6/2/40*100))<1e-8);assert.equal(r.contactVolumePct,2.5);assert.notEqual(r.grade,'STRONG');
 const zero=base();for(const b of zero)b.volume=0;assert.equal(read(zero).estimatedVolumePct,null);assert.equal(read(zero).grade,'INSUFFICIENT');assert.equal(read(base(19)).grade,'INSUFFICIENT');assert.throws(()=>resistanceAt(c,{...zone,high:99},40));
});
test('fixed-zone prefix evidence cannot consume future bars; each completed episode exposes its actual availability date',()=>{
 const c=base();reject(c,31);reject(c,55);const prefix=c.slice(0,34),before=read(prefix,20);assert.ok(before.episodes[0].pending);const after=read(c.slice(0,35),20);assert.equal(after.episodes[0].pending,false);assert.equal(after.episodes[0].knownDate,new Date((c[34].time+25200)*1000).toISOString().slice(0,10));const changed=c.map((b,i)=>i>=34?{...b,close:1000,high:2000,volume:99e6}:b);assert.deepEqual(read(changed.slice(0,34),20),before);
});
test('real-provider detail has bounded shared20/40 zones, preserves original tickets, and excludes an unfinished daily bar',()=>{
 const x=JSON.parse(fs.readFileSync('docs/entry-audit/provider-sample.json','utf8')),f=x.feeds.POW,a=analyze('POW',f,x.feeds.VNINDEX,defaults,false,false),ticket=JSON.stringify(a.ticket),report=buildResistanceReport(a);assert.ok(report.reads[40].length<=20);assert.equal(report.reads[20].length,report.reads[40].length);assert.equal(JSON.stringify(a.ticket),ticket);
 for(const r of report.reads[40])assert.equal(matchResistance(report.reads[40],r.zone),r);
 const early={...a,feed:{...a.feed,fetchedAt:Date.parse(a.feed.sessionDate+'T14:00:00+07:00')}},p=buildResistanceReport(early);assert.equal(p.excludedIntraday,true);assert.notEqual(p.session,report.session);
});
test('detail UI shows method, individual episodes, volume approximation and the independent role of this layer',()=>{
 const x=JSON.parse(fs.readFileSync('docs/entry-audit/provider-sample.json','utf8')),a=analyze('POW',x.feeds.POW,x.feeds.VNINDEX,defaults,false,false),html=renderToStaticMarkup(<ResistanceWorkspace a={a}/>);
 for(const text of ['Cửa sổ bằng chứng','20 phiên D','40 phiên D','đợt độc lập','phân bổ đều H–L','chưa đổi TP/SL'])assert.ok(html.includes(text),text);assert.ok(!html.includes('undefined'));assert.ok(!html.includes('xác suất vượt 80%'));
});
