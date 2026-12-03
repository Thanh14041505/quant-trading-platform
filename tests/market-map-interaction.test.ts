import test from 'node:test';
import assert from 'node:assert/strict';
import {correlationGroups} from '../src/market-map/groups.mjs';
import {INITIAL_VIEW,zoomView,panView} from '../src/market-map/viewport.mjs';
import {correlationMatrix} from '../src/market-map/engine.mjs';
test('zoom anchors cursor, bounds magnification and pan preserves scale',()=>{
 const v=zoomView(INITIAL_VIEW,2,300,200);assert.deepEqual(v,{k:2,tx:-300,ty:-200});
 assert.equal((300-v.tx)/v.k,300);assert.equal((200-v.ty)/v.k,200);
 assert.deepEqual(panView(v,30,-20),{k:2,tx:-270,ty:-220});
 assert.equal(zoomView(v,100,0,0).k,20);assert.deepEqual(zoomView(v,.01,0,0),INITIAL_VIEW);
});
test('complete link rejects transitive chains and includes exact threshold without rounding',()=>{
 const d={labels:['VNINDEX','A','B','C','D'],cells:[[1,1,1,1,1],[1,1,.7,.54,null],[1,.7,1,.65,null],[1,.54,.65,1,.55],[1,null,null,.55,1]],n:60};
 const r=correlationGroups(d,.55);assert.equal(r.pairCount,3);assert.ok(r.groups.some(g=>g.symbols.join(',')==='A,B'));assert.ok(r.groups.every(g=>!g.symbols.includes('VNINDEX')));
 for(const g of r.groups)for(const a of g.symbols)for(const b of g.symbols)assert.ok(d.cells[d.labels.indexOf(a)][d.labels.indexOf(b)]!>=.55);
 assert.equal(correlationGroups(d,.7).pairCount,1);assert.throws(()=>correlationGroups(d,.54));
});
test('six stocks form one group only when every pair qualifies; no signal for zero variance',()=>{
 const symbols=['CII','DXG','CEO','PDR','TCH','DIG'];const d={labels:symbols,cells:symbols.map((_,i)=>symbols.map((_,j)=>i===j?1:.6)),n:120};
 const r=correlationGroups(d,.55);assert.equal(r.groups.length,1);assert.equal(r.groups[0].symbols.length,6);assert.equal(r.groups[0].pairs,15);assert.equal(correlationGroups(d,.65).groups.length,0);
 const empty=correlationGroups({labels:['A','B'],cells:[[null,null],[null,null]],n:60});assert.equal(empty.pairCount,0);
});
test('group search covers beyond top24 and requires exact common return sessions',()=>{
 const candles=Array.from({length:22},(_,i)=>({time:1700000000+i*86400,open:100+i,high:110+i,low:90+i,close:100+i+(i%3),volume:1000}));
 const stocks=Array.from({length:35},(_,i)=>({symbol:'S'+i,avgValue:100-i,candles}));
 stocks.push({symbol:'MISSING',avgValue:999,candles:candles.slice(1,10)});
 const all=correlationMatrix(stocks,candles,{window:20,limit:1000});const display=correlationMatrix(stocks,candles,{window:20,limit:24});
 assert.equal(display.labels.length,25);assert.equal(all.omitted,1);const g=correlationGroups(all,.7);assert.equal(g.eligible,35);assert.equal(g.groups[0].symbols.length,35);assert.equal(g.pairCount,595);
});
test('dense 352-stock group calculation remains bounded',()=>{
 const labels=Array.from({length:352},(_,i)=>'S'+String(i).padStart(3,'0'));const r=correlationGroups({labels,cells:labels.map((_,i)=>labels.map((_,j)=>i===j?1:.8)),n:120},.7);
 assert.equal(r.groupCount,1);assert.equal(r.groups[0].symbols.length,352);assert.equal(r.pairCount,61776);assert.equal(r.pairs.length,100);
});
