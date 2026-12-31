import test from 'node:test';
import assert from 'node:assert/strict';
import {buildFinfoQuery,validateFinfoPayload} from '../server/finfo.mjs';
import {METRICS,today} from '../src/hold/catalog.mjs';
import {syncFundamentalBoard} from '../src/hold/fundamental-batch.mjs';
import {positionPlan,intersectZone} from '../src/hold/position-plan.mjs';
import {livePolicy,cycleAssessment,sectorEvidence} from '../src/hold/sector-evidence.mjs';
import {demoSeries} from '../src/quant/demo-data';
import {holdEvidence} from '../src/recommend/fundamentals.mjs';

const day=today();
const prior=(days:number)=>new Date(Date.parse(day)-days*864e5).toISOString().slice(0,10);
test('the board uses bounded, audited filters, including the price window',()=>{
  const params={action:'fundamentals',symbols:'HPG,FPT',asOf:day,group:'quarter'};
  const query=buildFinfoQuery(params);
  assert.match(new URL(query.url).searchParams.get('q')!,/ROAE_TR_AVG5Q.*ROAA_TR_AVG4Q/);
  assert.throws(()=>buildFinfoQuery({...params,group:'custom'}));
  assert.throws(()=>buildFinfoQuery({...params,symbols:'HPG~date:abc'}));
  assert.throws(()=>buildFinfoQuery({...params,asOf:prior(12)}));
  const row={code:'HPG',ratioCode:'EPS_TR',reportDate:day,value:0};
  const read=(r:unknown)=>validateFinfoPayload({currentPage:1,data:[r]},query);
  assert.equal(read(row).data[0].value,0);
  assert.throws(()=>read({...row,code:'TCB'}));
  assert.throws(()=>read({...row,ratioCode:'PRICE_TO_BOOK'}));
  assert.throws(()=>read({...row,reportDate:prior(800)}));
  const quotes=buildFinfoQuery({...params,action:'quote'});
  assert.match(new URL(quotes.url).searchParams.get('q')!,/~date:gte:.*~date:lte:/);
  assert.throws(()=>validateFinfoPayload({currentPage:1,data:[{code:'FPT',date:prior(45),close:11}]},quotes));
});

test('one batch reuses raw Scanner prices, aligns periods and never treats conflict as missing',async()=>{
  const original=globalThis.fetch,calls:string[]=[];
  const codes=['HPG','HSG','GDA'];
  const feed={source:'VNDirect',sessionDate:day,fetchedAt:Date.now(),
    activity:{source:'VNDirect stock_prices',rows:[{date:day,rawCloseVnd:20000}]}};
  globalThis.fetch=async url=>{
    const params=new URL(String(url),'https://example.test').searchParams;
    const action=params.get('group')||params.get('action')!;
    calls.push(action);
    const data=codes.flatMap((code):object[]=>{
      const m=(field:keyof typeof METRICS,value:number,reportDate=day)=>({code,ratioCode:METRICS[field][0],value,reportDate});
      if(action==='profiles')return [{code}];
      if(action==='daily')return [m('pe',10),m('pb',1),m('bvps',20000)];
      if(action==='quarter')return [m('eps',2000,prior(60)),m('roe',.4,prior(150)),m('roa',0,prior(60)),
        m('roe4',.14,prior(60)),...(code==='GDA'?[m('roe',.2,prior(60)),m('roe',.3,prior(60))]:[])];
      return Array.from({length:1095},(_,i)=>m('pb',2,prior(i+1)));
    });
    return Response.json({schema:1,complete:true,data,fetchedAt:Date.now(),expiresAt:Date.now()+1000});
  };
  try{
    const out=await syncFundamentalBoard(codes,{},{
      feeds:Object.fromEntries(codes.map(s=>[s,feed])),membership:Object.fromEntries(codes.map(s=>[s,{name:'Thép'}]))
    });
    assert.deepEqual(calls,['daily','quarter','profiles','pb']);
    assert.equal(out.HPG.quote.price,20000);
    assert.equal(out.HPG.ratios.roe.ratioCode,'ROAE_TR_AVG4Q');
    assert.equal(out.HPG.ratios.roa.value,0);
    assert.equal(out.GDA.ratios.roe,null);
    assert.equal(out.GDA.ratioAudit.roe.state,'conflict');
    assert.equal(out.HPG.referenceStats.pb.p25,2);
    assert.equal(out.HPG.fiscalPeriods.length,2);
  }finally{globalThis.fetch=original;}
});

