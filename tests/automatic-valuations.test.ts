import {test} from 'node:test';
import assert from 'node:assert/strict';
import {statementInputs,autoValues,sectorFacts,loadModel,rawPrice} from '../src/capital/automatic.mjs';
import {quarterlyPeriods} from '../src/hold/fundamental-batch.mjs';

const day='2026-12-30',dates=['2026-09-30','2026-06-30','2026-03-31','2025-12-31','2025-09-30'];
const p={date:dates[0],cfoTTM:.2,revenue:2000,shares:10,operatingEbitda:100,equity:500,netCashEquity:.1,eps:4,roe:.15};
const rows=dates.flatMap(fiscalDate=>[[1,11300,100],[1,11400,100],[2,23800,50],[2,22070,10],[2,22510,5],
 [3,32000,100],[3,32100,-40],[3,31170,-5],[3,33300,30],[3,33400,-10]].map(([modelType,itemCode,numericValue])=>({
 code:'ABC',reportType:'QUARTER',modelType,itemCode,numericValue,fiscalDate})));
const ratioRows=Object.entries({EPS_TR:4,NET_SALES_TR:2000,CFO_TO_SALES_TR:.2,OUTSTANDING_SHARES:10,
 OPERATING_EBITDA_TR:100,OWNERS_EQUITY_AQ:500,NET_CASH_TO_EQUITY_AQ:.1}).map(([ratioCode,value])=>({code:'ABC',reportDate:p.date,ratioCode,value}));
test('bốn quý liên tục, tách dòng tiền cho chủ và cho doanh nghiệp',()=>{
 const {inputs,notes}=statementInputs('ABC',p,rows,day);
 assert.deepEqual(notes,[]);
 assert.deepEqual(inputs,{receivable:0,stock:0,coverage:11,fcfe:32,fcff:25.6});
 const fiscal=quarterlyPeriods(ratioRows)[0];
 assert.ok('operatingEbitda' in fiscal.values&&fiscal.values.operatingEbitda===100);
 assert.ok('shares' in fiscal.values&&fiscal.values.shares===10);
});
test('không điền 0 cho thiếu kỳ, lệch CFO, khác mẫu, sửa sau ngày xét hoặc xung đột',()=>{
 const source=rows.find(x=>x.itemCode===32000)!;
 for(const bad of [rows.filter(x=>x.fiscalDate!==dates[1]),[...rows,{...source,numericValue:150}],
  rows.map(t=>t===source?{...source,modifiedDate:'2026-12-31'}:t),rows.map(t=>({...t,modelType:t.modelType+100}))]){
  assert.equal(statementInputs('ABC',p,bad,day).inputs.fcfe,undefined);
 }
 assert.equal(statementInputs('ABC',{...p,revenue:1000},rows,day).inputs.fcff,undefined);
 assert.equal(statementInputs('ABC',p,rows.filter(r=>r.itemCode!==33300),day).inputs.fcfe,undefined);
 assert.equal(statementInputs('ABC',p,rows.filter(r=>r.itemCode!==31170),day).inputs.fcff,undefined);
});
test('trung vị cùng quý trừ chính mã, tách ngân hàng, bỏ mẫu nhỏ và giá sai cơ sở',()=>{
 const quotes=['ABC','DEF','GHI','JKL','XYZ'].map(symbol=>({symbol,industry:symbol==='XYZ'?'Ngân hàng':'Điện'}));
 const companies=Object.fromEntries(quotes.map(({symbol})=>[symbol,{fiscalPeriods:[{date:p.date,values:p}]}]));
 const feeds=Object.fromEntries(quotes.map(({symbol},i)=>[symbol,{sessionDate:day,activity:{source:'VNDirect stock_prices',rows:[{date:day,rawCloseVnd:100+10*i}]}}]));
 const facts=sectorFacts(quotes,companies,feeds,day);
 assert.equal(facts.ABC.debt,-5);
 assert.equal(facts.ABC.reference.ev.median,11.5);
 assert.equal(facts.XYZ.ebitda,undefined);
 assert.equal(facts.XYZ.reference.pb.median,null);
 assert.equal(facts.XYZ.pb,2.8);
 assert.equal(rawPrice({sessionDate:day,candles:[{close:100}]},day),null);
 assert.deepEqual(autoValues(facts.ABC,null,p.date),{debt:-5,ebitda:10,ev:11.5});
 assert.deepEqual(autoValues(facts.ABC,null,dates[1]),{});
 assert.equal(sectorFacts(quotes.slice(0,3),companies,feeds,day).ABC.reference.ev.median,null);
 assert.equal(sectorFacts(quotes,companies,feeds,'2026-10-12').ABC,undefined);
});
test('tự đọc BCTC khi mở mã, tài chính chỉ tải chỉ tiêu',async t=>{
 const hits:string[]=[];
 t.mock.method(globalThis,'fetch',async (url:string)=>{
  const action=new URL(url,'http://localhost').searchParams.get('action')!;
  hits.push(action);
  return Response.json({schema:1,complete:true,data:action==='statements'?rows:ratioRows});
 });
 const config={persist:false};
 const a=await loadModel('ABC',day,false,config);
 assert.ok('fcfe' in a.inputs&&a.inputs.fcfe===32);
 const b=await loadModel('ABC',day,true,config);
 assert.deepEqual(b.inputs,{});
 assert.deepEqual(hits,['fundamentals','statements','fundamentals']);
});
test('tải nền dừng ở lỗi nguồn và không ghi đè công ty bằng phản hồi rỗng',async t=>{
 const {syncFundamentalBoard}=await import('../src/hold/fundamental-batch.mjs');
 const {readRecord,writeRecord}=await import('../src/hold/storage.mjs');
 const old={symbol:'XYZ',fiscalDate:p.date,quote:{date:day,price:10000},ratios:{pb:{value:1,date:day}}};
 await writeRecord('company:XYZ',old);
 let status=503,count=0;
 t.mock.method(globalThis,'fetch',async()=>{
  count++;
  return Response.json({schema:1,complete:true,data:[],error:'Nguồn lỗi'},{status});
 });
 const options={background:true};
 await assert.rejects(syncFundamentalBoard(['XYZ'],{XYZ:old},options),/Nguồn lỗi/);
 assert.equal(count,1);
 status=200;
 const result=await syncFundamentalBoard(['XYZ'],{XYZ:old},options);
 assert.equal(result.XYZ,old);
 assert.deepEqual(await readRecord('company:XYZ'),old);
});
