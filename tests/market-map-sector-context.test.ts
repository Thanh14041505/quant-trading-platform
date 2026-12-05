import assert from 'node:assert/strict';
import test from 'node:test';
import {marketCapLabel,marketCapLanes,waveForMembers} from '../src/market-map/cap-lanes';
import {marketCapTiers,type MarketCapObservation} from '../src/workspace/market-caps';
import type {SectorContext,TradingIndustry} from '../src/workspace/sector-context';
import {sectorWave} from '../src/workspace/sector-wave';

const asOf='2026-12-04';
const symbols=['VCB','NVB','KLB'];
const cap=(symbol:string,valueVnd:number):MarketCapObservation=>({symbol,valueVnd,reportDate:asOf,
  fetchedAt:Date.parse(`${asOf}T18:00:00+07:00`),source:'VNDirect Finfo'});

test('the cap lanes partition one bank cohort and retain names with unmeasured caps',()=>{
  const caps=marketCapTiers({banks:symbols,brokers:['SSI']},[cap('VCB',500e12),cap('NVB',30e12),cap('SSI',45e12)],asOf);
  const lanes=marketCapLanes(symbols,symbol=>symbol,asOf,caps);
  assert.deepEqual(lanes.map(({tier,stocks})=>[tier,stocks]),[['large',['VCB']],['small',['NVB']],['unknown',['KLB']]]);
  assert.equal(marketCapLabel(caps.KLB,asOf),'Chưa đủ vốn hóa');
  assert.equal(marketCapLabel(caps.VCB,'2026-12-03'),null);
  assert.deepEqual(marketCapLanes(['VCB','SSI'],symbol=>symbol,asOf,caps),[]);
  assert.deepEqual(marketCapLanes(symbols,symbol=>symbol,'2026-12-03',caps),[]);
});

test('sector annotations require the same closed session and all members of the trading cohort',()=>{
  const industry:TradingIndustry={id:'8300',name:'Ngân hàng',level:'2',taxonomy:'VNDirect'};
  const membership=Object.fromEntries(symbols.map(symbol=>[symbol,industry]));
  const wave={...sectorWave({},symbols,[{id:industry.id,name:industry.name,symbols}]),asOf};
  const context:SectorContext={wave,membership,capBySymbol:{},bySymbol:{},catalog:[],loadingIndustries:false,industryError:'',
    syncIndustries:async()=>{},loadingCaps:false,capIssues:[],syncCaps:async()=>{},acceptCatalog:()=>{}};
  assert.equal(waveForMembers('8350',['NVB','KLB','VCB'],asOf,context),wave.byGroup['8300']);
  assert.equal(waveForMembers('8350',['NVB','KLB'],asOf,context),undefined);
  assert.equal(waveForMembers('8350',['NVB','KLB','NVB'],asOf,context),undefined);
  assert.equal(waveForMembers('8350',symbols,'2026-12-03',context),undefined);
});
