import test from 'node:test';
import assert from 'node:assert/strict';
import {groupSectorWaves,sectorCapScope,tradingIndustryMembership,type IndustryCatalogRow,type TradingMembership} from '../src/workspace/sector-context';
import {marketCapTiers,type MarketCapObservation} from '../src/workspace/market-caps';
import {industryMembership} from '../src/hold/engine.mjs';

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
  assert.equal(map.GVR?.id,'1300:rubber');
  assert.equal(map.PCB?.id,'8300');
  assert.match(map.PCB!.source!,/hnx\.vn/);
  assert.equal(map.SSI?.id,'8777');
  assert.equal(map.EVF?.id,'8700');
  assert.equal(tradingIndustryMembership(catalog,'4').map.KBC?.id,'8600:industrial');
  assert.ok(!tradingIndustryMembership(catalog,'4').ambiguous.includes('KBC'));
  assert.equal(tradingIndustryMembership(catalog,'1').map.KBC?.id,'8000');
});

test('groups operating peers by evidence and preserves native scopes where evidence is absent',()=>{
  const catalog=[
    row(1,1000,'Nguyên vật liệu','GVR,DGC,HII'),
    row(2,1300,'Hóa chất','GVR,PHR,DGC,DCM,TDP,OTHER'),
    row(2,1700,'Tài nguyên','HII,HPG,CONFLICT'),
    row(2,2300,'Xây dựng và vật liệu','CTD,BMP,PCH,CONFLICT'),
    row(2,2700,'Công nghiệp','GMD,PVT,VTP,ACV,GEX'),
    row(2,3700,'Đồ cá nhân','TNG'),row(2,7500,'Tiện ích','POW,BWE,AMBIGUOUS'),
    row(4,1353,'Hóa chất cơ bản','GVR,PHR,DGC'),row(4,1357,'Hóa chất đặc biệt','DCM,TDP'),
    row(4,1757,'Thép','HPG'),row(4,1775,'Khai khoáng','HII'),
    row(4,2353,'Vật liệu xây dựng','BMP,PCH,CONFLICT'),row(4,2357,'Xây dựng','CTD'),
    row(4,2771,'Chuyển phát','VTP'),row(4,2773,'Vận tải biển','PVT'),
    row(4,2777,'Dịch vụ vận tải','GMD,ACV'),row(4,2733,'Thiết bị điện','GEX'),
    row(4,3763,'May mặc','TNG'),row(4,7535,'Điện','POW,AMBIGUOUS'),row(4,7577,'Nước','BWE,AMBIGUOUS'),
  ];
  const {map,ambiguous}=tradingIndustryMembership(catalog);
  const ids=Object.fromEntries(Object.entries(map).map(([symbol,entry])=>[symbol,entry?.id??null]));
  assert.deepEqual(ids,{
    GVR:'1300:rubber',PHR:'1300:rubber',DGC:'1300',DCM:'1300:fertilizer',TDP:'2700:packaging',OTHER:'1300',
    HII:'1300:plastics',HPG:'1757',CONFLICT:null,CTD:'2357',BMP:'1300:plastics',PCH:'1300:plastics',
    GMD:'2700:marine',PVT:'2700:marine',VTP:'2771',ACV:'2700:airport-services',GEX:'2700:equipment',
    TNG:'3700:textiles',POW:'7500:electricity',BWE:'7500:water',AMBIGUOUS:'7500',PCB:'8300',
  });
  assert.deepEqual(ambiguous,['CONFLICT']);
  assert.equal(map.UNKNOWN,undefined);
  assert.equal(map.PCH?.source,'https://picomat.vn/');
  assert.equal(tradingIndustryMembership(catalog,'1').map.GVR?.id,'1000');
  assert.equal(tradingIndustryMembership(catalog,'4').map.HPG?.id,'1757');
  assert.equal(tradingIndustryMembership(catalog,'4').map.AMBIGUOUS,null);
  const valuationMembership=industryMembership(catalog,'2').map as TradingMembership;
  assert.equal(valuationMembership.GVR?.id,'1300');

  const {groups}=groupSectorWaves([...Object.keys(ids),'GMD'],map,{});
  const members=Object.fromEntries(groups.map(group=>[group.id,group.symbols]));
  assert.deepEqual(members['2700:marine'],['GMD','PVT']);
  assert.deepEqual(members['2771'],['VTP']);
  assert.deepEqual(members['1300'],['DGC','OTHER']);
  assert.equal(groups.flatMap(group=>group.symbols).length,new Set(groups.flatMap(group=>group.symbols)).size);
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

test('steel remains separate from paper, coal, ore and construction products across operating views',()=>{
 const records=[
  row(2,1700,'Tài nguyên','HPG,HSG,NKG,ABC,AAH,MSR,DHC'),
  row(2,2300,'VLXD','GDA,HT1'),row(2,3500,'Thực phẩm','VHC,DBC,MPC'),
  row(4,1757,'Thép','HPG,HSG,NKG,ABC'),row(4,1737,'Giấy','DHC'),
  row(4,1775,'Khoáng sản','AAH,MSR'),row(4,2353,'VLXD','GDA,HT1'),
  row(4,3573,'Nông nghiệp','VHC,DBC,MPC'),
 ];
 const {map}=tradingIndustryMembership(records);
 assert.deepEqual(groupSectorWaves(Object.keys(map),map,{}).groups.find(g=>g.id==='1757')?.symbols.sort(),['ABC','GDA','HPG','HSG','NKG']);
 assert.equal(map.HPG?.name,'Thép');assert.equal(map.AAH?.name,'Than đá');
 assert.equal(map.DHC?.name,'Giấy');assert.equal(map.VHC?.name,'Thủy sản');
 assert.equal(map.DBC?.name,'Chăn nuôi & thịt');
 assert.match(map.GDA!.source!,/company_profiles/);
 assert.equal((industryMembership(records,'4').map as TradingMembership).GDA?.id,'2353');
 assert.equal(tradingIndustryMembership([row(2,8300,'Bank','GDA')]).map.GDA?.id,'8300');
});
