import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {MethodFitPanel} from '../src/MethodFitPanel';
import {ResearchMethods,researchMethodFit,researchMethodLeaders,researchMethodLevels} from '../src/market-map/ResearchMethods';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {methodFit,methodReadiness} from '../src/method-fit';
import type {Playbook} from '../src/execution';
import {analyze,defaults as currentDefaults, type Feed} from '../src/model';
// Preserve the original policy for historical decision fixtures.
const defaults={...currentDefaults,planMode:'CLASSIC' as const};

import {replayClock,replayPrefix,replaySymbol} from '../src/replay/engine';
import type {RuleProfile} from '../src/strategy-lab/profiles';

function plan(id: Playbook['id'], matched: boolean, candidate = true): Playbook {
  return {id, name:id, candidate, setup:"PULLBACK_UPTREND", sources:[], thesis:"", trigger:"", countertrend:false, score:0, ticket:null, decision:"WAIT_SETUP", reason:"", blockers:[], triggerOk:true, evidence:[
    {label:'Trend', ok:true, weight:2, role:'lead', source:'test'},
    {label:'Support', ok:matched, weight:1, role:'lead', source:'test'}
  ]};
}
test('fit follows lead evidence even when the other plan can buy', () => {
  const ma = {...plan('MA_RETEST',false), decision:'BUY_NOW' as const};
  const ichi = {...plan('ICHI_RETEST',true), decision:'WAIT_CONFIRMATION' as const};
  assert.equal(methodFit([ma,ichi])?.id,ichi.id);
  assert.equal(methodFit([ma,ichi],{strategyLeads:'MA'})?.id,ma.id);
  assert.deepEqual(methodFit([ma,ichi])?.supporting,[ma.name]);
});
test('partial, tied and absent candidates remain distinguishable', () => {
  const ma = plan('MA_RETEST',true,false), ichi = plan('ICHI_RETEST',true,false);
  const fit = methodFit([ma,ichi]);
  assert.equal(fit?.candidate,false);
  assert.deepEqual(fit?.tied,[ma.name]);
  assert.deepEqual(fit?.supporting,[]);
  assert.equal(methodFit([plan('TREND_CONTINUATION',true,false)]),null);
});
test('saved replay inputs reproduce v1.43 actions and attach the method to its own plan', () => {
  const load = (name:string):Feed => JSON.parse(readFileSync('docs/entry-v143/'+name+'.json','utf8'));
  const benchmark = load('VNINDEX');
  for (const [symbol,date,decision] of [['VIX','2025-07-09','WAIT_CONFIRMATION'],['VND','2025-07-22','BUY_NOW']]) {
    const a = replaySymbol(symbol,load(symbol),benchmark,{...defaults,minProfitPct:6},date,false);
    assert.equal(a.decision,decision);
    const html = renderToStaticMarkup(createElement(MethodFitPanel,{a}));
    assert.match(html,/Vị trí giá theo khung/);
    assert.match(html,/Kế hoạch Scanner đang chọn/);
    assert.ok(a.methodFit && a.playbooks.some(p => p.id === a.methodFit?.id && p.name === a.methodFit.name));
  }
});

test('Market Map can rank the monthly retest from chart evidence while preserving Scanner execution', () => {
  const {feeds} = JSON.parse(readFileSync('docs/entry-audit/provider-sample.json','utf8')) as {feeds:Record<string,Feed>};
  const date = '2026-10-22';
  const stock = replayPrefix(feeds.NAB,date), benchmark = replayPrefix(feeds.VNINDEX,date), clock = replayClock(date);
  const scanner = analyze('NAB',stock,benchmark,defaults,false,false,clock);
  const research = analyze('NAB',stock,benchmark,defaults,false,false,clock,true);
  assert.deepEqual(research.ticket,scanner.ticket);
  assert.equal(research.decision,scanner.decision);
  assert.equal(research.primaryId,scanner.primaryId);
  assert.deepEqual(research.methodFit,scanner.methodFit);
  // The 30-point boundary retains STRONG_BEAR from the preceding session. Both routes block.
  assert.equal(scanner.row.regime,'STRONG_BEAR');
  assert.equal(scanner.decision,'BLOCKED');
  assert.equal(research.playbooks.find(p=>p.id==='ICHI_RETEST')?.name,'Retest Tenkan W · D/W/M');
  const monthlyRetest = research.methodVariants?.find(p=>p.id==='ICHI_RETEST');
  assert.equal(monthlyRetest?.name,'Retest Kijun M · D/W/M');
  assert.ok(monthlyRetest?.watchLevels?.some(level=>level.label==='Kijun M' && level.frame==='M'));

  const ichiOnly = {...research, playbooks:research.playbooks.filter(p=>p.id==='ICHI_RETEST'), strategyProfile:'MA'};
  assert.equal(researchMethodFit(ichiOnly)?.name,monthlyRetest?.name);
  assert.deepEqual(researchMethodLeaders(ichiOnly),[monthlyRetest]);
  assert.deepEqual(researchMethodLevels(ichiOnly),monthlyRetest?.watchLevels);
});

