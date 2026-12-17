import test from 'node:test';
import assert from 'node:assert/strict';
import {adverseExcursion,gapRisk,sizeForGap} from '../src/alpha/gap-risk';
import {defaults,type Ticket} from '../src/model';
import {limitsFor,priceTicket} from '../src/entry-pricing';

test('GAP-1 · T+ có trần sàn, không dời SL, giá hoặc dùng nến tương lai',()=>{
 const bars=Array.from({length:252},(_,i)=>({time:1600000000+86400*i,open:10000,high:10200,low:9400,close:10000,volume:1e6}));
 const clock=bars[250].time*1000+86400000;
 const g=gapRisk(bars.slice(0,-1),'HOSE',clock)!;
 assert.ok(Math.abs(g.p95-.06)<1e-9);
 assert.equal(adverseExcursion(bars.slice(0,3)).length,0);
 assert.equal(gapRisk(bars.slice(0,70),'HNX',clock)?.source,'ATR_ESTIMATE');
 const deep=gapRisk(bars.map(b=>({...b,low:1000})),'HOSE',clock)!;
 assert.ok(Math.abs(deep.p95-(1-.93**3))<1e-12);
 const s={...defaults,capital:1e9,risk:.25,maxPosition:50};
 const t=priceTicket({low:9900,high:10000,sl:9800,tp1:12000,tp1Zone:{low:12000},riskMultiplier:1,minMove:200} as Ticket,10000,s,limitsFor('PULLBACK',s));
 const after=sizeForGap(t,s,g);
 assert.ok(t.shares>after.shares);
 assert.equal(after.sl,t.sl);
 assert.deepEqual(after.pricing,t.pricing);
 assert.equal(sizeForGap(t,s,{...g,p95:0}).shares,t.shares);
 assert.deepEqual(gapRisk([...bars.slice(0,-1),{...bars[251],time:bars[251].time+86400,low:1000}],'HOSE',clock),g);
});
