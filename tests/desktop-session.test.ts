import {test} from 'node:test';
import assert from 'node:assert/strict';
import {closeScope} from '../src/overview/close-job';
import {previousSession,goalRows} from '../src/decision/goals';
import {scanSnapshot} from '../src/decision/snapshot';
import {buildDecisionRun} from '../src/decision/record';
import {defaults} from '../src/model';
const dates=['2026-10-01','2026-10-02'];
function sample(day:string,scope=['AAA']){
 const s=scanSnapshot({VNINDEX:{sessionDate:day} as any},scope,defaults,'live',Date.parse(day+'T10:00Z'));
 return buildDecisionRun(s,[],new Map(),defaults,new Map());
}
test('So đúng phiên liền trước, giữ mã thiếu, không nối hồ sơ sai cha',()=>{
 const a=sample(dates[0]),b=sample(dates[1]);
 assert.equal(previousSession(b,[a],dates),a);
 assert.equal(previousSession(b,[sample(dates[0],['BBB'])],dates),undefined);
 assert.equal(goalRows(b,undefined,'T+')[0].status,'UNKNOWN');
 assert.equal(goalRows(b,{parentRevision:a.id,records:[]} as any,'Hold')[0].picks.length,0);
});
test('Rổ cuối ngày gồm mã còn dư, không tự bỏ qua lỗi sổ',()=>{
 assert.deepEqual(closeScope(['AAA'],'2026-10-01,BBB,MUA,100,20000',dates[1]).scope,['AAA','BBB']);
 assert.throws(()=>closeScope(['AAA'],'2026-10-01,BBB,BAN,100,20000',dates[1]));
});