test('Market Map preserves technical ties and displays an adverse out-of-sample result independently', () => {
  const load = (name:string):Feed => JSON.parse(readFileSync('docs/entry-v143/'+name+'.json','utf8'));
  const a = replaySymbol('VIX',load('VIX'),load('VNINDEX'),defaults,'2025-07-09',false);
  const input = {...a,marketContext:undefined,playbooks:[plan('ICHI_RETEST',true),plan('MA_RETEST',true)]};
  const row = {id:'MA_FLOW',frame:'D',evidence:'ÂM / CHƯA CÓ LỢI THẾ SAU PHÍ',trades:21,net:-4.6,dd:-8.5,firstTest:'2025-01-02'} as RuleProfile;
  const html = renderToStaticMarkup(createElement(ResearchMethods,{a:input,profile:{cut:'2025-07-08',match:{row,matched:false,alert:false,note:''}}}));
  assert.match(html,/Đồng hạng theo checklist/);
  assert.match(html,/ICHI_RETEST/);
  assert.match(html,/MA_RETEST/);
  assert.match(html,/Lệnh ngoài mẫu<\/dt><dd>21/);
  assert.match(html,/-4\.60%/);
  assert.match(html,/Sụt giảm tối đa<\/dt><dd>-8\.50%/);
  const shortInput = {...a,feed:{...a.feed,candles:a.feed.candles.slice(-20)},playbooks:[plan('BREAKOUT',true)]};
  assert.equal(researchMethodFit(shortInput),null);
  const missing = renderToStaticMarkup(createElement(ResearchMethods,{missing:'Chưa tải được mã.'}));
  assert.match(missing,/Chưa tải được mã/);
  assert.match(missing,/Cần dữ liệu giá để đối chiếu hồ sơ/);
});

test('the structural leader explains a context tiebreak while the executable retest remains independent', () => {
  const load = (name:string):Feed => JSON.parse(readFileSync('docs/entry-v143/'+name+'.json','utf8'));
  const a = replaySymbol('VIX',load('VIX'),load('VNINDEX'),defaults,'2025-07-09',false);
  const recovery: Playbook = {...plan('REVERSAL',true),name:'Wyckoff · lấy lại đáy',ruleId:'WYCKOFF_SPRING_TEST',triggerOk:false,trigger:'Chờ đóng vượt nến test.'};
  const ichi: Playbook = {...plan('ICHI_RETEST',true),name:'Retest Kijun W',decision:'BUY_NOW'};
  const input: typeof a = {...a,playbooks:[ichi,recovery],primaryId:ichi.id,marketContext:{...a.marketContext!,scenario:'RANGE',market:'SIDEWAYS',d:'Tăng',w:'Đan xen',m:'Giảm',rs20:1.6,rs60:-2.1}};
  assert.deepEqual(researchMethodLeaders(input),[recovery]);
  assert.equal(input.primaryId,ichi.id);
  assert.equal(methodReadiness(recovery),'waiting');
  const html = renderToStaticMarkup(createElement(ResearchMethods,{a:input}));
  assert.match(html,/<h3>Wyckoff · lấy lại đáy<\/h3>/);
  assert.match(html,/VNINDEX đi ngang · RS20 1\.60% · RS60 -2\.10%/);
  assert.match(html,/D tăng · W đan xen · M giảm/);
  assert.match(html,/Chờ kích hoạt.*Chờ đóng vượt nến test/);
  assert.match(html,/Retest Kijun W.*Bằng chứng dẫn dắt ngang nhau/);
  assert.doesNotMatch(html,/Điều kiện kỹ thuật đã đạt/);
});

test('a qualifying intraday checklist stays provisional without a recorded closed rule trigger', () => {
  const f:Feed=JSON.parse(readFileSync('docs/entry-v143/VIX.json','utf8'));
  const bm:Feed=JSON.parse(readFileSync('docs/entry-v143/VNINDEX.json','utf8'));
  const a = replaySymbol('VIX',f,bm,defaults,'2025-07-09',false);
  const p: Playbook = {...plan('ICHI_RETEST',true),watchLevels:[{label:'Kijun W',value:16000,frame:'W'}]};
  const input = {...a,playbooks:[p],moneyFlow:{...a.moneyFlow,excludedIntraday:true}};
  const html = renderToStaticMarkup(createElement(ResearchMethods,{a:input}));
  assert.match(html,/nến D chưa chốt/);
  assert.match(html,/Kiểm tra trên D · tham chiếu W/);
  assert.match(html,/Điều kiện đang tạm đạt trong phiên/);
  assert.doesNotMatch(html,/Điều kiện kỹ thuật đã đạt/);
});
