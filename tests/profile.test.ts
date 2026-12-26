import {workspaceSignals} from "../src/overview/profile";
import type {SectorFlow} from "../src/recommend/engine";
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSignals,countSignals} from '../src/overview/profile';

test('thiếu dữ liệu không bị tính là ngược',()=>{
  const base={horizons:[5,20],sectorLead:true,actionable:false,stance:'Hạn chế mua mới',records:[]};
  assert.deepEqual(countSignals(buildSignals(base)),{support:2,against:0,missing:4});
  assert.ok(!buildSignals(base).some(signal=>signal.source==='Thị trường'));
  assert.equal(buildSignals({...base,flow:{foreign:1e9,prop:2e9}})[2].verdict,'support');
  assert.equal(buildSignals({...base,flow:{foreign:1e9,prop:null}})[2].verdict,'missing');
});

test('hồ sơ giữ phiên của Money Flow và bỏ nhận định vị thế đã cũ',()=>{
 const [flow,structure,desk]=workspaceSignals({asOf:'2026-12-25',
   sector:{name:'Ngân hàng',inflow:false,flow:-.2,rs:-4,momentum:-2,note:'Suy yếu'} as SectorFlow,
   decisionAsOf:'2026-12-24'});
 assert.equal(flow.asOf,'2026-12-25');
 assert.equal(flow.verdict,'against');
 assert.ok(flow.detail?.includes('CMF ngành -0.20'));
 assert.equal(structure.verdict,'missing');
 assert.equal(desk.verdict,'missing');
});
