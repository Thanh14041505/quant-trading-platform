import test from 'node:test';
import assert from 'node:assert/strict';
import {demoFeeds,defaults} from '../src/model';
import {closedDaily} from '../src/money-flow/pack';
import {vnDateFromUnix} from '../src/quant/dates';
import {holdingVerdict} from '../src/research/holding-verdict';

const now=Date.parse('2026-12-23T17:00:00+07:00');
const demo=demoFeeds(['FPT'],300,now).FPT;
// Giá đi ngang 20.000đ, chỉ đổi nến cuối để tạo từng tình huống.
const feed=(last:number)=>({...demo,candles:demo.candles.map((b,i,a)=>{
 const c=i===a.length-1?last:20000;
 return {...b,open:c,close:c,high:c*1.005,low:c*.995};
})});
const run=(last:number,form:Record<string,string>)=>{
 const f=feed(last),bars=closedDaily(f.candles,f.fetchedAt);
 return holdingVerdict({symbol:'FPT',opened:vnDateFromUnix(bars.at(-10)!.time),qty:1000,sold:0,basis:2e7,verified:true},form,f,defaults);
};
const plan={sl:'18000',tp1:'22000'};
test('thiếu SL thì yêu cầu khai',()=>assert.equal(run(20000,{}).action,'CẦN KHAI SL'));
test('thủng SL thì báo bán',()=>assert.equal(run(17500,plan).action,'BÁN'));
test('đạt TP1 thì chốt một phần',()=>assert.equal(run(22500,plan).action,'CHỐT MỘT PHẦN'));
test('còn trong kế hoạch thì giữ',()=>assert.equal(run(20000,plan).action,'GIỮ'));
