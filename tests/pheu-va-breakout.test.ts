import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze,demoFeeds,defaults} from '../src/model';
import {buildFunnel} from '../src/decision/funnel';

const now=Date.parse('2026-12-23T17:00:00+07:00');
const base=demoFeeds(['FPT'],600,now);
// Chuỗi tăng, nền 25 phiên, phiên cuối vượt đỉnh lịch sử kèm khối lượng gấp 3.
const make=(from:typeof base.FPT,p0:number,drift:number,vol:number)=>({...from,candles:from.candles.map((b,i,all)=>{
 const n=all.length,flat=p0*(1+drift)**(n-26),last=i===n-1;
 const px=last?flat*1.035:i>=n-26?flat*(1+.012*Math.sin(i/2)):p0*(1+drift)**i*(1+.008*Math.sin(i/3));
 const close=Math.round(px/100)*100;
 return {time:b.time,open:last?Math.round(close*.975/100)*100:close,high:close*1.004,low:close*(last?.972:.992),close,volume:(last?3:1)*vol+(i%5)*vol/50};
})});
const stock=make(base.FPT,20000,.0025,1e6),index=make(base.VNINDEX,900,.001,5e8);
const run=(alphaBlueSky:boolean)=>analyze('FPT',stock,index,{...defaults,alphaBlueSky},false,false,now);
const breakout=(a:ReturnType<typeof run>)=>a.playbooks.find(p=>p.id==='BREAKOUT')!;

test('cờ tắt: breakout đỉnh mới vẫn không có vùng mua như cũ',()=>{
 assert.equal(breakout(run(false)).ticket?.pricing?.zone,null);
});
test('cờ bật: breakout đỉnh mới có vùng mua, định giá theo rủi ro tới SL',()=>{
 const p=breakout(run(true));
 assert.equal(p.ticket?.blueSky,true);
 assert.ok(p.ticket?.pricing?.zone);
});
test('phễu đếm đủ mọi mã',()=>{
 assert.equal(buildFunnel([run(false)]).bySymbol.reduce((n,r)=>n+r.count,0),1);
});
test('lý do chính không bị "không mua đuổi" của setup phụ che mất',()=>{
 assert.equal(run(false).decision,'NO_PLAN');
});

import {limitsFor,priceTicket} from '../src/entry-pricing';
test('Blue Sky giữ TP cơ học nhưng mất vùng sau khi tăng trượt giá',()=>{
 const seed=breakout(run(true)).ticket!;
 const quote=(slippage:number)=>priceTicket({...seed,low:20000,high:20000,sl:19300,minMove:500,
  pricing:undefined,managed:undefined,blueSky:true},20000,{...defaults,slippage},limitsFor('BREAKOUT',defaults,'HOSE'));
 const a=quote(.1),b=quote(.5);
 assert.equal(a.tp1,21850);
 assert.equal(b.tp1,21850);
 assert.ok(a.pricing?.zone);
 assert.equal(b.pricing?.zone,null);
 assert.ok(a.netRRNow!>b.netRRNow!);
});