function issuer(){
  const values={margin:.06,profitGrowth:.1,ebitdaGrowth:.2,cfoTTM:.1,debtEquity:.4,inventoryTurnover:3};
  const periods=[.04,.03,.08,.09,.1].map((margin,i)=>({date:prior(90*(i+1)),values:{...values,margin}}));
  return {symbol:'HPG',fiscalDate:day,fiscalDetails:{date:day,publicationDate:day,values},fiscalPeriods:periods,
    quote:{date:day,price:20000},ratios:{pe:{date:day,value:4},pb:{date:day,value:1},bvps:{date:day,value:20000}},
    referenceStats:{pb:{asOf:day,current:1,ready:true,years:3,median:1.6,p25:1.2,percentile:20}}};
}
test('low PE never overrides a peak, weakening earnings, missing history or stress in cyclical issuers',()=>{
  for(const profile of [livePolicy('GDA','Thép',''),livePolicy('BSR','Lọc và phân phối xăng dầu',''),livePolicy('NBC','Than đá','')]){
    const b=issuer(),read=()=>cycleAssessment(profile,b,day);
    assert.equal(read()?.ready,true);
    b.fiscalDetails.values.margin=.13;
    assert.match(read()!.label,/đỉnh/);
    b.fiscalDetails.values.margin=.06;
    b.fiscalDetails.values.ebitdaGrowth=-.05;
    assert.equal(read()?.ready,false);
    b.fiscalDetails.values.ebitdaGrowth=.2;
    b.fiscalDetails.values.cfoTTM=-.2;
    assert.equal(read()?.ready,false);
    b.fiscalDetails.values.cfoTTM=.1;
    b.fiscalPeriods.splice(3);
    b.fiscalPeriods.push({date:prior(-20),values:b.fiscalDetails.values});
    assert.equal(read()?.ready,false);
  }
});
test('combined cyclicals use PB P25 and sector evidence, not fabricated ROE or arithmetic',()=>{
  const bundle=issuer(),membership={HPG:{id:'1757',name:'Thép'}};
  const get=(data:object)=>holdEvidence({HPG:data},membership,{HPG:{sessionDate:day,candles:[{close:20000}]}},day).HPG;
  const e=get(bundle);
  assert.equal(e.quality,true);assert.equal(e.roe,null);assert.equal(e.valueCeiling,24000);
  assert.match(e.basis,/P25/);
  assert.equal(get({...bundle,partial:true}).quality,false);
  assert.equal(get({...bundle,ratios:{pb:bundle.ratios.pb}}).valueCeiling,null);
  assert.equal(get({...bundle,ratios:{...bundle.ratios,bvps:{date:day,value:4000}}}),undefined);
  bundle.referenceStats.pb.percentile=7;
  assert.equal(get(bundle).quality,false);
  bundle.referenceStats.pb.asOf=prior(1);
  assert.equal(get(bundle),undefined);
});
test('bank quality without returns still requires NIM, loan quality, coverage and growth',()=>{
  const values={nim:.04,npl:.015,llr:.8,profitGrowth:.2};
  const row={val:{},fund:{},bundle:{fiscalDate:day,fiscalDetails:{date:day,publicationDate:day,values}}};
  const read=()=>sectorEvidence(livePolicy('VCB','Ngân hàng','BANK'),row,day,20);
  assert.equal(read().quality,true);
  values.npl=.06;assert.equal(read().quality,false);
  values.npl=.01;row.bundle.fiscalDetails.date=prior(260);assert.equal(read().quality,false);
});
test('week and month use closed prices, require value overlap, respect failed quality and stale feeds',()=>{
  const day='2026-12-11',clock=Date.parse(day+'T17:30:00+07:00');
  const bars=demoSeries('HPG',620,clock).map(b=>({...b,open:10000,low:9900,high:10100,close:10000}));
  const feed={candles:bars,fetchedAt:clock,sessionDate:day};
  const e={quality:true,day,valueCeiling:10101};
  const plan=positionPlan(feed,e,day);
  assert.deepEqual(plan.W?.zone,[10000,10101]);assert.deepEqual(plan.M?.zone,[10000,10101]);
  assert.ok(plan.W!.stop!<10000);
  assert.equal(intersectZone(10000,9999),null);
  assert.equal(positionPlan(feed,{...e,quality:false},day).W?.zone,undefined);
  assert.equal(positionPlan({...feed,fetchedAt:clock-4*3600000},e,day).W,undefined);
  assert.equal(positionPlan(feed,e,'2027-01-03').M,undefined);
});

