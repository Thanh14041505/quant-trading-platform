import test from 'node:test';
import assert from 'node:assert/strict';
import {evidence,longPlans,tplusPlans} from '../src/decision/action-plan';

const ticket={low:100,high:105,maxBuyPrice:105,sl:95,tp1:120,tp2:null,netRR:2,state:'WAIT_RETEST'};
const rec=(symbol:string,group:string,price:number)=>({symbol,group,price,finalTicket:null,rawTicket:ticket,nextCondition:'chờ',reason:''}) as any;

test('T+: nhóm mua đứng trước, rồi mã gần vùng mua hơn; mã thiếu dữ liệu bị loại',()=>{
  const plans=tplusPlans([rec('XA','PRICE',126),rec('GAN','PRICE',110.25),rec('MUA','READY',102),rec('LOI','DATA',102)]);
  assert.deepEqual(plans.map(p=>p.symbol),['MUA','GAN','XA']);
  assert.ok(Math.abs(plans[1].gap-5)<1e-9);
  assert.equal(plans[0].gap,0);
});

test('dài hạn: loại mã không đạt chất lượng; dưới MA20 tuần chỉ theo dõi',()=>{
  const row=(symbol:string,quality:boolean)=>({symbol,horizon:'INCOME',zone:[90,110],evidence:{session:'2026-12-29',price:100,quality,
    incomeRegular:true,yieldPct:6,valuationRatio:.8}}) as any;
  const stock=(ma20:number)=>({feed:{sessionDate:'2026-12-29'},technical:{bands:{W:{ma20}},nearestSupport:null}}) as any;
  const plans=longPlans([row('TOT',true),row('YEU',true),row('KEM',false)],new Map([['TOT',stock(95)],['YEU',stock(120)]]),'2026-12-29');
  assert.deepEqual(plans.map(p=>[p.symbol,p.tier]),[['TOT','GOM'],['YEU','YEU']]);
});

test('khối ngoại thiếu phiên thì ghi thiếu, không coi là 0',()=>{
  assert.equal(evidence(undefined,[{symbol:'FPT',date:'2026-12-29',f:5,p:5} as any],'FPT','2026-12-29')[2].text,'thiếu');
});
