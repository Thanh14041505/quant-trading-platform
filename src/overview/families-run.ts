// Chia mã cho nhiều worker chạy song song. Trả về hàm dừng tất cả.
import type {Candle} from '../quant/types';
import type {Settings} from '../model';
import type {FamilyQuote as Quote} from './family-history';
import {regimeSeries} from './regime-lab';
import type {buildReport,SymbolResult} from './families-core';

// Chừa một nhân cho giao diện; tối đa 6 để không tốn quá nhiều RAM.
export const poolSize=(cores:number|undefined,jobs:number)=>Math.max(1,Math.min(6,(cores??2)-1,jobs));

export function runFamilies(input:{index:Candle[];quotes:Quote[];settings:Settings},
  on:{progress:(done:number,total:number)=>void;done:(out:ReturnType<typeof buildReport>)=>void;error:()=>void}){
  const {index,quotes,settings}=input,regimes=regimeSeries(index,quotes),results:SymbolResult[]=[];
  const workers=new Set<Worker>(),size=poolSize(navigator.hardwareConcurrency,quotes.length);
  let stopped=false;
  const stop=()=>{stopped=true;workers.forEach(w=>w.terminate());workers.clear();};
  const spawn=(message:unknown,handle:(data:any,w:Worker)=>void)=>{
    if(stopped)return;
    try{
      const w=new Worker(new URL('./families.worker.ts',import.meta.url),{type:'module'});
      workers.add(w);
      w.onmessage=e=>{if(workers.has(w))handle(e.data,w);};
      w.onerror=w.onmessageerror=()=>{if(!stopped){stop();on.error();}};
      w.postMessage(message);
    }catch{stop();on.error();}
  };
  const finish=()=>spawn({index,regimes,results},data=>{stop();on.done(data.final);});
  if(!quotes.length)finish();
  else for(let k=0;k<size;k++){
    // Chia xen kẽ để mã dài và ngắn trải đều giữa các luồng.
    const jobs=quotes.map((quote,order)=>({order,quote})).filter(j=>j.order%size===k);
    let left=jobs.length;
    spawn({index,regimes,settings,jobs},(data,w)=>{
      results.push(data.result);on.progress(results.length,quotes.length);
      if(--left===0){w.terminate();workers.delete(w);}
      if(results.length===quotes.length)finish();
    });
  }
  return stop;
}

// Không dự báo từ vài mã đầu vì thời gian khởi tạo có thể chiếm phần lớn.
export function remainingSeconds(done:number,total:number,elapsedMs:number){
  if(done<5||done>=total||elapsedMs<=0)return null;
  return Math.ceil(elapsedMs*(total-done)/done/1000);
}
