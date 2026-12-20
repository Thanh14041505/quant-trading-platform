import test from 'node:test';
import assert from 'node:assert/strict';
import {compareSetup} from '../scripts/setup-metrics';
import {setupEvents,studySettings,type Result,type SetupEvent} from '../scripts/setup-events';
import {analyze,type Settings} from '../src/model';
import {historicalFeed} from '../src/validation/study';
import {replayClock} from '../src/replay/engine';
import {readFileSync} from 'node:fs';
import {vnDateFromUnix as day} from '../src/quant/dates';

const dates=Array.from({length:349},(_,i)=>day(1700000000+i*86400));
function fill(netPct:number,index:number):Result{
 return {decision:'BUY_NOW',r:netPct/5,rr:1.8,exposure:.2,
  outcome:{state:'CLOSED',netPct,held:9,barrier:'TIME',deferred:false,knownOn:dates[index+10],
   entry:100,exit:100+netPct,mae:-6,mfe:10}};
}
function event(index:number,symbol:string,legacy:Result,trial:Result=legacy):SetupEvent{
 return {index,date:dates[index],id:'BASE_MA',symbol,legacy,trial};
}
const empty:Result={decision:'BUY_NOW',outcome:{state:'NO_FILL'}};
const summary=(e:SetupEvent[])=>compareSetup(e,['BASE_MA'],dates,10);
test('E(R) và DD tách tín hiệu trùng, lệnh không khớp và vị thế chưa đóng',()=>{
 const e=[event(249,'BBB',fill(10,249)),event(249,'AAA',fill(-5,249)),event(250,'AAA',fill(5,250)),
  event(260,'BBB',empty),event(260,'CCC',fill(-10,260)),event(262,'AAA',fill(-5,262),{decision:'LOW_RR'})];
 const {rows,total}=summary(e)[0];
 const {legacy:a,trial:b,shared}=rows[0];
 assert.equal(total.legacy.meanR,-.2);assert.equal(total.trial.n,4);assert.equal(total.shared,4);
 assert.equal(a.n,5);assert.equal(a.noFill,1);assert.equal(a.days,4);
 assert.equal(a.expectancyR,-.2);assert.equal(a.mfe,10);assert.equal(a.mae,-6);
 assert.equal(a.trades,2);assert.ok(Math.abs(a.maxDrawdown!-1.99)<1e-8);
 assert.equal(b.trades,1);assert.equal(b.n,4);assert.equal(shared,4);
 const locked=summary([event(249,'AAA',{decision:'PROBE',outcome:{state:'LOCKED'}})])[0].rows[0].trial;
 assert.equal(locked.maxDrawdown,null);assert.equal(locked.expectancyR,null);assert.equal(locked.pending,1);
});
test('Cắt cùng biên kỳ khi một nhánh hoãn bán và không loại nhầm kỳ toàn phần',()=>{
 const [all,dev,val,last]=summary([event(298,'AAA',fill(5,298),fill(-5,300)),event(308,'AAA',empty),event(329,'AAA',empty)]);
 assert.equal(all.rows[0].signals,3);assert.equal(dev.excluded,2);
 assert.equal(val.rows[0].signals,0);assert.equal(last.rows[0].signals,1);
});
test('Giá sau tín hiệu không thay đổi quyết định định giá trước đó',()=>{
 const {feeds}=JSON.parse(readFileSync(new URL('./fixtures/review-prices-2026-10-23.json',import.meta.url),'utf8'));
 for(const s of ['VNINDEX','MWG'])feeds[s].candles=feeds[s].candles.slice(-310);
 const data={feeds,dates:feeds.VNINDEX.candles.map((b:{time:number})=>day(b.time)),exchanges:{MWG:'HOSE' as const}};
 const before=setupEvents(data,'MWG');
 assert.ok(before.length>0);
 const e=before[0],clock=replayClock(e.date);
 for(const variant of ['legacy','trial'] as const){
  const s:Settings=variant==='legacy'?studySettings:{...studySettings,setupPricing:'SETUP-1'};
  const a=analyze('MWG',historicalFeed(feeds.MWG,e.date,1000)!,historicalFeed(feeds.VNINDEX,e.date,1000)!,s,false,false,clock);
  const play=a.playbooks.find(p=>p.id==='RULE_TRIGGER:'+e.id);
  assert.ok(play);
  assert.equal(play.decision,e[variant].decision);
 }
 for(const b of feeds.MWG.candles.slice(-10))for(const k of ['open','close','high','low'])b[k]*=2;
 const decisions=(e:SetupEvent[])=>e.map(x=>[x.date,x.id,x.legacy.decision,x.trial.decision]);
 assert.deepEqual(decisions(setupEvents(data,'MWG')),decisions(before));
});

test('Báo cáo công bố đối soát đủ các trạng thái và số lệnh đóng ở từng kỳ',()=>{
 const {windows}=JSON.parse(readFileSync(new URL('../docs/SETUP-STUDY.json',import.meta.url),'utf8')).data;
 const excluded=['LOW_RR','LOW_REWARD','WAIT_PRICE','WAIT_CONFIRMATION','EXTENDED','NO_PLAN','BLOCKED'];
 for(const w of windows)for(const branch of ['legacy','trial']){
  let fills=0,signals=0;
  for(const row of w.rows){
   const r=row[branch];
   assert.equal(excluded.reduce((n,k)=>n+(r.decisions[k]??0),0)+r.issued,row.signals);
   assert.equal(r.n+r.noFill+r.pending,r.issued);
   assert.ok(row.shared<=r.n);
   fills+=r.n;
   signals+=row.signals;
  }
  assert.equal(w.total[branch].n,fills);
  assert.equal(w.total.signals,signals);
 }
});
