import {renderToStaticMarkup} from 'react-dom/server';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Ideas} from '../src/overview/Ideas';
import type {Pick,RecommendReport} from '../src/recommend/engine';
import {overviewMarket} from '../src/overview/market';
import {demoSeries} from '../src/quant/demo-data';
import {marketLiquidity} from '../src/overview/impact';

test('overview only renders current T+ actions, labels watch candidates, and suppresses unfinished reports',()=>{
  const now=Date.parse('2026-12-11T16:30:00+07:00'),sessionDate='2026-12-11';
  const scope=['AAA','BBB','CCC','DDD'];
  const feeds=Object.fromEntries([...scope,'VNINDEX'].map(symbol=>[symbol,{
    candles:demoSeries(symbol,400,now),fetchedAt:now,sessionDate,source:'DEMO',cached:false,
  }]));
  const market=overviewMarket(feeds,scope,{},true);
  const liquidity=marketLiquidity(market,feeds,true);
  function candidate(symbol:string,category='tplus'){
    return {symbol,category,strategy:'Phương pháp '+symbol,price:10000,targets:[12000],stop:9000,buyZone:[9900,10100]} as Pick;
  }
  const report={summary:{strongBear:false},provisional:false,asOf:sessionDate,
    tplus:scope.map(s=>candidate(s)),hold:[{...candidate('DDD','hold'),incomePlan:{eligible:true,detail:'5% tiền mặt'}}],
    watch:[candidate('CCC')],technicalHold:[],
    tplusExecution:new Map([['AAA',{status:'BLOCKED'}],['BBB',{status:'PROBE'}],['CCC',{status:'WAIT',reason:'Chờ đóng trên cản'}]]),
  } as unknown as RecommendReport;
  const render=()=>renderToStaticMarkup(<Ideas {...{market,liquidity,report}} ready={new Set(scope)} working={false} demo onOpen={()=>{}}/>);
  const html=render();
  assert.match(html,/Thăm dò/);
  assert.match(html,/Phương pháp BBB/);
  assert.match(html,/5% tiền mặt/);
  assert.doesNotMatch(html,/Phương pháp AAA|Phương pháp CCC/);
  report.tplus=[];
  assert.match(render(),/Chờ đóng trên cản/);
  report.provisional=true;
  assert.doesNotMatch(render(),/Phương pháp/);
  report.provisional=false;
  report.asOf='2026-12-10';
  assert.doesNotMatch(render(),/Phương pháp/);
});
