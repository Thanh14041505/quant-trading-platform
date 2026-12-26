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
