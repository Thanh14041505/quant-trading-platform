import {FULL_WATCHLIST} from '../src/quant/config';
import {defaults,demoFeeds} from '../src/model';
import test from 'node:test';
import assert from 'node:assert/strict';
import {analysisWorkerCount,splitAnalysis} from '../src/analysis-pool';
import type {AnalysisRequest,AnalysisReply,AnalysisWire} from '../src/analysis-pipeline';

test('large scans divide one batch without reordering, repeating or losing errors',()=>{
  const sent:AnalysisRequest[][]=[[],[]],received:AnalysisReply[]=[];
  const pool=splitAnalysis(sent.map(q=>({postMessage:r=>q.push(r)})),r=>received.push(r));
  const {FPT,TCB,HPG,MSN}=demoFeeds(['FPT','TCB','HPG','MSN'],400);
  const job:AnalysisRequest={job:4,epoch:1,settings:defaults,mode:'demo',detail:false,patch:{FPT,TCB,HPG,MSN}};
  pool.postMessage(job);
  assert.deepEqual(sent.map(q=>Object.keys(q[0].patch)),[['FPT','HPG'],['TCB','MSN']]);
  const wire={} as AnalysisWire;
  const right={job:4,epoch:1,results:{TCB:wire},errors:{MSN:'bad'}};
  pool.accept(1,right);pool.accept(1,right);pool.accept(0,{...right,job:3});
  assert.equal(received.length,0);
  pool.accept(0,{job:4,epoch:1,results:{FPT:wire,HPG:wire},errors:{}});
  assert.deepEqual(Object.keys(received[0].results),['FPT','TCB','HPG']);
  assert.deepEqual(received[0].errors,{MSN:'bad'});
  pool.postMessage({...job,job:5,detail:true,patch:{FPT:job.patch.FPT}});
  assert.deepEqual(sent.map(q=>q.length),[2,1]);
});
test('small lists and constrained machines use one worker',()=>{
  assert.equal(analysisWorkerCount(8,{hardwareConcurrency:16}),1);
  assert.equal(analysisWorkerCount(FULL_WATCHLIST.length,{hardwareConcurrency:8,deviceMemory:2}),1);
  assert.equal(analysisWorkerCount(FULL_WATCHLIST.length,{hardwareConcurrency:2}),1);
  assert.equal(analysisWorkerCount(FULL_WATCHLIST.length,{hardwareConcurrency:8,deviceMemory:8}),2);
});
