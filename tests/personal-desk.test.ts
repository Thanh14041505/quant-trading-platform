import test from 'node:test';
import assert from 'node:assert/strict';
import {alerts,readJournal,observation,nearPlans,concentration,rotation,drift} from '../src/capital/desk.mjs';
import {demoSeries} from '../src/quant/demo-data';
import {vnDateFromUnix} from '../src/quant/dates';
import {defaults} from '../src/model';

const at=Date.parse('2026-12-11T16:00:00+07:00');
const index=demoSeries('VNINDEX',200,at);
const day=vnDateFromUnix(index.at(-1)!.time);
const quotes=['FPT','AAA','BBB'].map(symbol=>{
 const sessions=demoSeries(symbol,200,at);
 return {symbol,sessions,price:sessions.at(-1)!.close,industry:'A',avgValue20:5e9};
});
const feeds=Object.fromEntries([...quotes.map(q=>[q.symbol,{candles:q.sessions,sessionDate:day,fetchedAt:at,source:'VCI'}]),['VNINDEX',{candles:index,sessionDate:day,fetchedAt:at,source:'VCI'}]]);

test('chỉ báo đúng một cổng cuối, loại mã đóng băng và mã chưa rõ',()=>{
 const row={symbol:'FPT',tier:'PRICE',distanceSL:2,frozen:false};
 const gate={scope:'FINAL',severity:'BLOCKER',result:'FAIL',reason:'Giá'};
 const count=(gates:unknown[],p=row)=>nearPlans({short:[p],profiles:new Map([['FPT',{decision:{gates}}]])}).length;
 assert.equal(count([gate]),1);
 assert.equal(count([gate,gate]),0);
 assert.equal(count([{...gate,result:'UNKNOWN'}]),0);
 assert.equal(count([gate],{...row,frozen:true}),0);
});

test('không lẫn nhật ký demo, giữ nhận định gốc, mốc mới thay mốc cũ',()=>{
 const p={symbol:'FPT',day,decision:{id:'xx',finalStatus:'WAIT',price:12000},why:'Chờ'};
 const note=observation(p,{below:13000,above:15000,note:'A'});
 const raw=JSON.stringify({mode:'demo',version:1,notes:[note],splits:[]});
 assert.throws(()=>readJournal(raw,'live'));
 assert.equal(readJournal(raw,'demo').notes.length,1);
 const book={profiles:new Map([['FPT',p]]),day};
 assert.equal(alerts(book,[note]).length,1);
 assert.equal(alerts(book,[note,{...note,at:note.at+1,below:0}]).length,0);
 p.decision.finalStatus='READY';assert.equal(note.status,'WAIT');
 assert.ok(alerts(book,[note])[0].changes.some(s=>s.includes('READY')));
});

test('tách vốn đúng số CP, không áp lại tỷ lệ sau thay đổi vị thế và không ngoại suy rủi ro thiếu giá',()=>{
 const p={symbol:'FPT',qty:500,opened:day,basis:1e7,verified:true};
 const input={held:[p],index,quotes,settings:defaults,feeds,day,forms:{},splits:{FPT:{opened:day,qty:500,short:100}}};
 const first=concentration(input);
 assert.equal(first.short,100*quotes[0].price);assert.equal(first.unknown,0);
 assert.equal(first.stopRisk,null);
 p.qty++;
 const updated=concentration(input);assert.equal(updated.unknown,updated.total);
 assert.equal(concentration({...input,quotes:[]}).stats,null);
 assert.equal(rotation(index,quotes).sectors[0].cells.length,4);
});

test('hiệu quả theo ngày không tăng mẫu do thêm mã cùng ngày',()=>{
 const picks=quotes.map(q=>({symbol:q.symbol,session:vnDateFromUnix(index.at(-16)!.time),source:'PREVIEW',costs:defaults}));
 const result=drift(picks,feeds);
 assert.equal(result[0].n,1);assert.equal(result[0].flag,false);
});
