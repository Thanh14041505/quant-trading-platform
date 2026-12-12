import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {defaults,analyze,demoFeeds} from '../src/model';
import {makeLongTicket,maxEntryAtNetRR,netRewardRisk,ticketEntry} from '../src/execution';
import {costs} from '../src/recommend/session';
import {DecisionTrace} from '../src/recommend/DecisionTrace';
import {portfolioRisk} from '../src/desk/engine';
import {tradingCosts} from '../src/trading-costs';

const s={...defaults,buyFee:1,sellFee:2,sellTax:.2,slippage:.5};
const t=makeLongTicket({low:9900,high:10200,sl:9500,targets:[13000],entrySource:'support',targetSource:'resistance'},10000,s)!;
test('fees on fills agree across ticket, risk budget and frozen session',()=>{
 const {buyFactor,sellFactor}=tradingCosts(s);
 const [buy,sell]=costs(s);
 assert.equal(buyFactor,1.005*1.01);
 assert.equal(sellFactor,.995*.978);
 assert.equal(1+buy,buyFactor);
 assert.equal(1-sell,sellFactor);
 const plan=portfolioRisk([{symbol:'AAA',entry:t.high,shares:t.shares,sector:'X',stop:t.sl}],s.capital,s);
 assert.ok(Math.abs(plan.risk-t.loss)<1e-7);
 const cap=maxEntryAtNetRR(t.sl,t.tp1,s.minRR,s);
 assert.ok(Math.abs(netRewardRisk(cap,t.sl,t.tp1,s)-s.minRR)<1e-9);
 assert.equal(ticketEntry({...t,state:'TARGET_PASSED'}),null);
 assert.equal(ticketEntry({...t,maxBuyPrice:t.low-1}),null);
});
test('decision detail explains a Focus veto without changing the original ticket',()=>{
 const f=demoFeeds(['AAA'],400);
 const a={...analyze('AAA',f.AAA,f.VNINDEX,s,true),ticket:t,action:'Mua theo Scanner'};
 const html=renderToStaticMarkup(<DecisionTrace a={a} settings={s} mode="demo"
  execution={{source:'SCANNER',status:'WAIT',scannerStatus:'READY',gates:[{id:'focus',detail:'Thiếu xác nhận nền'}]}}/>);
 assert.match(html,/Thiếu xác nhận nền/);
 assert.match(html,/R:R ròng/);
 assert.match(html,/T\+ Chờ/);
 assert.equal(a.ticket,t);
});
