import test from 'node:test';
import assert from 'node:assert/strict';
import {longBasket} from '../src/overview/long-basket';
import type {HoldEvidence} from '../src/recommend/engine';
import type {HorizonRecord} from '../src/decision/horizons';
import type {Income} from '../src/recommend/income';

const day='2026-12-24';
const income:Income={yieldPct:5,cash12:1500,regular:true,warning:false,coverage:'Đủ lịch'};
const fund:HoldEvidence={quality:true,ratio:.8,metric:'pe',multiple:8,reference:10,basis:'Ngành',roe:.2,roa:.08,day,valueCeiling:20_000,
  balance:{bank:false,debtEquity:.5,npl:null,llr:null}};
const record=(symbol:string)=>({symbol,horizon:'INCOME',status:'WATCH',evidence:{session:day,yieldPct:5,incomeRegular:true}}) as HorizonRecord;
test('lọc rổ dài hạn, ngân hàng dùng tiêu chí riêng và không lấp dữ liệu thiếu',()=>{
  const bank={...fund,roe:.13,metric:'pb',balance:{bank:true,debtEquity:null,npl:.02,llr:.8}};
  const result=longBasket(['AAA','BANK','NPL','THIEU','WARN'].map(record),
    {AAA:fund,BANK:bank,NPL:{...bank,balance:{...bank.balance,npl:.04}},THIEU:{...fund,balance:undefined},WARN:fund},
    {AAA:income,BANK:income,NPL:income,THIEU:income,WARN:{...income,warning:true}},day);
  assert.equal(result.checked,5);
  assert.deepEqual(result.rows.map(row=>row.symbol),['AAA','BANK']);
});
test('chỉ lấy mười mã và ưu tiên định giá có biên hơn',()=>{
  const ids=Array.from({length:12},(_,i)=>'Q'+String(i).padStart(2,'0'));
  const result=longBasket(ids.map(record),Object.fromEntries(ids.map((s,i)=>[s,{...fund,ratio:1-i/100}])),
    Object.fromEntries(ids.map(s=>[s,income])),day);
  assert.equal(result.passed,12);
  assert.equal(result.rows.length,10);
  assert.equal(result.rows[0].symbol,'Q11');
});
