import {test} from 'node:test';
import assert from 'node:assert/strict';
import {changes,exitDays,summarizeTurns,cycleStudy} from '../src/edge/cycle.mjs';
import {connect,baseline,retain,prior} from '../src/edge/cycle-watch.mjs';
import {defaults} from '../src/model';
import {demoSeries} from '../src/quant/demo-data';
import {phaseLeaders} from '../src/edge/phase-leaders.mjs';

test('lần đầu sau cực gần nhất kể cả đi qua trung tính, không nối qua đoạn mất dữ liệu',()=>{
 const states=['STRONG_BEAR','BEAR','NEUTRAL','BULL','NEUTRAL','BULL','STRONG_BULL','BULL','NEUTRAL',null,'BEAR'];
 const events=changes(states);
 assert.deepEqual(events.filter(e=>e.to==='BULL').map(e=>e.via),['STRONG_BEAR',null,'STRONG_BULL']);
 assert.equal(events.at(-1)?.start,8);
 assert.deepEqual(changes(states.slice(0,4)),events.slice(0,3));
 assert.deepEqual(exitDays(states,0,8),{change:3,weak:4});
 assert.deepEqual(exitDays(['STRONG_BULL','BULL','BULL','BULL','NEUTRAL'],0,5),{change:3,weak:4});
 assert.equal(exitDays(['BEAR',null],0,2),null);
});

test('cùng mã và ngày cho mọi cách bán, ngành đủ 3 mã và bình quân theo lần',()=>{
 const series=(start:number,count:number,net:number)=>({start,from:'BEAR',to:'BULL',via:'STRONG_BEAR',day:String(start),
  rows:Array.from({length:count},(_,i)=>({name:String(i),industry:'NH',net,fast:net-1,change:net-2,weak:net-3,mae:-6,
   start,end:start+61,excess:net-2,heavy:net-1,weakDays:5,fastDays:6}))});
 const events=[series(0,3,10),series(30,6,2),series(62,2,0),series(90,0,4)];
 const r=summarizeTurns(events,'STRONG_BEAR','BULL',true);
 assert.equal(r.total,4);assert.equal(r.basket?.n,3);assert.equal(r.basket?.net,4);
 assert.equal(r.sectors[0].net,6);assert.equal(r.sectors[0].fast,5);assert.equal(r.sectors[0].weak,3);
 assert.equal(r.sectors[0].separate,1);assert.equal(r.basket?.separate,2);
 assert.equal(summarizeTurns(events,'STRONG_BEAR','BULL').basket,null);
});

test('phát lại đủ hạn và bỏ nến chưa hoàn tất kể cả khi T+ đã bán',()=>{
 const index=demoSeries('VNINDEX',850,Date.parse('2026-12-11T16:00:00+07:00'));
 const quotes=[{symbol:'ACB',industry:'NH',sessions:index.map((b,i)=>({...b,open:20000,close:20000+200*Math.sin(i/23),low:19700,high:20300,volume:2e6}))}];
 const input={quotes,index,settings:defaults};
 const events=cycleStudy(input,60);
 assert.ok(events.some(e=>e.rows.length));
 for(const e of events)for(const r of e.rows){
  assert.equal(r.end,e.start+61);assert.ok(r.weakDays>=3);assert.equal(r.fastDays,10);
  assert.ok(r.net<0);assert.ok(Math.abs(r.mae+1.5)<1e-6);
 }
 assert.ok(cycleStudy(input,756).every(e=>!e.rows.length));
 const phase=phaseLeaders(input);
 const report={current:phase.current,day:phase.day,stocks:[],failed:[]};
 assert.ok(baseline(phase,report));assert.equal(baseline(phase,{...report,day:'autre'}),null);
});

test('lưu lần đầu, không nhìn cùng phiên hoặc tương lai, giới hạn 10 phiên',()=>{
 const all=Array.from({length:11},(_,i)=>({day:'2026-12-'+(10+i)}));
 const history=all.reduce((a,b)=>retain(a,b),[] as typeof all);
 assert.equal(history.length,10);
 assert.equal(retain(history,{...all[10],v:1}),history);
 assert.equal(prior(history,all[9].day,all[9].day),undefined);
 assert.equal(prior(history,all[9].day,all[10].day),undefined);
 assert.equal(prior(history,all[9].day,all[8].day),all[8]);
});

test('chỉ đối chiếu đúng mã, pha, kỳ, ngành, tín hiệu và vé cuối cùng cùng ngày',()=>{
 const key='BULL,60,ACB',item={industry:'NH',without:4};
 const now={day:'2026-12-31',plans:{[key]:item},active:{[key]:['EMA9']},current:'BULL'};
 const old={...now,day:'2026-12-30',active:{}};
 const profile={short:{tier:'BUY'},decision:{finalStatus:'READY',finalTicket:true}};
 const book={day:now.day,profiles:new Map([['ACB',profile]])};
 const stocks=[{symbol:'ACB',latest:{warnings:[],ids:['EMA9']}}];
 const check=(before:unknown,extra={})=>connect({now,stocks,before,book,facts:null,settings:defaults,...extra})[0];
 assert.equal(check(null).ticket,false);assert.equal(check(old).ticket,true);
 assert.equal(check(old).fresh,true);assert.equal(check({...old,active:now.active}).fresh,false);
 assert.equal(check({...old,plans:{[key]:{industry:'Khác'}}}).ticket,false);
 assert.equal(check({...old,plans:{'BEAR,60,ACB':item}}).ticket,false);
 assert.equal(check(old,{book:{...book,day:old.day}}).ticket,false);
 assert.equal(check(old,{stocks:[{symbol:'ACB',latest:{warnings:['Gãy nền']}}]}).ticket,false);
 profile.decision.finalStatus='BLOCKED';assert.equal(check(old).ticket,false);
});
