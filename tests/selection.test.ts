import test from 'node:test';
import assert from 'node:assert/strict';
import {account,choose,permissions} from '../src/edge/selection.mjs';
import {defaults} from '../src/model';
import {demoSeries} from '../src/quant/demo-data';
import {vnDateFromUnix} from '../src/quant/dates';

test('chọn theo ngành loại chính mã, không đưa thành tích ngoài mẫu vào quyết định',()=>{
 const sample=(x:number,y:number)=>({industry:'A',train:[['X',x],['Y',y]].map(([id,v])=>[id,{size:18,train:v,trainExcess:v,trainHeavy:v,trainTrim:v}])});
 const a=sample(9,1),b=sample(1,2),c=sample(1,2);
 const [r]=choose([a,b,c]);
 assert.equal(r.common,'X');assert.equal(r.own,'X');assert.equal(r.sector,'Y');
 assert.equal(choose([a,b])[0].sector,null);
 assert.equal(choose([sample(-1,-1)])[0].own,null);
});

test('giới hạn lô, giữ tiền không đủ vốn và không lựa riêng lệnh thoát sớm ở cuối mẫu',()=>{
 const trade={state:'done',start:30,end:40,risk:1000,debit:20000,credit:22000};
 const run=(capital:number,start=30,end=40)=>account([{...trade,start,end}],30,60,{...defaults,capital},{entry:'OPEN',duration:10});
 assert.ok(Math.abs(run(1e8).net!-2)<1e-8);
 assert.equal(run(1e5).skipped,1);assert.equal(run(1e8,50,55).n,0);
 assert.equal(run(1e8,32,61).net,null);
});

test('quyền mua lấy bản đầu sau chốt, không ghi bù và không lẫn demo',()=>{
 const index=demoSeries('VNINDEX',300,Date.parse('2026-12-11T16:00:00+07:00'));
 const day=vnDateFromUnix(index.at(-2)!.time),cutoffICT=day+'T15:00:00+07:00';
 const run=(id:string,ms:number)=>({id,snapshot:{mode:'live',asOf:day,cutoffICT},observedAt:Date.parse(cutoffICT)+ms,
  records:[{symbol:id,finalTicket:{},finalStatus:'READY',runId:id}]});
 assert.deepEqual([...permissions(index,[run('A',-1),run('C',9000),run('B',100)],false).get(day)],['B']);
 assert.equal(permissions(index,[run('A',0)],true).size,0);
});
