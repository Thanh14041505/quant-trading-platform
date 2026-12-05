import assert from 'node:assert/strict';
import test from 'node:test';
import {buildFinfoQuery,validateFinfoPayload} from '../server/finfo.mjs';
import {loadMarketCaps,marketCapTiers,type MarketCapObservation} from '../src/workspace/market-caps';

const day='2026-12-04';
const fetchedAt=Date.parse(`${day}T16:30:00+07:00`);
function cap(symbol:string,valueVnd:number,reportDate=day,fetched=fetchedAt):MarketCapObservation {
  return {symbol,valueVnd,reportDate,fetchedAt:fetched,source:'VNDirect Finfo'};
}

test('uses fixed thresholds in each parent sector independent of the watchlist or cash turnover',()=>{
  const result=marketCapTiers({banks:['ACB','VCB','KLB'],brokers:['SSI','ORS']},[
    cap('VCB',416.11e12),cap('ACB',100e12),cap('KLB',11.57e12),cap('SSI',20e12),cap('ORS',8.39e12),cap('VHM',95e12),
  ],day);
  assert.equal(result.VCB.tier,'large');
  assert.equal(result.ACB.tier,'large');
  assert.equal(result.KLB.tier,'small');
  assert.equal(result.SSI.tier,'large');
  assert.equal(result.ORS.tier,'small');
  assert.equal(result.VHM,undefined);
  assert.equal(marketCapTiers({banks:['KLB']},[cap('KLB',11.57e12)],day).KLB.tier,'small');
});

test('honors the as-of limit, exact-age edge, same-packet conflicts and publishing time',()=>{
  const result=marketCapTiers({banks:['ABC','ABD','ABE','ABF','ABG','ABH','ABI']},[
    cap('ABC',90e12,'2026-11-27'),cap('ABC',120e12,'2026-12-05',fetchedAt+86_400_000),
    cap('ABD',110e12,'2026-11-26'),cap('ABE',110e12),cap('ABE',90e12),cap('ABE',80e12,'2026-12-03'),
    cap('ABF',120e12,day,Date.parse(`${day}T15:59:59+07:00`)),
    cap('ABG',50e12,'2026-11-31'),cap('ABH',0),cap('ABI',90e12,day,fetchedAt-60_000),cap('ABI',110e12),
  ],day);
  assert.equal(result.ABC.marketCapVnd,90e12);
  assert.equal(result.ABC.reportDate,'2026-11-27');
  assert.equal(result.ABD.status,'stale');
  assert.equal(result.ABD.marketCapVnd,null);
  assert.equal(result.ABE.status,'conflict');
  assert.equal(result.ABF.status,'missing');
  assert.equal(result.ABG.status,'missing');
  assert.equal(result.ABH.status,'missing');
  assert.equal(result.ABI.tier,'large');
  assert.equal(marketCapTiers({banks:['ABC']},[cap('ABC',100e12)],null).ABC.tier,'unknown');
});

test('queries only bounded MARKETCAP ratios and rejects providers bypassing the time filter',()=>{
  const query=buildFinfoQuery({action:'ratios',metric:'marketcap',symbols:'VCB,KLB',asOf:'2026-01-22',from:'2026-01-15'});
  assert.equal(new URL(query.url).searchParams.get('q'),'code:VCB,KLB~ratioCode:MARKETCAP~reportDate:gte:2026-01-15~reportDate:lte:2026-01-22');
  assert.throws(()=>buildFinfoQuery({metric:'pe',symbols:'VCB',asOf:'2026-01-22',from:'2026-01-15'}),/Vốn hóa/);
  assert.throws(()=>buildFinfoQuery({metric:'marketcap',symbols:'VCB',asOf:'2026-01-22',from:'2026-01-14'}),/Vốn hóa/);
  assert.throws(()=>buildFinfoQuery({metric:'marketcap',symbols:'VCB',asOf:'2026-01-22'}),/Vốn hóa/);
  assert.throws(()=>validateFinfoPayload({currentPage:1,totalPages:1,data:[{
    code:'VCB',ratioCode:'MARKETCAP',reportDate:'2026-01-23',value:100e12,
  }]},query),/ngoài kỳ/);
});

test('batches twenty symbols per dated request, preserves partial observations on transient provider limit',async()=>{
  const codes=Array.from({length:45},(_,index)=>'QA'+String(index).padStart(2,'0'));
  let count=0;
  const out=await loadMarketCaps(codes,day,{request:async input=>{
    const symbols=input.symbols.split(',');
    assert.equal(input.metric,'marketcap');
    assert.equal(input.from,'2026-11-27');
    assert.equal(input.asOf,day);
    assert.equal(symbols.length,20);
    if(++count>1)throw Object.assign(Error('Retry-After'),{status:429});
    return {source:'VNDirect Finfo',fetchedAt,complete:true,data:symbols.map(code=>({
      code,reportDate:day,ratioCode:'MARKETCAP',value:11.5e12,
    }))};
  }});
  assert.equal(count,2);
  assert.equal(out.observations.length,20);
  assert.equal(out.observations[0].source,'VNDirect Finfo');
  assert.equal(out.issues.length,1);
  assert.match(out.issues[0],/Retry-After/);
});
