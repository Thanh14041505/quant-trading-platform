import test from 'node:test';
import assert from 'node:assert/strict';
import {asKnown,backtest} from '../src/capital/dca.mjs';
import {dividendSafety,periods,valuation,tranches,structure} from '../src/capital/thesis.mjs';
import {demoSeries} from '../src/quant/demo-data';
import {defaults} from '../src/model';
import {buildFinfoQuery} from '../server/finfo.mjs';
import {today} from '../src/hold/catalog.mjs';

test('lịch sử sâu chỉ áp dụng cho một mã, loại quý xung đột và chưa được công bố',()=>{
 const req={action:'fundamentals',group:'longquarter',symbols:'FPT',asOf:today()};
 assert.doesNotThrow(()=>buildFinfoQuery(req));
 assert.throws(()=>buildFinfoQuery({...req,symbols:'FPT,ACB'}));
 const out=periods([{date:'2026-12-01',values:{eps:99}},{date:'2026-06-30',values:{eps:18,roe4:.1},conflicts:['eps']}],'2026-12-28');
 assert.equal(out.length,1);assert.equal(out[0].roe,.1);assert.equal(out[0].eps,undefined);
});

test('kịch bản chuẩn hóa EPS, giữ biên và loại giá gốc sai ngày',()=>{
 const date='2026-12-29',quote={basis:'UNADJUSTED_CLOSE',price:12000,date,unit:'VND'};
 const b={ratios:{pe:{value:8,date}},quote,referenceStats:{pe:{ready:true,asOf:date,current:8,p25:8,median:10,p75:12}}};
 const f={sessionDate:date,candles:[{close:12000}]};
 const series=[3000,1500,1500,1000].map(eps=>({eps}));
 const calc=()=>valuation(b,f,date,{metric:'pe'},series,20);
 assert.deepEqual(calc()?.prices,[12000,15000,18000]);
 assert.equal(calc()?.cap,12000);
 b.quote.date='2026-12-28';assert.equal(calc(),null);
});

test('lọc tiền đặc biệt, phương án cắt 50%, dừng khi mất biên',()=>{
 const s=dividendSafety({cash12:2000,special12:1000,recurring:true,yieldPct:11},{eps:2500,cfoTTM:300,profit:200},false,5);
 assert.equal(s?.caution,true);assert.deepEqual(s?.prices,[20000,15000,10000]);
 assert.ok(tranches({price:20000,quality:true,fair:{cap:18000}},{tier:'GOM',zone:[18000,22000]},100e6).holds.length);
});

test('không nhìn trước báo cáo, kỳ thiếu bị ẩn, so đều tháng và một lần',()=>{
 const day='2026-05-29',next='2026-06-01',observedAt=Date.parse(day+'T16:00:00+07:00');
 const r={observedAt,records:[{symbol:'FPT',horizon:'HOLD_VALUE',study:{momentum:.2},evidence:{session:day,financialObservedAt:observedAt,quality:true,valuationRatio:.8}}]};
 assert.equal(asKnown([r],'FPT',day,next),true);
 assert.equal(asKnown([{...r,observedAt:Date.parse(next+'T09:05:00+07:00')}],'FPT',day,next),null);
 const a=demoSeries('FPT',900,Date.parse('2026-12-11T16:00:00+07:00'));
 assert.equal(structure(a).ranges.length,3);
 const out=backtest({a,index:a,symbol:'FPT',settings:defaults,runs:[],budget:200e6,months:12})!;
 assert.equal(out[0].orders,1);assert.equal(out[1].orders,12);assert.equal(out[3].net,null);
 assert.ok(out.every(x=>x.cash>=0&&Math.abs(x.spent+x.cash-200e6)<.01));
});

test('không ghép hai phần lịch khi thiếu nguyên một tháng',()=>{
 const c=demoSeries('FPT',400,Date.parse('2026-12-11T16:00:00+07:00'));
 const a=c.filter(r=>new Date((r.time+7*3600)*1000).toISOString().slice(0,7)!=='2026-09');
 assert.equal(backtest({a,index:a,symbol:'FPT',settings:defaults,runs:[],budget:1e8,months:6}),null);
});
