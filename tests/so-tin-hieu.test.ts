import test from 'node:test';
import assert from 'node:assert/strict';
import {demoFeeds} from '../src/model';
import {closedDaily} from '../src/money-flow/pack';
import {vnDateFromUnix} from '../src/quant/dates';
import {captureEntries,scoreJournal} from '../src/journal/journal';

const now=Date.parse('2026-12-23T17:00:00+07:00');
const demo=demoFeeds(['FPT'],100,now);
// Cổ phiếu tăng 1 điểm mỗi phiên, VNINDEX đi ngang: phần hơn VNINDEX phải bằng đúng mức tăng của mã.
const feed=(f:typeof demo.FPT,step:number)=>({...f,source:'test',candles:f.candles.map((b,i)=>{const c=100+i*step;return {...b,open:c,high:c,low:c,close:c};})});
const feeds={FPT:feed(demo.FPT,1),VNINDEX:feed(demo.VNINDEX,0)};
const bars=closedDaily(feeds.FPT.candles,feeds.FPT.fetchedAt);
const row={symbol:'FPT',setup:'BREAKOUT',why:'t'} as any;

test('chỉ ghi đúng phiên đã chốt',()=>{
 const session=vnDateFromUnix(bars.at(-1)!.time);
 const f={...feeds.FPT,sessionDate:session,fetchedAt:Date.parse(session+'T17:00:00+07:00')};
 const c={buy:[],pending:[],locked:[row]};
 assert.equal(captureEntries(c,{FPT:f},session,now).length,1);
 assert.equal(captureEntries(c,{FPT:{...f,fetchedAt:Date.parse(session+'T10:00:00+07:00')}},session,now).length,0);
});
test('chấm so với VNINDEX và bỏ qua mẫu chưa đủ phiên',()=>{
 const entry=(i:number)=>({id:String(i),symbol:'FPT',session:vnDateFromUnix(bars.at(i)!.time),observedAt:i,group:'locked' as const,setup:'BREAKOUT',why:'t',close:1});
 const [s]=scoreJournal([entry(-10),entry(-1)],feeds,5);
 assert.deepEqual([s.total,s.scored],[2,1]);
 assert.ok(s.avg!>0&&Math.abs(s.avg!-s.excess!)<1e-9);
});

test('Chấm theo lịch VNINDEX, không dời đích khi thiếu phiên cổ phiếu',()=>{
 const e={id:'x',symbol:'FPT',session:vnDateFromUnix(bars.at(-10)!.time),observedAt:now,group:'buy' as const,setup:'A',why:'t',close:1};
 const gap=(offset:number)=>({...feeds,FPT:{...feeds.FPT,candles:bars.filter(b=>b!==bars.at(offset))}});
 assert.equal(scoreJournal([e],gap(-5),5)[0].scored,0);
 assert.equal(scoreJournal([e],gap(-8),5)[0].avg,scoreJournal([e],feeds,5)[0].avg);
});

import {observations} from '../src/journal/observations';
import {scanSnapshot} from '../src/decision/snapshot';
import {buildDecisionRun} from '../src/decision/record';
import {defaults} from '../src/model';
test('Một quan sát đầu cho mỗi cấu hình, không ghi demo hay sai phiên',()=>{
 const snapshot=scanSnapshot(feeds,['FPT'],defaults,'live',now);
 const run=buildDecisionRun(snapshot,[],new Map(),defaults,new Map());
 Object.assign(run.records[0],{finalStatus:'WAIT',group:'PRICE',price:20000});
 const next={...run,observedAt:now+1,snapshot:{...snapshot,observedAt:now+1}};
 assert.equal(observations([next,run]).length,1);
 assert.equal(observations([next,run])[0].observedAt,now);
 for(const patch of [{mode:'demo' as const},{runId:'khác'},{cutoffICT:null}]){
  assert.equal(observations([{...run,snapshot:{...snapshot,...patch}}]).length,0);
 }
 assert.equal(observations([{...run,records:[]}]).length,0);
});

test('Đối chứng chỉ lấy mã đủ thanh khoản của cùng rổ và ngày',()=>{
 const e={id:'x',symbol:'FPT',session:vnDateFromUnix(bars.at(-10)!.time),observedAt:now,group:'buy' as const,setup:'A',why:'t',close:1,scope:['FPT','ABC']};
 const liquid=(step:number)=>({...feeds.FPT,candles:feed(demo.FPT,step).candles.map(b=>({...b,volume:1e8}))});
 const [s]=scoreJournal([e],{...feeds,FPT:liquid(1),ABC:liquid(0),XYZ:liquid(8)},5);
 assert.ok(Math.abs(s.vsPeers!-s.avg!/2)<1e-8);
 assert.equal(s.peerSamples,1);
 assert.equal(scoreJournal([e],{...feeds,FPT:liquid(1)},5)[0].vsPeers,null);
});
