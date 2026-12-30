import test from 'node:test';import assert from 'node:assert/strict';import {valuationTiming,HOLD_STATUS_STYLE} from '../src/hold/opportunities.mjs';import {defaults} from '../src/model';
const asOf='2026-10-25';function row(){const candles=Array.from({length:100},(_,i)=>({time:1792713600-(99-i)*86400,open:10000+i*3-10,close:10000+i*3,high:10000+i*3+20,low:10000+i*3-60,volume:1e6}));candles[99]={...candles[99],open:10280,close:10310,high:10330,low:10270};return {symbol:'TEST',form:'NON_FINANCE',feed:{candles},bundle:{quote:{date:'2026-10-23'}},tech:{asOf:'2026-10-23'},fund:{roe:.2,roa:.07,coverage:100},val:{price:10310,eps:1200,bvps:15000,pe:8,pb:.8,peerPE:10,peerPB:1,peerN:{pe:3,pb:3},peCheck:{ready:true},pbCheck:{ready:true},stats:{}}};}
test('valuation + independent short-term recovery yields candidate, not execution BUY code',()=>{const r=valuationTiming(row(),defaults,asOf);assert.equal(r.stage,'ALIGNED');assert.ok(r.signals.length>0);assert.equal(r.ratios.pe,.8);assert.ok(r.reason.includes('Chưa cấp quyền mua'));});
test('low multiple alone never qualifies when EPS/quality or price basis fails',()=>{for(const mutate of [(r:any)=>{r.val.eps=-100;},(r:any)=>{r.fund.roe=.05;},(r:any)=>{r.val.peCheck.ready=false;}]){const a=row();mutate(a);assert.equal(valuationTiming(a,defaults,asOf).stage,'VALUATION');}const a=row();a.val.price=20000;assert.equal(valuationTiming(a,defaults,asOf).stage,'DATA');});
test('missing references and stale/missing prices remain explicit; history overrides peers only when ready',()=>{const a=row();a.val.peerPE=null as any;assert.equal(valuationTiming(a,defaults,asOf).valuationOk,false);const b=row();b.tech.asOf='2026-09-01';assert.equal(valuationTiming(b,defaults,asOf).stage,'DATA');const d:any=row();d.val.stats.pe={5:{ready:true,median:12,years:5,n:1000}};assert.equal((valuationTiming(d,defaults,asOf).refs as any).pe.value,12);d.val.stats.pe[5].ready=false;assert.equal((valuationTiming(d,defaults,asOf).refs as any).pe.value,10);});
test('financial forms prioritize PB; nonfinancial requires PE and PB; weak technical blocks aligned label',()=>{const a=row();a.form='BANK';a.val.peCheck.ready=false;a.val.peerPE=1;assert.equal(valuationTiming(a,defaults,asOf).valuationOk,true);const b=row();const last=b.feed.candles.at(-1)!;Object.assign(last,{open:10000,high:10010,low:9900,close:9910});b.val.price=9910;assert.equal(valuationTiming(b,defaults,asOf).stage,'WEAK');});
test('status colors distinguish favorable, uncertain, risky and unavailable without losing text',()=>{assert.equal(HOLD_STATUS_STYLE['Undervalued & Accumulating'][0],'green');assert.equal(HOLD_STATUS_STYLE['Valuation Unconfirmed'][0],'amber');assert.equal(HOLD_STATUS_STYLE['Overvalued / High Risk'][0],'red');assert.equal(HOLD_STATUS_STYLE['Insufficient Data'][0],'slate');});

test('Định giá P/B trễ một phiên đối chiếu đúng nến, tách trượt chất lượng khỏi thiếu báo cáo',()=>{
 const r:any=row(),asOf='2026-10-26';
 r.form='BANK';r.symbol='VCB';r.feed.sessionDate=asOf;
 r.tech.asOf=asOf;
 const date='2026-10-23';
 r.feed.candles.at(-2).time=Date.parse(date)/1000;
 Object.assign(r.feed.candles.at(-2),{open:9860,high:9940,low:9800,close:9900});
 r.feed.candles.at(-1).time=Date.parse(asOf)/1000;
 r.val.price=9900;r.bundle.quote.price=9900;
 r.bundle.fiscalDate='2026-06-30';
 const values:any={nim:.04,npl:.01,llr:.9,profitGrowth:.10};
 r.bundle.fiscalDetails={date:r.bundle.fiscalDate,values};
 const timing=()=>valuationTiming(r,defaults,asOf,true);
 assert.ok(['WAIT','ALIGNED','WEAK','EXTENDED'].includes(timing().stage));assert.equal(timing().valuationOk,true);
 values.npl=.05;
 assert.equal(timing().stage,'VALUATION');
 delete values.npl;
 assert.equal(timing().stage,'DATA');
 values.npl=.01;
 r.val.price=10310;
 assert.equal(timing().stage,'DATA');
});
