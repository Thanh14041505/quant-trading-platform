import test from 'node:test';
import assert from 'node:assert/strict';
import {holdEvidence} from '../src/recommend/fundamentals.mjs';

const day='2026-11-27';
const symbols=['VCB','BID','MBB','ACB'];
const membership=Object.fromEntries(symbols.map(s=>[s,{id:'banks',name:'Ngân hàng'}]));
const feeds=Object.fromEntries(symbols.map(s=>[s,{sessionDate:day,candles:[{close:20000}]}]));
const companies=Object.fromEntries(symbols.map((symbol,i)=> {
  const pb=i===0?1:2;
  return [symbol,{symbol,quote:{date:day,price:20000},ratios:Object.fromEntries(
    Object.entries({pb,bvps:20000/pb,eps:2000,pe:10,roe:.18,roa:.015})
      .map(([k,value])=>[k,{date:day,publicationDate:day,value}]))}];
}));
test('Hold uses peer median excluding the stock, validates price basis and requires dated quality data',()=>{
  const r=holdEvidence(companies,membership,feeds,day).VCB;
  assert.equal(r.metric,'pb'); assert.equal(r.ratio,.5); assert.equal(r.quality,true);
  assert.equal(holdEvidence(companies,{},feeds,day).VCB,undefined);
  const stale=structuredClone(companies); stale.VCB.ratios.roe.date='2024-01-01';
  assert.equal(holdEvidence(stale,membership,feeds,day).VCB,undefined);
  const bad=structuredClone(companies); bad.VCB.quote.price=32000;
  assert.equal(holdEvidence(bad,membership,feeds,day).VCB,undefined);
  const weak=structuredClone(companies); weak.VCB.ratios.roe.value=-.15;
  assert.equal(holdEvidence(weak,membership,feeds,day).VCB.quality,false);
  assert.deepEqual(holdEvidence(weak,membership,feeds,day).VCB.qualityFailures,['ROE dưới 15%']);
  const stalePB=structuredClone(companies); stalePB.VCB.ratios.pb.date='2026-11-26';
  const missing:Record<string,string>={}, applied:Record<string,'pe'|'pb'>={};
  assert.equal(holdEvidence(stalePB,membership,feeds,day,missing,applied).VCB,undefined);
  assert.equal(applied.VCB,'pb');
  assert.match(missing.VCB,/PB ngày 2026-11-26/);
});
