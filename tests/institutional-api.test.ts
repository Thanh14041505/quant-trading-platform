import test from 'node:test';
import assert from 'node:assert/strict';
import {readRows} from '../server/institutional.mjs';
test('foreign and proprietary rows use their own date and value fields; zero is distinct from missing',()=>{
 const rows=[
   {Symbol:'VCB',Ngay:'02/12/2026',GtMua:15,GtBan:30},
   {Symbol:'VCB',Ngay:'01/12/2026',GtMua:0,GtBan:0},
   {Symbol:'VCB',Ngay:'30/11/2026',GtMua:null,GtBan:0},
   {Symbol:'AAA',Ngay:'27/11/2026',GtMua:10,GtBan:4},
 ];
 assert.deepEqual([...readRows({Success:true,Data:{Data:rows}},'VCB','f')],[['2026-12-02',-15],['2026-12-01',0]]);
 const prop={Success:true,Data:{Data:{ListDataTudoanh:[{Symbol:'VCB',Date:'02/12/2026',GtMua:25,GtBan:22}]}}};
 assert.equal(readRows(prop,'VCB','p').get('2026-12-02'),3);
 assert.throws(()=>readRows(prop,'VCB','f'));
});
