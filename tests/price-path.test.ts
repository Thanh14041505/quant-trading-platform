import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from '../src/model';
import {EXACT_SMART_PRESETS} from '../src/smart-filters';
import {boardFor,limitsFor,setupMap,planKind,bufferedStop} from '../src/entry-pricing';
import {advanceTrail,exitLots,weightedPlan} from '../src/position-policy';
import {rollingStudy} from '../src/validation/walk-forward';
import {pathStats,pricePath,quantile,wilson} from '../src/signal-events/path';
import type {ForwardSignal} from '../src/signal-events/forward';
import {validateSettings} from '../src/settings-validation';

test('PRICE-2 · không suy chiến thuật theo chuỗi, ưu tiên sàn chỉ định, không nới giới hạn lỗ',()=>{
 for(const p of EXACT_SMART_PRESETS)assert.ok(setupMap.has(p.id),p.id);
 assert.equal(planKind('RULE_TRIGGER:BB_BREAK'),'BREAKOUT');
 assert.equal(planKind('FAKE_BREAK'),'PULLBACK');
 assert.equal(planKind('TREND_CONTINUATION',true),'PROBE');
 const s={...defaults,autoBoards:{AAA:'HNX' as const},pricingProfiles:{PULLBACK:{padAtr:.25,adaptive:true}}};
 assert.equal(boardFor(s,'AAA'),'HNX');
 assert.equal(boardFor({...s,boardOverrides:'AAA,UPCOM'},'AAA'),'UPCOM');
 const rules=limitsFor('PULLBACK',s,'HNX');
 assert.equal(bufferedStop(10000,400,10500,rules,true),9700);
 assert.throws(()=>validateSettings({...s,pricingProfiles:{HOLD:{tp1Pct:70,tp2Pct:50}}}));
});
test('Chia ba phần không bịa TP2, SL chỉ tăng và R gộp tính phí',()=>{
 const rules={...limitsFor('SWING',defaults),tp1Pct:40,tp2Pct:30};
 assert.deepEqual(exitLots(1000,false,rules),{first:400,next:0,runner:600});
 assert.deepEqual(exitLots(1000,true,rules),{first:400,next:300,runner:300});
 const w=weightedPlan(1000,10000,9000,12000,13000,rules,defaults)!;
 assert.ok(w.rr<1.4&&w.rr>1);
 const trail=advanceTrail({stop:10000,peak:10500,atr:300},{time:1,open:10000,close:9800,low:9700,high:10000,volume:1},10500,true,rules);
 assert.equal(trail.stop,10000);
});

test('Đường giá sau TP1 chỉ xét TP2 từ phiên sau và trước SL',()=>{
 const t={id:'t',symbol:'AAA',observedAt:0,knownAt:0,source:'SCANNER',status:'READY',score:88,regime:'BULL',playbook:'PULLBACK',vsa:'NONE',close:10000,low:9900,high:10000,provider:'test',stop:9000,target:11000,target2:12000,minSellSessions:1,costs:defaults,session:'2026-01-01'} as ForwardSignal;
 const bars=[0,1,2].map(i=>({time:i+1,open:10000,low:9500,high:12500,close:11000,volume:1e6}));
 assert.equal(pricePath(t,10000,bars.slice(0,2)).second,false);
 const path=pricePath(t,10000,bars);
 assert.equal(path.second,true);
 bars[1].low=8500;
 assert.equal(pricePath(t,10000,bars).first,false);
 assert.equal(quantile([1,3],.25),1.5);
 assert.equal(wilson(Array(29).fill(true)).rate,null);
 const rows=Array(30).fill({ticket:t,result:{state:'CLOSED',path,entry:10000,mae:-1,mfe:2,netPct:1,knownOn:'2026-01-10'}});
 assert.equal(pathStats(rows,'2026-01-10').n,0);
 assert.equal(pathStats(rows,'2026-01-11').rates[1].rate,1);
});

test('WF-1 · cửa sổ không chồng, purge nhãn, khóa kết quả và giữ riêng đuôi',()=>{
 const days=Array.from({length:200},(_,i)=>String(i));
 const sample=days.map((_,i)=>({i,symbol:i%2?'AAA':'BBB',kind:'SWING',rr:i%2?2:1.6,r:i%2?1:-1,net:i%2?3:-4,mae:2}));
 const study=rollingStudy(sample,days,80,40);
 assert.equal(study.reservedFrom,'160');
 assert.equal(study.folds[0].locked.rr,1.8);
 assert.equal(study.folds[0].baseline.n,30);
 assert.equal(study.folds[0].candidate.n,15);
 assert.deepEqual(rollingStudy(sample.slice(0,160),days,80,40),study);
 const changed=rollingStudy(sample.map(x=>x.i>=70?{...x,net:80}:x),days,80,40);
 assert.deepEqual(changed.folds[0].locked,study.folds[0].locked);
 assert.equal(rollingStudy([],days,80,40).folds[0].locked.rr,0);
});
