import test from 'node:test';
import assert from 'node:assert/strict';
import {blockerOf} from '../src/overview/blocker';

test('ưu tiên cổng bị chặn, ghi rõ khi chỉ là sơ bộ',()=>{
  const a={decision:'WAIT_PRICE',reason:'Giá trên vùng mua',row:{symbol:'AAA'}} as any;
  assert.match(blockerOf(a,true),/Giá trên vùng mua/);
  assert.match(blockerOf({...a,scanGates:[{id:'liquidity',detail:'Thanh khoản thấp'}]},false),/^Sơ bộ\. .*Thanh khoản thấp/);
  assert.match(blockerOf(undefined,true),/chưa phân tích/);
});
