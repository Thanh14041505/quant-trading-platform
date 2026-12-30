import test from 'node:test';
import assert from 'node:assert/strict';
import {admissionGate} from '../src/recommend/engine';

const gate=(ids:string[])=>admissionGate({row:{status:'FILTERED'},scanGates:ids.map(id=>({id,detail:id+' 1.2 tỷ'}))} as any,{} as any,0);

test('mã chỉ thiếu thanh khoản hoặc giá thấp không bị dán nhãn thiếu dữ liệu',()=>{
  assert.equal(gate(['liquidity'])?.id,'liquidity');
  assert.equal(gate(['priceFloor','liquidity'])?.id,'priceFloor');
  assert.equal(gate(['liquidity'])?.detail,'Thanh khoản dưới ngưỡng lọc của Scanner.');
});

test('có lỗi dữ liệu hoặc không rõ lý do thì vẫn là thiếu dữ liệu',()=>{
  assert.equal(gate(['liquidity','data'])?.id,'data');
  assert.equal(gate([])?.id,'data');
});