test('hồ sơ kèm hậu tố bị loại khi đã có mã chuẩn, không mất cả lô hoặc nhận nhầm mã',()=>{
 const query=buildFinfoQuery({action:'profiles',symbols:'ALC,PPH'});
 const read=(codes:string[])=>validateFinfoPayload({data:codes.map(code=>({code})),currentPage:1,totalPages:1},query);
 const result=read(['ALC II','PPH','ALC','PPH JSC']);
 assert.deepEqual(result.data,[{code:'PPH'},{code:'ALC'}]);
 assert.equal(result.rejected,2);
 assert.throws(()=>read(['ALC II','PPH']),/sai mã/);
 assert.throws(()=>read(['ALC','PPH','HPG']),/sai mã/);
 assert.throws(()=>read(['ALC','PPH','ALCX']),/sai mã/);
});

test('tải lịch sử khi P/B về chậm có giá gốc đúng ngày, không đổi giá hiện tại',async()=>{
 const original=globalThis.fetch,codes=['HPG','HSG','NKG'],calls:string[]=[];
 const date=prior(1);
 const feeds=Object.fromEntries(codes.map((code,i)=>[code,{source:'VNDirect',sessionDate:day,fetchedAt:Date.now(),
  activity:{source:'VNDirect stock_prices',rows:Array.from({length:[1,0,2][i]},()=>({date,rawCloseVnd:20000}))}}]));
 globalThis.fetch=async url=>{
  const params=new URL(String(url),'https://example.test').searchParams;
  const group=params.get('group')||params.get('action');
  if(group==='pb')calls.push(params.get('symbols')!);
  const data=codes.flatMap((code):object[]=>{
   if(group==='profiles')return [{code}];
   if(group==='quote')return [{code,date:day,close:23}];
   if(group==='daily')return [{code,ratioCode:METRICS.pb[0],value:1,reportDate:date}];
   if(group==='pb'&&code==='HPG')return Array.from({length:1095},(_,i)=>({code,ratioCode:METRICS.pb[0],value:2,reportDate:prior(i+2)}));
   return [];
  });
  return Response.json({schema:1,complete:true,currentPage:1,source:'VNDirect Finfo',data});
 };
 try{
  const out=await syncFundamentalBoard(codes,Object.fromEntries(codes.map(code=>[code,{}])),
   {feeds,priceDay:day,membership:Object.fromEntries(codes.map(s=>[s,{name:'Thép'}]))});
  assert.deepEqual(calls,['HPG']);
  assert.equal(out.HPG.quote.price,23000);
  assert.equal(out.HPG.referenceStats.pb.asOf,date);
  assert.equal(out.HPG.referenceStats.pb.p25,2);
 }finally{globalThis.fetch=original;}
});
