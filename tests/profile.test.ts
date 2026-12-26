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
