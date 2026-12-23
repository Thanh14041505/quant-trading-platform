import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyConclusion} from '../src/decision/daily-conclusion';

// Dữ liệu tối thiểu: chỉ các trường mà hàm gom thực sự đọc.
const a=(symbol:string,decision:string)=>({row:{symbol},decision,reason:'r',primaryId:'P',ticket:null,
 playbooks:[{id:'P',ticket:{low:10,maxBuyPrice:11,sl:9,tp1:14}}]}) as any;
const r=(symbol:string,avgValue=10e9)=>({symbol,avgValue,score:70}) as any;

test('mua / chờ chỉ theo quyết định cuối; kế hoạch bị khoá tách riêng',()=>{
 const c=dailyConclusion([a('AAA','BUY_NOW'),a('BBB','WAIT_PRICE'),a('CCC','WAIT_PRICE'),a('DDD','WAIT_PRICE')],
  [a('AAA','BUY_NOW'),a('BBB','WAIT_PRICE'),a('CCC','SKIP'),a('DDD','WAIT_PRICE')],
  [r('AAA'),r('BBB'),r('CCC'),r('DDD',1e9)],5e9);
 assert.deepEqual(c.buy.map(x=>x.symbol),['AAA']);
 assert.deepEqual(c.pending.map(x=>x.symbol),['BBB']);
 assert.deepEqual(c.locked.map(x=>x.symbol),['CCC']);
});
