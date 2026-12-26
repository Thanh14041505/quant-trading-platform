import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const load=file=>JSON.parse(readFileSync(file,'utf8'));
const key=r=>r.date+'/'+r.symbol;
const index=rows=>{
 assert.equal(rows.length,240);
 const map=new Map(rows.map(r=>[key(r),r]));
 assert.equal(map.size,240);
 return map;
};
const [old,current]=process.argv.slice(2).map(file=>index(load(file)));
const counts=[0,0,0,0];
for(const [id,a] of old){
 const b=current.get(id);
 assert.ok(a.valid&&b?.valid,id);
 assert.equal(typeof a.sell,'boolean');
 assert.equal(typeof b.sell,'boolean');
 counts[Number(a.sell)*2+Number(b.sell)]++;
}
assert.deepEqual(counts,[71,67,39,63]);
console.table([counts.slice(0,2),counts.slice(2)]);
