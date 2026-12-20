import test from 'node:test';
import assert from 'node:assert/strict';
import {foreignFlow,realFlowScore,proprietaryFlow} from '../src/money-flow/real-flow';
import {scoreGroup} from '../src/recommend/engine';
import {TPLUS_RANK} from '../src/recommend/config';
test('REAL-1 · báo cáo phải đủ ngày, chuẩn hóa trên khớp lệnh và bỏ trọng số thiếu',()=>{
 const rows=Array.from({length:10},(_,i)=>({date:String(i),symbol:'AAA',f:20,p:-20}));
 const values=new Map(rows.map(r=>[r.date,200]));
 const x=foreignFlow(rows,values,10)!;
 assert.equal(x.netRatio,.1);
 assert.equal(x.streak,10);
 assert.ok(realFlowScore(x)!>realFlowScore(proprietaryFlow(rows,values,10))!);
 assert.equal(foreignFlow(rows.slice(1),values,10),null);
 const value={label:'a',v:1,detail:''};
 const g=scoreGroup(TPLUS_RANK,{strength:value,pattern:value,rank:value});
 assert.equal(g.score,100);
 assert.equal(g.bars.reduce((a,b)=>a+b.max,0),100);
});

import {actorFacts} from '../src/money-flow/real-flow';
test('actor facts do not turn a negative foreign report or an unknown proprietary report into proxy buying',()=>{
 const calendar=Array.from({length:10},(_,i)=>'2026-01-'+String(i+1).padStart(2,'0'));
 const source={source:'fixture',fetchedAt:10};
 const rows=calendar.map((date,i)=>({symbol:'AAA',date,f:-100,p:i===5?null:50,fSource:source,pSource:source}));
 const f=actorFacts(rows,calendar,10,10,'f'),p=actorFacts(rows,calendar,10,10,'p');
 assert.equal(f.net,-1000);assert.equal(f.covered,10);assert.equal(f.availableForResearch,true);
 assert.equal(p.net,null);assert.equal(p.covered,9);
 assert.equal(actorFacts([...rows,rows[0]],calendar,10,10,'f').net,null);
 assert.equal(actorFacts(rows,calendar,9,10,'f').net,null);
 assert.equal(actorFacts(rows.map(r=>({...r,fSource:undefined})),calendar,10,10,'f').availableForResearch,false);
});
