import test from 'node:test';
import assert from 'node:assert/strict';
import {dividendNotices} from '../src/recommend/hold-data';
import {holdingContext} from '../src/research/holding-warnings';

test('lịch quyền chỉ dùng thông báo công khai và năm ngày làm việc ước tính',()=>{
 const event=(effectiveDate:string,disclosureDate='2026-12-24')=>({code:'FPT',locale:'VN',group:'investorRight',type:'DIVIDEND',
   dividend:1000,effectiveDate,disclosureDate});
 const clock=Date.parse('2026-12-25T18:00:00+07:00');
 const packet={asOf:'2026-12-25',stamp:clock,rows:[event('2026-12-25'),event('2026-12-29'),event('2026-12-30','2026-12-28'),event('2027-01-04')]};
 const notices=dividendNotices({FPT:packet,AAA:{...packet,rows:[]},BBB:{...packet,stamp:clock+1}},['FPT','AAA','BBB'],'2026-12-25',clock);
 assert.deepEqual(notices,{FPT:['2026-12-29'],AAA:[]});
 assert.equal(holdingContext({name:'Công nghệ',flow:-.2,momentum:-1},notices.FPT).length,2);
 assert.deepEqual(holdingContext({name:'Công nghệ',flow:null,momentum:-1},undefined),[]);
});
