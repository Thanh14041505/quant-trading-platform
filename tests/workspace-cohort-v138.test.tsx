import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {WorkspaceSlot} from '../src/workspace/WorkspaceSlot';
import {scannerTabFromHash,screenFromHash} from '../src/workspace/ui-state';
import {createMapPipeline} from '../src/market-map/map-pipeline.mjs';
import {analyze,defaults} from '../src/model';
import type {Analysis,Feed} from '../src/model';
import type {Candle} from '../src/quant/types';
import {captureRun,DESK_VERSION,validateLedgerBackup} from '../src/desk/engine';
import type {LedgerRun} from '../src/desk/engine';
import {buildCohort,cohortDefaults,cohortOutcomes,cohortPrice} from '../src/desk/cohort';
import {CohortPanel} from '../src/desk/CohortPanel';
const dates=['2026-10-16','2026-10-19','2026-10-20','2026-10-21','2026-10-22','2026-10-23','2026-10-26','2026-10-27'];
const clock=(d:string,hour=18)=>Date.parse(d+`T${hour}:00:00+07:00`);
const feed=(end:string,price=10000):Feed=>({candles:dates.filter(d=>d<=end).map((d,i)=>({time:Date.parse(d+'T00:00:00+07:00')/1000,open:price+i*10,close:price+i*10,high:price+i*10+50,low:price+i*10-50,volume:1e6})),source:'TEST SYNTHETIC ONLY',fetchedAt:clock(end),sessionDate:end,cached:true});
function recorded(date:string,specs:{symbol:string;score:number;focus?:boolean;decision?:string}[],phase:'EARLY'|'CLOSED'='CLOSED',scope=specs.map(s=>s.symbol)){
 const f=feed(date);if(phase==='EARLY')f.fetchedAt=clock(date,14);
 const analyses=specs.map(s=>({row:{symbol:s.symbol,price:f.candles.at(-1)!.close,status:'OK',sessionLagDays:0},feed:f,score:s.score,strength:{score:s.score,asOf:phase==='EARLY'?dates[dates.indexOf(date)-1]:date,version:'STRENGTH-1'},action:s.decision==='BUY_NOW'?'CÓ THỂ MUA':s.decision==='PROBE'?'THĂM DÒ':'CHỜ',reason:'TEST ONLY',decision:s.decision??'WAIT_SETUP',setup:'NONE',accumulation:{state:'BASE'},ticket:null,playbooks:[],primaryId:null,hasBenchmark:true} as unknown as Analysis));
 return captureRun(analyses,{VNINDEX:f,...Object.fromEntries(specs.map(s=>[s.symbol,f]))},defaults,scope,'live',clock(date,phase==='EARLY'?14:18),specs.filter(s=>s.focus).map(s=>s.symbol))!;
}
test('module hashes cannot reset the saved scanner tab; a slot is lazy and inaccessible when initially inactive',()=>{
 assert.equal(scannerTabFromHash('#scanner-list'),'list');for(const h of ['#market-map','#desk','#stock-EVF','#scanner-fake'])assert.equal(scannerTabFromHash(h),null);
 assert.equal(screenFromHash('#market-map'),'map');assert.equal(screenFromHash('#scanner-signals'),'scanner');assert.equal(screenFromHash('', 'desk'),'desk');
 assert.equal(renderToStaticMarkup(<WorkspaceSlot active={false} name="map"><span>Not visited</span></WorkspaceSlot>),'');
 assert.match(renderToStaticMarkup(<WorkspaceSlot active={true} name="map"><span>Mounted</span></WorkspaceSlot>),/data-workspace="map"/);
});
test('Market Map dispatches immediately, keeps one latest input, ignores stale jobs and never resets a completed result on update',()=>{
 const sent:any[]=[],states:any[]=[],inputs:any[]=[],p=createMapPipeline((v:any)=>sent.push(v),(v:any,input?:any)=>{states.push(v);inputs.push(input);});
 p.update({feeds:'first'});assert.equal(sent.length,1);p.update({feeds:'second'});p.update({feeds:'third'});assert.equal(sent.length,1);
 p.receive({job:sent[0].job,map:'obsolete'});assert.equal(sent.length,2);assert.equal(sent[1].feeds,'third');assert.equal(states.some(s=>s.result?.map==='obsolete'),false);
 p.receive({job:999,map:'foreign'});p.receive({job:sent[1].job,map:'current'});assert.equal(states.at(-1).result.map,'current');assert.strictEqual(inputs.at(-1),sent[1]);
 p.update({feeds:'fourth'});assert.deepEqual(states.at(-1),{computing:true});assert.equal(states.some(s=>s.result===null),false);
 p.dispose();p.receive({job:sent.at(-1).job,map:'disposed'});assert.equal(states.some(s=>s.result?.map==='disposed'),false);
});
test('daily observations freeze actual Focus/BUY/PROBE sources and explicit score session; invalid backup tags are rejected',()=>{
 const r=recorded('2026-10-27',[{symbol:'EVF',score:75,focus:true,decision:'PROBE'},{symbol:'AAA',score:80,decision:'BUY_NOW'}]);
 assert.equal(r.version,DESK_VERSION);assert.deepEqual(r.rows.find(r=>r.symbol==='EVF')!.selectionSources,['FOCUS','PROBE']);assert.equal(r.rows.find(r=>r.symbol==='EVF')!.focusRank,1);
 assert.equal(r.rows[0].scoreSession,'2026-10-27');assert.doesNotThrow(()=>validateLedgerBackup({schema:1,runs:[r]},clock('2026-10-27')+1000));
 const bad=structuredClone(r);(bad.rows[0].selectionSources as unknown as string[])=['FAKE_INSTITUTIONAL'];assert.throws(()=>validateLedgerBackup({schema:1,runs:[bad]},clock('2026-10-27')+1000));
});
test('EVF stays in the cohort after leaving Top10, while rolling median describes observed strength instead of forcing a sell',()=>{
 const runs=dates.slice(1).map((d,i)=>recorded(d,[{symbol:'EVF',score:72+i,focus:i===0},{symbol:'AAA',score:40,focus:true}]));
 const f=feed('2026-10-27'),report=buildCohort(runs,{VNINDEX:f,EVF:f,AAA:f},{...cohortDefaults,window:5},'live',clock('2026-10-27'));
 const e=report.rows.find(r=>r.symbol==='EVF')!;assert.equal(e.first.run.observedDate,'2026-10-19');assert.equal(e.lastSelected.run.observedDate,'2026-10-19');assert.equal(e.state,'RETAINED_STRONG');assert.equal(e.selectedNow.length,0);assert.equal(e.samples,5);assert.equal(e.median,76);assert.equal(e.scoreNow,78);assert.equal(report.visible[0].symbol,'EVF');assert.match(e.reason,/không tự kết luận/);
});
test('missing result or removed universe preserves membership and is not labelled weakening',()=>{
 const first=recorded('2026-10-19',[{symbol:'EVF',score:75,focus:true}]),missing=recorded('2026-10-27',[{symbol:'AAA',score:60,focus:true}],'CLOSED',['AAA','EVF']),f=feed('2026-10-27');
 const a=buildCohort([first,missing],{VNINDEX:f,EVF:f,AAA:f},cohortDefaults,'live',clock('2026-10-27')).rows.find(r=>r.symbol==='EVF')!;assert.equal(a.state,'MISSING');assert.match(a.reason,/không coi/);
 const outside={...missing,scope:['AAA']};const b=buildCohort([first,outside],{VNINDEX:f,EVF:f,AAA:f},cohortDefaults,'live',clock('2026-10-27')).rows.find(r=>r.symbol==='EVF')!;assert.equal(b.state,'OUT_OF_SCOPE');
});
test('zero/missing scores and repeated scans cannot fabricate five sessions of strength or overwrite the original closed score',()=>{
 const closed=recorded('2026-10-26',[{symbol:'EVF',score:70,focus:true}]),early=recorded('2026-10-27',[{symbol:'EVF',score:95,focus:true}],'EARLY');
 const f=feed('2026-10-27'),a=buildCohort([closed,closed,early],{VNINDEX:f,EVF:f},{...cohortDefaults,window:5},'live',clock('2026-10-27')).rows[0];assert.equal(a.samples,1);assert.equal(a.median,70);assert.equal(a.enough,false);assert.equal(a.series[0].observedDate,'2026-10-26');
 const invalid=structuredClone(closed);invalid.rows[0].scoreAvailable=false;invalid.rows[0].score=0;const b=buildCohort([invalid],{VNINDEX:f,EVF:f},cohortDefaults,'live',clock('2026-10-27')).rows[0];assert.equal(b.samples,0);assert.equal(b.median,null);
});
test('legacy checklist points and reconstructed data never become prospective strength/cohort evidence',()=>{
 const old=recorded('2026-10-19',[{symbol:'EVF',score:100,focus:true}]),f=feed('2026-10-27');old.version='DESK-7';
 assert.equal(buildCohort([old],{VNINDEX:f,EVF:f},cohortDefaults,'live',clock('2026-10-27')).rows.length,0);
 const reconstructed={...old,version:DESK_VERSION,origin:'RECONSTRUCTED'} as LedgerRun;assert.equal(buildCohort([reconstructed],{VNINDEX:f,EVF:f},cohortDefaults,'live',clock('2026-10-27')).rows.length,0);
 const legacy=recorded('2026-10-19',[{symbol:'EVF',score:70,decision:'PROBE'}]);legacy.version='DESK-8';delete legacy.rows[0].selectionSources;delete legacy.rows[0].focusRank;const r=buildCohort([legacy],{VNINDEX:f,EVF:f},cohortDefaults,'live',clock('2026-10-27'));assert.equal(r.rows.length,1);assert.deepEqual(r.rows[0].sourceHistory,['PROBE']);assert.ok(!r.rows[0].sourceHistory.includes('FOCUS'));
});
test('a30-stock display cap never removes overflow members from evaluation and filters never create fake returns',()=>{
 const specs=Array.from({length:40},(_,i)=>({symbol:'S'+i,score:40+i,focus:true})),run=recorded('2026-10-19',specs),f=feed('2026-10-27'),feeds:Record<string,Feed>={VNINDEX:f,...Object.fromEntries(specs.map(s=>[s.symbol,f]))},report=buildCohort([run],feeds,{...cohortDefaults,limit:30},'live',clock('2026-10-27'));
 assert.equal(report.visible.length,30);assert.equal(report.overflow.length,10);assert.equal(report.allSelections.length,40);
 const outcomes=cohortOutcomes(report.allSelections,feeds,5);assert.equal(outcomes[0].total,40);assert.equal(outcomes[0].matured,40);assert.equal(outcomes[0].pending,0);
 const pending=cohortOutcomes(report.allSelections,feeds,10)[0];assert.equal(pending.matured,0);assert.equal(pending.pending,40);assert.equal(pending.mean,null);
 const broken={...feeds,S0:structuredClone(feeds.S0)};broken.S0.candles=broken.S0.candles.filter(b=>new Date((b.time+25200)*1000).toISOString().slice(0,10)!=='2026-10-22');assert.equal(cohortOutcomes(report.allSelections,broken,5)[0].missing,1);const illiquid={...feeds,S0:structuredClone(feeds.S0)};illiquid.S0.candles[3].volume=0;assert.equal(cohortOutcomes(report.allSelections,illiquid,5)[0].missing,1);
});
test('common-date price evidence is exact and refuses missing or zero-volume sessions',()=>{
 const bm=feed('2026-10-27'),stock={...bm,candles:bm.candles.map((b,i)=>({...b,open:b.open+i*20,close:b.close+i*20,high:b.high+i*20}))};
 const r=cohortPrice(stock,bm,5);assert.ok(r.rs!>0);assert.ok(Math.abs(r.rs!-((1+r.ret!/100)/(1+r.benchmark!/100)-1)*100)<1e-9);
 assert.equal(cohortPrice({...stock,candles:stock.candles.slice(0,-1)},bm,5).rs,null);
 const zero=structuredClone(stock);zero.candles[5].volume=0;assert.equal(cohortPrice(zero,bm,5).rs,null);
});
test('the automatic panel asks for no manual trade and shows sparse coverage and all-sources evaluation',()=>{
 const html=renderToStaticMarkup(<CohortPanel runs={[]} feeds={{}} mode="live" onOpen={()=>{}} onWatch={()=>{}}/>);
 for(const text of ['Không cần nhập giao dịch','Cửa sổ sức mạnh','Ngoài giới hạn','Không cộng','chưa có','Hiệu quả các nguồn lựa chọn'])assert.ok(html.toLowerCase().includes(text.toLowerCase()),text);
 assert.ok(!html.includes('Giá vốn<input'));assert.ok(!html.includes('Thêm kế hoạch'));
});

test('DESK-21 · theo dõi không trộn chính sách định giá, vẫn đọc được DESK-20',()=>{
 const first=recorded('2026-10-19',[{symbol:'EVF',score:70,focus:true}]);
 const next=recorded('2026-10-27',[{symbol:'AAA',score:80,focus:true}]);
 const f=feed('2026-10-27');
 const symbols=(runs:LedgerRun[])=>buildCohort(runs,{VNINDEX:f,EVF:f,AAA:f},cohortDefaults,'live',clock('2026-10-27')).rows.map(r=>r.symbol);
 first.settingsKey='{"alphaTrend":false}';
 next.settingsKey='{"alphaTrend":true,"setupPricing":"SETUP-1"}';
 assert.deepEqual(symbols([first,next]),['AAA']);
 next.settingsKey='{"alphaTrend":true}';
 assert.ok(symbols([first,next]).includes('EVF'));
 first.version='DESK-20';
 assert.deepEqual(symbols([first]),['EVF']);
 assert.deepEqual(symbols([first,next]),['AAA']);
});
