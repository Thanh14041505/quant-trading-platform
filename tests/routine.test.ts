import {test} from 'node:test';
import assert from 'node:assert/strict';
import {due} from '../src/routine/schedule.mjs';
import {serialize,decode,restore,alerts,rules} from '../src/routine/transfer.mjs';
import {pack,bookKey} from '../src/decision/backup';
const day='2026-12-30';
test('Lịch nền theo giờ Việt Nam: đúng 15h, không lặp và không chạy cuối tuần',()=>{
 const t=Date.parse(day+'T15:00:00+07:00');
 assert.equal(due(t-1,null),null);assert.equal(due(t,null),day);assert.equal(due(t,day),null);
 assert.equal(due(t+3*86400000,null),null);
});
test('Gói chỉ có dữ liệu cho phép, bảo vệ sổ khác, phát hiện sửa gói',()=>{
 const map=new Map([['apiKey','secret']]);
 const storage={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>map.set(k,v)};
 const raw=serialize(pack(day,'2026-12-29,FPT,MUA,100,15000',[],[]),storage,[]);
 assert.equal(raw.includes('secret'),false);
 const parsed=decode(raw,day);
 assert.throws(()=>decode(raw.replace('15000','12000'),day));
 map.set(bookKey,'đã ghi');assert.throws(()=>restore(storage,parsed));
 assert.equal(map.get(bookKey),'đã ghi');
 map.delete(bookKey);restore(storage,parsed);assert.equal(map.get(bookKey),parsed.backup.text);
});
test('Cảnh báo giá, kỳ và định giá chỉ dùng trường có số liệu, vé đúng lần quét',()=>{
 const now={day,decision:'a',rows:[{symbol:'ACB',price:{close:19000},published:{date:'2026-09-30'},ratios:{pb:{value:1.2}}}]};
 const prior={rows:[{symbol:'ACB',published:{date:'2026-06-30'}}]};
 const list=rules(JSON.stringify(['below','pe','pb','report','setup'].map(kind=>({kind,value:20000,symbol:'ACB'}))));
 assert.equal(alerts(now,prior,list,{id:'b'}).length,3);
 assert.throws(()=>rules('[{"kind":"setup","symbol":"*","value":1}]'));
});
