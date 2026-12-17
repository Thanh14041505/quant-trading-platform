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
