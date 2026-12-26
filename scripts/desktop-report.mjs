// Chỉ tổng hợp tín hiệu. Dữ liệu chưa xác minh sàn hay đơn vị phải giữ kết quả kinh tế trống.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const [a,b]=process.argv.slice(2);
const replay=JSON.parse(readFileSync(a)),intent=JSON.parse(readFileSync(b));
assert.equal(replay.kind,'RECONSTRUCTED_POLICY_PORTFOLIO');
assert.deepEqual(replay.manifest.calendar,intent.dates);
assert.ok(intent.trace?.length);
const rows=replay.sessions.flatMap(s=>s.variants.find(x=>x.name==='CURRENT')?.rows.map(r=>({...r,date:s.date}))??[]);
const key=r=>r.date+'/'+r.symbol;
assert.equal(new Set(rows.map(key)).size,rows.length);
const byDay=new Map(rows.map(x=>[key(x),x]));
const probes=intent.summaries.map(v=>{
 const trace=intent.trace.filter(x=>x.variant===v.variant);
 assert.equal(new Set(trace.map(x=>x.day+'/'+x.symbol)).size,trace.length);
 assert.ok(trace.every(x=>byDay.has(x.day+'/'+x.symbol)));
 return {...v,sellOnly:trace.filter(x=>x.sell&&!x.ticket).length};
});
console.log(JSON.stringify({
 id:replay.id,days:intent.dates.length,scope:replay.manifest.scope,range:replay.manifest.range,rows:rows.length,
 source:replay.manifest.input,code:replay.manifest.codeSha,cutoff:replay.manifest.signalCutoffICT,
 execution:replay.blockedEconomics,exclusions:replay.executionExclusions,variants:replay.variants.map(({name,ready,probe,zeroTicketDays})=>({name,ready,probe,zeroTicketDays})),
 issued:rows.filter(r=>r.issued).map(({date,symbol,setup,status})=>({date,symbol,setup,status})),intent:probes,matrix:intent.matrix,
},null,2));
