import test from 'node:test';
import assert from 'node:assert/strict';
import {readRows} from '../server/institutional.mjs';
test('foreign and proprietary rows use their own date and value fields; zero is distinct from missing',()=>{
 const rows=[
   {code:'VCB',tradingDate:'2026-12-02',buyVal:15,sellVal:30,netVal:-15},
   {code:'VCB',tradingDate:'2026-12-01',buyVal:20,sellVal:20,netVal:0},
   {code:'VCB',tradingDate:'2026-11-30',buyVal:null,sellVal:0,netVal:0},
   {code:'AAA',tradingDate:'2026-11-27',buyVal:10,sellVal:4,netVal:6},
 ];
 assert.deepEqual([...readRows({data:rows},'VCB','f')],[['2026-12-02',-15],['2026-12-01',0]]);
 const prop={Success:true,Data:{Data:{ListDataTudoanh:[{Symbol:'VCB',Date:'02/12/2026',GtMua:25,GtBan:22}]}}};
 assert.equal(readRows(prop,'VCB','p').get('2026-12-02'),3);
 assert.throws(()=>readRows(prop,'VCB','f'));
});
