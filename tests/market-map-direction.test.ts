import test from 'node:test';
import assert from 'node:assert/strict';
import {supplyDirection} from '../src/market-map/direction.mjs';
const point=(dx:number,dy:number)=>({demand:.01,stretch:.02,trail:Array.from({length:6},(_,i)=>({date:`2026-10-${String(12+i).padStart(2,'0')}`,demand:.01-dx+dx*i/5,stretch:.02-dy+dy*i/5}))});
test('near-axis direction uses five intervals rather than the sign of current coordinates',()=>{
 const better=supplyDirection(point(.04,.4)),worse=supplyDirection(point(-.04,-.4));
 assert.equal(better.kind,'IMPROVING');assert.equal(better.glyph,'↗');assert.equal(worse.kind,'WEAKENING');assert.equal(worse.glyph,'↙');
 assert.ok(Math.abs(better.dx!-.04)<1e-10);assert.equal(better.first,'2026-10-12');assert.equal(better.last,'2026-10-17');
});
test('opposing axes remain mixed instead of manufacturing an improving score',()=>{
 const a=supplyDirection(point(.04,-.4)),b=supplyDirection(point(-.04,.4));
 assert.equal(a.kind,'MIXED');assert.equal(a.glyph,'↘');assert.ok(a.label.includes('Cầu cải thiện'));assert.equal(b.kind,'MIXED');assert.equal(b.glyph,'↖');
});
test('deadbands avoid magnifying insignificant moves; one material axis still has a direction',()=>{
 assert.equal(supplyDirection(point(.001,.01)).kind,'FLAT');assert.equal(supplyDirection(point(.001,.01)).glyph,'·');
 assert.equal(supplyDirection(point(.04,.01)).glyph,'→');assert.equal(supplyDirection(point(.001,-.4)).glyph,'↓');
});
test('missing, nonfinite, duplicate, unsorted or mismatched endpoints cannot invent a direction',()=>{
 const a=point(.04,.4);const shorter={...a,trail:a.trail.slice(1)};assert.equal(supplyDirection(shorter).available,false);
 const missing=structuredClone(a);missing.trail[2].demand=NaN;assert.equal(supplyDirection(missing).available,false);
 const dup=structuredClone(a);dup.trail[2].date=dup.trail[1].date;assert.equal(supplyDirection(dup).available,false);
 const rev={...a,trail:[...a.trail].reverse()};assert.equal(supplyDirection(rev).available,false);
 assert.equal(supplyDirection({...a,demand:1}).available,false);
 assert.equal(supplyDirection({...a,supplyTrendStable:false}).available,false);
});
