import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyConclusion} from '../src/decision/daily-conclusion';

// Dữ liệu tối thiểu: chỉ các trường mà hàm gom thực sự đọc.
const a=(symbol:string,decision:string)=>({row:{symbol},decision,reason:'r',primaryId:'P',
 playbooks:[{id:'P',ticket:{low:10,maxBuyPrice:11,sl:9,tp1:14}}]}) as any;
const r=(symbol:string,buy:string,avgValue=10e9)=>({symbol,buy,avgValue,score:70,buyText:'t',exclusions:['lý do']}) as any;

test('chia đúng ba nhóm và loại mã thanh khoản thấp',()=>{
 const c=dailyConclusion([a('AAA','BUY_NOW'),a('BBB','WAIT_PRICE'),a('CCC','BUY_NOW'),a('DDD','WAIT_PRICE')],
  [r('AAA','READY'),r('BBB','WAIT'),r('CCC','NO_NEW'),r('DDD','WAIT',1e9)],5e9);
 assert.deepEqual(c.buy.map(x=>x.symbol),['AAA']);
 assert.deepEqual(c.pending.map(x=>x.symbol),['BBB']);
 assert.deepEqual(c.held.map(x=>x.symbol),['CCC']);
});
