import assert from 'node:assert/strict';
import test from 'node:test';
import {pack,parseBackup,restoreLedger} from '../src/decision/backup';
import {fingerprint} from '../src/decision/snapshot';
const day='2026-12-23',text='2026-12-21,FPT,MUA,100,20000,1250\n2026-12-23,FPT,BAN,20,21000,250';
const b=pack(day,text,[],[]);
test('Tiền, số dư, phí và giao dịch chưa rõ lô được bảo toàn',()=>{
 assert.deepEqual(parseBackup(JSON.stringify(b),day),b);
 assert.equal(b.totals.cash,-1581500);assert.equal(b.totals.balances[0][1],80);
 assert.equal(b.totals.pending.length,1);
});
test('Từ chối sai tổng, sai schema, sai chế độ, trùng ID và JSON hỏng',()=>{
 const {check,...body}=b;
 for(const bad of [{schema:3},{mode:'demo'},{text:''},{revisions:Array(2).fill({id:'a',session:day,observedAt:123,scope:['AAA']})}]){
  const data={...body,...bad};assert.throws(()=>parseBackup(JSON.stringify({...data,check:fingerprint(data)}),day));
 }
 assert.throws(()=>parseBackup('{',day));
});
test('Không ghi đè khi mở lại, khi có giao dịch khác hoặc khi đầy kho',()=>{
 let value='',writes=0;
 const s={getItem:()=>value,setItem:(_:string,x:string)=>{writes++;value=x;}} as unknown as Storage;
 restoreLedger(s,b);restoreLedger(s,b);assert.equal(writes,1);
 value='mới';assert.throws(()=>restoreLedger(s,b));assert.equal(value,'mới');
 value='';s.setItem=()=>{throw Error('quota');};assert.throws(()=>restoreLedger(s,b));assert.equal(value,'');
});
