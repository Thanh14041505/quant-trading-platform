import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {phaseHistory,summarizePhases,type PhasePoint} from '../src/validation/phase-history';
import {PhaseResults} from '../src/validation/PhaseResults';

const dates=Array.from({length:100},(_,i)=>new Date(Date.UTC(2025,0,1+i)).toISOString().slice(0,10));
const start:PhasePoint={root:'SC@2025-01-01',phase:'B',fresh:true,bias:'ACCUMULATION',tier:'HIGH',rvol:1.5,
 events:['RANGE'],resolved:[],status:'ACTIVE'};
const next={...start,fresh:false,events:[]};
function history(points:Partial<PhasePoint>[],i=0){
 const byDay=new Map(points.map((p,k)=>[i+k,{...(k?next:start),...p}]));
 return phaseHistory(new Map([['AAA',byDay]]),dates,()=>({state:'COMPLETE',net:1.5,benchmark:1,mfe:4,mae:-1}))
 .filter(r=>r.date===dates[i]&&r.horizon===5);
}
test('B can skip C, while VSA tracks the original reaction independently',()=>{
 const r=history([{reaction:'SUPPORT'},{},{fresh:true,phase:'D',events:['SOS']},
  {resolved:[{origin:dates[0],result:'CONFIRMED'}]}]);
 assert.deepEqual(r.map(x=>[x.kind,x.outcome,x.delay]),[['Pha','D',2],['VSA','CONFIRMED',3]]);
 const html=renderToStaticMarkup(<PhaseResults data={r} horizon={5} segment="development"/>);
 assert.match(html,/Xác nhận ×1/);assert.match(html,/D ×1/);
});
test('new roots, missing evidence and censored intervals never improve transition rates',()=>{
 const results=[...history([{}, {root:'different',phase:'D',fresh:true}]),...history([{}]),
  ...history([{}, {status:'INVALIDATED'}]),...history([{}, {}, {}, {}, {}, {}]),
  ...history([{}],55),...history([{}],95)];
 const [x]=summarizePhases(results);
 assert.deepEqual([x.total,x.n,x.missing,x.failed,x.same,x.pending,x.boundary,x.rate],[6,2,2,1,1,1,1,0]);
});
test('Spring confirmation time and phase destination have separate clocks',()=>{
 const r=history([{phase:'C',events:['SPRING']},{phase:'C'},{phase:'C',events:['TEST']},
  {phase:'D',fresh:true,events:['SOS']}]);
 assert.deepEqual(r.map(x=>[x.outcome,x.delay]),[['D',3],['TEST',2]]);
 assert.equal(r[0].excess,.5);
});
