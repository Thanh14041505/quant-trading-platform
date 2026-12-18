import test from 'node:test';
import assert from 'node:assert/strict';
import {makeLongTicket} from '../src/execution';
import {defaults} from '../src/model';
import type {Ticket} from '../src/model';
import {limitsFor,priceTicket} from '../src/entry-pricing';

// Hồ sơ BREAKOUT có đệm 1 ATR: nếu đệm bị áp hai lần thì SL sẽ thấp hơn đường chuẩn.
const quote=10000;
const profile={...defaults,pricingProfiles:{BREAKOUT:{padAtr:1}}};
const seed=(s:typeof profile)=>makeLongTicket({low:9991,high:10400,sl:9700,entrySource:'test',targets:[],
 targetSource:'test',structure:{atr:240,minProfitPct:3,stopSource:'test',
  levels:[{value:11800,label:'swing',kind:'SWING',major:true,frame:'D'}]},projectedTarget:14000},quote,s)! as Ticket;
// R:R hỗn hợp nới được vì runnerR 3 > rr của preset.
const managed=Object.freeze({version:'MANAGE-1',partialPct:40,runnerR:3,runnerRSource:'test',
 trail:{mode:'CHANDELIER',atrPeriod:22,atrMultiple:3,frame:'D'},breakEvenAfterR:1}) as unknown as NonNullable<Ticket['managed']>;

test('PRICE-2 · nhánh dự phòng của kế hoạch managed không áp đệm SL hai lần',()=>{
 // Vốn nhỏ làm số cổ phiếu dưới 2 lô, ép priceTicket quay về luật gốc.
 const small={...profile,capital:12_000_000},rules=limitsFor('BREAKOUT',small);
 const standard=priceTicket(seed(small),quote,small,rules);
 const fallback=priceTicket({...seed(small),managed},quote,small,rules);
 assert.ok(standard.shares<200,'điều kiện dựng thử phải kích hoạt nhánh dự phòng');
 assert.equal(fallback.sl,standard.sl);
 assert.equal(fallback.shares,standard.shares);
 assert.equal(fallback.managed,undefined);
 assert.equal(fallback.pricing?.structuralStop,standard.pricing?.structuralStop);
});

test('PRICE-2 · đệm SL chỉ áp một lần từ SL cấu trúc, kể cả khi tính lại nhiều lần',()=>{
 const rules=limitsFor('BREAKOUT',profile);
 const once=priceTicket(seed(profile),quote,profile,rules);
 const twice=priceTicket(once,quote,profile,rules);
 assert.ok(once.sl<9700,'hồ sơ có đệm phải hạ SL dưới SL cấu trúc');
 assert.equal(twice.sl,once.sl);
 assert.equal(twice.pricing?.structuralStop,9700);
});
