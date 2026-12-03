// Benchmark the same profile worker protocol used by Strategy Lab. Node stores
// checkpoints in memory here so database and browser timings stay separate.
import assert from 'node:assert/strict';
import {Worker,isMainThread,parentPort} from 'node:worker_threads';
import {demoSeries} from '../src/quant/demo-data.ts';
import {defaults} from '../src/model.ts';
import {studyCutoff,profileTrials} from '../src/strategy-lab/profiles.ts';

if(!isMainThread){
  globalThis.self={postMessage:message=>parentPort.postMessage(message)};
  await import('../src/strategy-lab/profile.worker.ts');
  parentPort.on('message',data=>self.onmessage({data}));
}else{
  const count=Number(process.argv[2]??300),bars=Number(process.argv[3]??400);
  assert.ok(Number.isInteger(count)&&count>=2&&Number.isInteger(bars)&&bars>=251);
  const clock=Date.parse('2026-10-23T16:15:00+07:00');
  const feed=symbol=>({candles:demoSeries(symbol,bars,clock),source:'DEMO stress',fetchedAt:clock,
    cached:false,sessionDate:'2026-10-23'});
  const benchmark=feed('VNINDEX'),symbols=Array.from({length:count},(_,i)=>'SIM'+String(i+1).padStart(3,'0'));
  const cache=new Map();
  async function batch(list){
    const started=performance.now();
    const worker=new Worker(new URL(import.meta.url));
    let reused=0,computed=0;
    try{
      worker.postMessage({type:'configure',benchmark,settings:defaults,mode:'demo',cut:studyCutoff(benchmark)});
      for(const symbol of list){
        const data=feed(symbol);
        const reply=new Promise((resolve,reject)=>{
          const cleanup=()=>{worker.off('message',receive);worker.off('error',fail);worker.off('exit',ended);};
          const fail=e=>{cleanup();reject(e);};
          const ended=code=>fail(Error('Worker exit '+code));
          const receive=m=>{
            if(m.type==='progress')return;
            cleanup();
            if(m.type==='error')reject(Error(symbol+' '+m.message));else resolve(m);
          };
          worker.on('error',fail);worker.on('exit',ended);worker.on('message',receive);
        });
        worker.postMessage({symbol,feed:data,old:cache.get(symbol)});
        const r=await reply;
        if(r.cached){assert.ok(cache.has(symbol));reused++;}
        else{assert.equal(r.result.symbol,symbol);assert.equal(r.result.rows.length,profileTrials);cache.set(symbol,r.result);computed++;}
      }
    }finally{await worker.terminate();}
    return {computed,reused,seconds:Number(((performance.now()-started)/1000).toFixed(2))};
  }
  const stopAfter=Math.floor(count/3);
  const first=await batch(symbols.slice(0,stopAfter)),resume=await batch(symbols),warm=await batch(symbols);
  assert.equal(first.computed,stopAfter);assert.equal(resume.reused,stopAfter);
  assert.equal(resume.computed,count-stopAfter);assert.equal(warm.reused,count);assert.equal(warm.computed,0);
  console.log(JSON.stringify({count,bars,trials:count*profileTrials,first,resume,warm},null,2));
}
