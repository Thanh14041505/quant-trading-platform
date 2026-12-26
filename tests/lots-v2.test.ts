import test from 'node:test';
import assert from 'node:assert/strict';
import {lotPreview,legacyPreview,type LotEvent} from '../src/portfolio/lot-ledger';
const buy:LotEvent={id:'a',day:'2026-12-21',symbol:'FPT',kind:'MUA',qty:100,price:10000,fee:5,goal:'TPLUS'};
const second:LotEvent={...buy,id:'b',goal:'HOLD'};
const sale:LotEvent={...buy,kind:'BAN',id:'s',qty:90,parts:[{id:'a',qty:50},{id:'b',qty:40}]};
test('Mỗi lần mua có ID riêng, bán chia lô và không tự FIFO',()=>{
 const {lots,cash}=lotPreview([buy,buy,second,sale],'live');
 assert.deepEqual(lots.map(l=>l.remaining),[50,60]);
 assert.equal(cash,-1100015);
 assert.throws(()=>lotPreview([buy,{...buy,qty:200}],'live'));
 assert.throws(()=>lotPreview([buy,sale],'live'));
 assert.throws(()=>lotPreview([buy,{...sale,qty:101,parts:[{id:'a',qty:101}]}],'live'));
 const preview=legacyPreview('2026-12-21,FPT,MUA,100,10000,5\n2026-12-22,FPT,BAN,40,11000,6','demo','2026-12-22');
 assert.equal(preview.pending.length,1);
 assert.equal(preview.cash,-560011);
 assert.equal(preview.balance.get('FPT'),60);
});

import {reviewLot} from '../src/portfolio/lot-review';
test('Chạm SL không mở quyền bán trước T+3, thiếu lịch không công bố số lượng',()=>{
 const lot={mark:9000,stop:9500,shares:300,sellable:200,earliestSellOn:'2026-12-24'};
 assert.deepEqual(reviewLot(lot,'2026-12-21'),{intent:'STOP',qty:0});
 assert.deepEqual(reviewLot(lot,'2026-12-24'),{intent:'STOP',qty:200});
 assert.equal(reviewLot({...lot,earliestSellOn:null},'2026-12-24').qty,null);
 assert.equal(reviewLot(lot,'2026-12-24',true).qty,null);
});

import {confirmedSizing} from '../src/portfolio/sizing-confirmation';
test('Có số mặc định chưa có nghĩa người dùng đã xác nhận',()=>{
 const s={capital:1e8,risk:1};
 assert.equal(confirmedSizing(s,null),false);
 assert.equal(confirmedSizing(s,JSON.stringify(s)),true);
 assert.equal(confirmedSizing({...s,risk:2},JSON.stringify(s)),false);
 assert.equal(confirmedSizing(s,'{'),false);
});

import {auditSlots} from '../src/portfolio/slot-audit';
test('Hạn mức gộp các lô và giữ chỗ, không đếm lại cùng mã',()=>{
 const rows=Array.from({length:7},(_,i)=>({symbol:'A'+i,sector:'S'+Math.floor(i/3),risk:10}));
 const a=auditSlots([...rows,rows[0]],[rows[0],{symbol:'Y',sector:'S0',risk:10},{symbol:'Z',sector:'S3',risk:10},{symbol:'X',sector:'S4',risk:10}],50);
 assert.equal(a.count,8);
 assert.equal(a.risk.get('A0'),30);
 assert.deepEqual(a.decisions.map(r=>r.issue),[null,'Ngành đủ 3 mã',null,'Đủ 8 mã']);
 assert.equal(auditSlots(rows,[rows[0]],15).decisions[0].issue,'Vượt rủi ro mã');
 assert.ok(auditSlots(rows,[rows[0]],null).decisions[0].issue);
});
