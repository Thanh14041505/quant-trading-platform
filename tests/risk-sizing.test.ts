import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sizeShares} from '../src/risk-sizing';
test('SIZE-1 · trần rủi ro, tỷ trọng, lô chẵn và mẫu số không hợp lệ',()=>{
 const x={capital:100e6,riskPct:1,riskMultiplier:1,maxPositionPct:20,unitLoss:900,unitBuyCost:10000};
 assert.equal(sizeShares(x),1100);
 assert.equal(sizeShares({...x,riskMultiplier:.5}),500);
 assert.equal(sizeShares({...x,maxPositionPct:6}),600);
 for(const unitLoss of [0,-1,NaN])assert.equal(sizeShares({...x,unitLoss}),0);
});
