import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from '../src/model';
import {planKind,limitsFor,setupPricingGroups} from '../src/entry-pricing';
import {strategyKey,sameStrategy} from '../src/desk/settings-key';
import {validateSettings} from '../src/settings-validation';

const enabled={...defaults,setupPricing:'SETUP-1' as const};
test('SETUP-1 · giữ nguyên mặc định và tách lịch sử của chế độ thử nghiệm',()=>{
 assert.ok(!sameStrategy(strategyKey(enabled),strategyKey(defaults)));
 assert.ok(sameStrategy(strategyKey(enabled),strategyKey({...enabled,alphaTrend:true})));
 validateSettings(enabled);
 const ids=Object.values(setupPricingGroups).flat();
 assert.equal(new Set(ids).size,14);
 for(const id of ids){
  const previous=id.startsWith('DG_')?'SWING':'BASE';
  assert.equal(planKind(id,false,defaults),previous);
  assert.equal(planKind(id,false,{...enabled,planMode:'CLASSIC'}),previous);
  assert.equal(planKind(id,true,enabled),'PROBE');
  assert.equal(planKind('RULE_TRIGGER:'+id,false,enabled),planKind(id,false,enabled));
 }
});
test('SETUP-1 · phân loại theo trigger, giữ trần rủi ro và các hồ sơ tùy chỉnh',()=>{
 for(const id of ['BASE_BB','BB_BASE','BASE_WYCKOFF'])assert.equal(planKind(id,false,enabled),'BREAKOUT');
 for(const id of ['BASE_MA','BASE_ICHIMOKU','BASE_SMC','BASE_CONFLUENCE'])assert.equal(planKind(id,false,enabled),'PULLBACK');
 for(const id of ['RSI','MACD','MFI','CMF'])assert.equal(planKind('BASE_'+id,false,enabled),'PROBE');
 for(const id of ['DG_W','DG_M'])assert.equal(planKind(id,false,enabled),'SWING');
 assert.equal(planKind('BASE',false,enabled),'BASE');
 const kind=planKind('RULE_TRIGGER:BASE_MA',false,enabled);
 assert.equal(limitsFor(kind,enabled).maxLoss,6);
 assert.equal(limitsFor(kind,{...enabled,pricingProfiles:{PULLBACK:{maxLoss:4}}}).maxLoss,4);
 assert.equal(planKind('BB_WATCH',false,enabled),planKind('BB_WATCH'));
});
