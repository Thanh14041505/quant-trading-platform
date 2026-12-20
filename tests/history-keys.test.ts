import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from '../src/model';
import {analysisKey,recordVariants,sameStrategy,strategyKey} from '../src/desk/settings-key';
import {canonicalSessionSettingsKey} from '../src/desk/session-plan';
import {profileKey} from '../src/strategy-lab/profiles';
import {DESK_VERSION,signalChangeSummary,type LedgerRun} from '../src/desk/engine';
import {FULL_WATCHLIST,WATCHLIST_ADDED} from '../src/quant/config';
import {readFileSync} from 'node:fs';

test('Nhật ký và hồ sơ đọc được khóa cũ, worker vẫn tính lại ma trận',()=>{
 const on={...defaults,alphaTrend:true};
 const {alphaTrend,...legacy}=defaults;
 assert.notEqual(analysisKey(defaults),analysisKey(on));
 const key=strategyKey(on);
 assert.equal(key,analysisKey(legacy));
 assert.equal(key,strategyKey(defaults));
 assert.equal(profileKey(on,'live'),profileKey(legacy,'live'));
 assert.notEqual(key,strategyKey({...on,alphaExposure:true}));
 const profiles=recordVariants(profileKey(on,'live'),3);
 const plans=recordVariants(JSON.stringify(['d','live',[],canonicalSessionSettingsKey(on),'v']),3,true);
 for(const settings of [on,defaults,legacy]){
   const version=analysisKey(settings);
   assert.ok(sameStrategy(version,key));
   assert.ok(profiles.some(id=>JSON.parse(id)[3]===version));
   const sorted=JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(version)).sort(([a],[b])=>a<b?-1:1)));
   assert.ok(plans.some(id=>JSON.parse(id)[3]===sorted));
 }
 const runs=[legacy,on].map((s,i)=>({version:DESK_VERSION,mode:'live',observedAt:i,scope:['FPT'],
   settingsKey:analysisKey(s),rows:[{symbol:'FPT',triggers:i?['BB_BASE']:[]}]})) as LedgerRun[];
 assert.equal(signalChangeSummary(runs,'live',key)?.newSignals,1);
});
test('Bản xuất rổ khớp cấu hình thật',()=>{
 const audit=JSON.parse(readFileSync('docs/watchlist-audit-v1.7.json','utf8'));
 assert.equal(audit.total,FULL_WATCHLIST.length);
 assert.equal(audit.addedCount,WATCHLIST_ADDED.length);
 assert.deepEqual(audit.all,FULL_WATCHLIST);
 assert.deepEqual(readFileSync('docs/watchlist-v1.7.txt','utf8').trim().split(', '),FULL_WATCHLIST);
});
