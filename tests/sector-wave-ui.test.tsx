import assert from 'node:assert/strict';
import test from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {SectorWaveBoard,SymbolSectorWave} from '../src/recommend/SectorWaveRead';
import type {SectorContext} from '../src/workspace/sector-context';
import type {SectorWaveRow} from '../src/workspace/sector-wave';

const asOf='2026-12-04';
const bank={id:'8300',name:'Ngân hàng',level:'2',taxonomy:'VNDirect'};
const cap={symbol:'KLB',sector:'banks' as const,tier:'small' as const,marketCapVnd:8e12,
  reportDate:asOf,thresholdVnd:100e12,asOf,status:'ready' as const,
  observation:{symbol:'KLB',valueVnd:8e12,reportDate:asOf,fetchedAt:1_796_401_000_000,source:'VNDirect Finfo' as const}};
const price={covered:3,advancing:2,beating:2,medianReturnPct:1.5,relativeReturnPp:1.2,priorRelativeReturnPp:.4,accelerationPp:.8};
const turnover={covered:2,expanding:1,advancingAndExpanding:1,changePct:11,shareChangePp:.3,leaderSymbol:'KLB',leaderSharePct:60,exLeaderChangePct:-1};
const sector:SectorWaveRow={id:bank.id,name:bank.name,symbols:['KLB','NVB','VCB'],phase:'WEAK',reason:'Chưa thấy độ rộng ngành.',price,turnover};
const small:SectorWaveRow={id:'8300:small',name:'Ngân hàng · vốn hóa nhỏ',parentId:sector.id,symbols:['KLB','NVB'],
  phase:'INSUFFICIENT',reason:'Cần thêm dữ liệu vốn hóa toàn ngành.',price:{...price,covered:2},turnover,capCoverage:{covered:2,total:5}};
const kcn:SectorWaveRow={id:'8600:industrial',name:'BĐS khu công nghiệp',symbols:['KBC','IDC','SIP'],
  phase:'FORMING',reason:'Mẫu thử sóng KCN.',price,turnover};

function context():SectorContext {
  const rows=[sector,small,kcn];
  return {wave:{asOf,from:'2026-11-30',previousFrom:'2026-11-23',previousTo:'2026-11-27',
      market:{requested:6,priceCovered:6,turnoverCovered:5,currentReturnPct:.4,priorReturnPct:.2},rows,
      byGroup:Object.fromEntries(rows.map(row=>[row.id,row]))},membership:{KLB:bank},capBySymbol:{KLB:cap},
    bySymbol:{KLB:{industry:bank,cap,sector,capWave:small}},catalog:[],loadingIndustries:false,industryError:'',
    syncIndustries:async()=>{},loadingCaps:false,capIssues:[],syncCaps:async()=>{},acceptCatalog:()=>{}};
}

test('symbol shows parent and subgroup phases with dated capitalization evidence',()=>{
  const value=context();
  const html=renderToStaticMarkup(<SymbolSectorWave context={value} symbol="KLB" asOf={asOf} detail/>);
  assert.match(html,/Ngân hàng.*Chưa thấy sóng.*Vốn hóa nhỏ.*Thiếu dữ liệu/);
  assert.match(html,/datetime="2026-12-04"/i);
  assert.match(html,/VNDirect Finfo/);
  assert.match(html,/Ngưỡng nhóm lớn 100\.000 tỷ đồng/);
  const past=renderToStaticMarkup(<SymbolSectorWave context={value} symbol="KLB" asOf="2026-12-03" detail/>);
  assert.match(past,/Chưa có bối cảnh sóng ngành cho phiên đang xem/);
  assert.doesNotMatch(past,/Vốn hóa nhỏ|Chưa thấy sóng|VNDirect Finfo|datetime="2026-12-04"/i);
});

test('wave table nests cap cohorts and exposes weak assignment coverage separately from matched turnover',()=>{
  const html=renderToStaticMarkup(<SectorWaveBoard context={context()}/>);
  assert.match(html,/BĐS khu công nghiệp/);
  assert.match(html,/Ngân hàng.*class="sw-subgroup ".*Ngân hàng · vốn hóa nhỏ/);
  assert.match(html,/2\/5 mã toàn ngành có vốn hóa/);
  assert.match(html,/2\/2 mã đủ GTGD/);
  assert.match(html,/Chỉ nhóm vốn hóa/);
});
