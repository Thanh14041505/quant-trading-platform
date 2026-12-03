import test from 'node:test';
import assert from 'node:assert/strict';
import {SMART_PRESETS} from '../src/smart-filters';
import {ADVANCED_NAMES} from '../src/signal-events/engine';
import {matchesMethod,eventMethods} from '../src/signal-events/methods';
const smart=(ruleId:string)=>({origin:'SMART' as const,ruleId});
const advanced=(ruleId:string)=>({origin:'ADVANCED' as const,ruleId});
test('every current automatic and advanced rule maps to at least one comparison method',()=>{
 for(const e of [...SMART_PRESETS.map(r=>smart(r.id)),...Object.keys(ADVANCED_NAMES).map(advanced)]){
  const tags=eventMethods(e);assert.ok(tags.length,e.ruleId);assert.equal(new Set(tags).size,tags.length);
 }
});
test('Ichimoku and BB isolate their rules while confluence appears under each contributing method',()=>{
 assert.ok(matchesMethod(advanced('DG_BREAK_M'),'ICHIMOKU'));
 assert.ok(!matchesMethod(advanced('DG_BREAK_M'),'BB'));
 for(const pp of ['BB','MA','CMF'] as const)assert.ok(matchesMethod(smart('BB_BASE'),pp));
 for(const pp of ['ICHIMOKU','MA','CMF'] as const)assert.ok(matchesMethod(smart('BASE_CONFLUENCE'),pp));
 assert.ok(!matchesMethod(smart('BB_BREAK'),'MA'));
 assert.ok(!matchesMethod(smart('RISING_BASE'),'BB'));
 for(const oscillator of ['RSI','MACD','MFI','CMF'] as const){
  for(const kind of ['bull_reg','bull_hid','bear_reg','bear_hid']){
   assert.deepEqual(eventMethods(advanced('DIV_'+oscillator+'_'+kind)),['DIVERGENCE',oscillator]);
  }
 }
 assert.ok(matchesMethod(advanced('UNKNOWN'),'all'));assert.ok(!matchesMethod(advanced('UNKNOWN'),'ICHIMOKU'));
});
