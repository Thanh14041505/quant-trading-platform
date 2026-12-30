import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compete,attribution} from '../src/capital/coach.mjs';
import {defaults} from '../src/model';
const day='2026-12-29',next='2026-12-30';
const ticket={shares:2000,low:19000,high:20000,maxBuyPrice:20000,sl:18000,tp1:24000,tp2:null};
const d={runId:'id',finalTicket:ticket,finalStatus:'READY',symbol:'FPT',selectedId:'a',candidates:[{id:'a',name:'MA'}]};
const quotes=[{symbol:'FPT',industry:'A',price:19500}];
test('Ngân sách theo vé có trần và không phân bổ khi thiếu SL hoặc sai revision',()=>{
 const book={day,parent:'id',short:[{symbol:'FPT',tier:'BUY',rr:2,stop:18000}],profiles:new Map([['FPT',{decision:d}]])};
 const run=(portfolio:any=null)=>compete(book,portfolio,quotes,defaults,1e8);
 const result=run()!;
 assert.ok(result.orders[0].amount<=15e6&&result.cash>=0);
 assert.equal(run({rows:[],missing:[],stopRisk:null}),null);
 book.parent='khác';
 assert.equal(run()?.orders.length,0);
});
test('Chỉ quy chiếu lượt mua về vé cùng mã, chốt trước khi mua. Bán từng phần tính cả phí',()=>{
 const text=day.replace('29','30')+',FPT,MUA,200,20400,2000\n'+next+',FPT,BAN,100,17500,3000';
 const index=[day,next].map(date=>({time:Date.parse(date)/1000}));
 const run=(hour:string)=>attribution(text,next,[{id:'id',snapshot:{mode:'live',asOf:day,cutoffICT:day+'T15:00:00+07:00',scope:['FPT']},records:[d],observedAt:Date.parse(next+'T'+hour+':00+07:00')}],index,'live',quotes);
 const result=run('08:30');
 assert.equal(result.chases,1);assert.equal(result.below,1);assert.equal(result.methods?.[0].pnl,-294000);
 assert.equal(run('09:00').matched,0);
});
