import test from 'node:test';
import assert from 'node:assert/strict';
import {groupSectorWaves,sectorCapScope,tradingIndustryMembership,type IndustryCatalogRow} from '../src/workspace/sector-context';
import {marketCapTiers,type MarketCapObservation} from '../src/workspace/market-caps';

const date='2026-12-04';
const row=(industryLevel:number,industryCode:number,vietnameseName:string,codeList:string):IndustryCatalogRow=>
  ({industryLevel,industryCode,vietnameseName,codeList});
const catalog=[
  row(1,8000,'Tài chính','PCB,KBC,SSI,VHM'),
  row(2,8300,'Ngân hàng','VCB,TCB,KLB,NVB'),row(2,8600,'Bất động sản','KBC,VHM,VGC,VRC,TEST'),
  row(2,8700,'Dịch vụ tài chính','SSI,SHS,EVF,PCB'),row(2,1300,'Hóa chất','GVR'),
  row(2,2300,'Xây dựng','IDV'),row(3,8630,'Phát triển BĐS','KBC,VHM,VGC,VRC,TEST'),
  row(4,8674,'Quỹ BĐS','KBC'),row(4,8633,'Đầu tư BĐS','KBC,VHM'),
  row(4,8777,'Dịch vụ đầu tư','SSI,SHS,PCB'),row(4,8773,'Tài chính cá nhân','EVF'),
];

test('splits property without guessing, corrects PCB, and isolates the brokerage cohort',()=>{
  const lists=tradingIndustryMembership(catalog,'2');
  const {map}=lists;
  assert.equal(map.KBC?.id,'8600:industrial');
  assert.ok(map.KBC?.source?.startsWith('https://'));
  assert.equal(map.VHM?.id,'8600:commercial');
  assert.equal(map.VGC?.id,'8600:mixed');
  assert.equal(map.VRC?.id,'8600:unclassified');
  assert.equal(map.TEST?.id,'8600:unclassified');
  assert.equal(map.IDV?.id,'8600:industrial');
  assert.equal(map.GVR?.id,'1300');
  assert.equal(map.PCB?.id,'8300');
  assert.match(map.PCB!.source!,/hnx\.vn/);
  assert.equal(map.SSI?.id,'8777');
  assert.equal(map.EVF?.id,'8700');
  assert.equal(tradingIndustryMembership(catalog,'4').map.KBC?.id,'8600:industrial');
  assert.ok(!tradingIndustryMembership(catalog,'4').ambiguous.includes('KBC'));
  assert.equal(tradingIndustryMembership(catalog,'1').map.KBC?.id,'8000');
});

test('bank and broker tiers are children, with missing caps kept in their parent denominator',()=>{
  const {map}=tradingIndustryMembership(catalog,'2');
  const symbols=['VCB','TCB','KLB','NVB','PCB','SSI','SHS','EVF','VHM','KBC','VGC','VRC','KLB'];
  const scopes=sectorCapScope(symbols,map);
  const observation=(symbol:string,valueVnd:number):MarketCapObservation=>({symbol,valueVnd,reportDate:date,
    fetchedAt:Date.parse(`${date}T17:00:00+07:00`),source:'VNDirect Finfo'});
  const caps=marketCapTiers(scopes,[observation('VCB',400e12),observation('KLB',11e12),observation('SSI',56e12)],date);
  const {groups,capGroupBySymbol}=groupSectorWaves(symbols,map,caps);
  const byId=Object.fromEntries(groups.map(group=>[group.id,group]));
  assert.deepEqual(byId['8300'].symbols,['VCB','TCB','KLB','NVB','PCB']);
  assert.deepEqual(byId['8300:small'].symbols,['KLB']);
  assert.deepEqual(byId['8300:small'].capCoverage,{covered:2,total:5});
  assert.equal(byId['8300:large'].parentId,'8300');
  assert.equal(byId['8777:large'].parentId,'8777');
  assert.deepEqual(byId['8777'].symbols,['SSI','SHS']);
  assert.equal(capGroupBySymbol.PCB,undefined);
  assert.equal(caps.PCB.tier,'unknown');
  assert.equal(byId['8600:mixed'],undefined);
  assert.equal(byId['8600:unclassified'],undefined);
});
