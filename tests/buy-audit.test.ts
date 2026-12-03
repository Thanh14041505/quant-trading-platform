import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze, defaults, demoFeeds} from '../src/model';
import {decide, fullBuyGates, makeLongTicket} from '../src/execution';
import type {Playbook} from '../src/execution';
import {buildBuyAudit} from '../src/recommend/buy-audit';

const scope = ['FPT','ACB','HPG'];
const feeds = demoFeeds(scope,400);
const base = analyze('FPT',feeds.FPT,feeds.VNINDEX,defaults,true);
const input = {scope,feeds,settings:defaults,quoteErrors:{},analysisErrors:{}};

function breakout(price: number, volume: boolean): Playbook {
  const ticket = makeLongTicket({low:10000,high:10500,sl:9500,targets:[13500],entrySource:'Đỉnh nền',targetSource:'Swing high'},price,defaults);
  const plan: Playbook = {
    id:'BREAKOUT', name:'Breakout', setup:'UPTREND_BREAKOUT_CONTINUATION', candidate:true,
    triggerOk:volume, countertrend:false, score:90, blockers:[], ticket, decision:'WAIT_SETUP',
    trigger:'Đóng vượt đỉnh và RVOL ≥ 1,3x', thesis:'', reason:'', sources:[],
    evidence:[{label:'Xác nhận RVOL',ok:volume,role:'confirm',source:'test',weight:1}],
    triggerChecks:[{id:'volume',ok:volume,detail:'RVOL < 1,3x'}],
  };
  return {...plan,...decide(plan,price,defaults)};
}

test('the execution decision stops at confirmation while the audit still sees price and volume separately', () => {
  const plan = breakout(10800,false);
  assert.equal(plan.decision,'WAIT_CONFIRMATION');
  assert.deepEqual(fullBuyGates(plan,10800,defaults).gates.map(gate => gate.id),['price','volume']);
  const atEntry = breakout(10200,false);
  assert.deepEqual(fullBuyGates(atEntry,10200,defaults).gates.map(gate => gate.id),['volume']);
  const confirmed = breakout(10200,true);
  assert.equal(confirmed.decision,'BUY_NOW');
  assert.deepEqual(fullBuyGates(confirmed,10200,defaults).gates,[]);
});

test('audit keeps missing data, no setup, and overlapping execution blockers distinct', () => {
  const plan = breakout(10800,false);
  const waiting = {...base,row:{...base.row,price:10800},scanGates:[],decision:plan.decision,ticket:plan.ticket,playbooks:[plan],primaryId:plan.id};
  const noSetup = {...base,row:{...base.row,symbol:'ACB'},scanGates:[],decision:'WAIT_SETUP' as const,playbooks:[],primaryId:null};
  const audit = buildBuyAudit({...input,feeds:{FPT:feeds.FPT,ACB:feeds.ACB,VNINDEX:feeds.VNINDEX},analyses:[waiting,noSetup],quoteErrors:{HPG:'Provider timeout'}});
  assert.equal(audit.rows.length,3);
  assert.equal(audit.analyzed,2);
  assert.equal(audit.screened,2);
  assert.equal(audit.setup,1);
  assert.equal(audit.ready,0);
  assert.deepEqual(audit.blockers.find(gate => gate.id==='volume'),{id:'volume',count:1,only:0});
  assert.deepEqual(audit.rows[1].gates.map(gate => gate.id),['setup']);
  assert.match(audit.rows[2].gates[0].detail,/Provider timeout/);
});

test('recommendation acts on the actual Focus result and keeps probes outside the buy count', () => {
  const plan = breakout(10200,true);
  const row = {...base,row:{...base.row,price:10200},scanGates:[],decision:plan.decision,ticket:plan.ticket,playbooks:[plan],primaryId:plan.id};
  const focus = {status:'WAIT' as const,gates:[{id:'focus' as const,detail:'Điểm Focus chưa đạt.'}]};
  assert.equal(buildBuyAudit({...input,analyses:[row]}).ready,1);
  const audit = buildBuyAudit({...input,analyses:[row],recommendation:new Map([['FPT',focus]])});
  assert.equal(audit.ready,0);
  assert.deepEqual(audit.blockers.find(gate => gate.id==='focus'),{id:'focus',count:1,only:1});
  const probe = buildBuyAudit({...input,analyses:[{...row,decision:'PROBE'}]});
  assert.equal(probe.ready,0);
  assert.equal(probe.probe,1);
});

test('a low-price and thin-volume feed reports both filters before assessing setup', () => {
  const a = analyze('FPT',feeds.FPT,feeds.VNINDEX,{...defaults,minPrice:10e6,minValue:1e6,minVol:1e12},true);
  assert.equal(a.decision,'BLOCKED');
  assert.ok(a.scanGates?.some(gate => gate.id==='priceFloor'));
  assert.ok(a.scanGates?.some(gate => gate.id==='liquidity'));
  const row = buildBuyAudit({...input,analyses:[a]}).rows[0];
  assert.equal(row.screened,false);
  assert.equal(row.complete,false);
  assert.ok(row.gates.some(gate => gate.id==='priceFloor'));
});
