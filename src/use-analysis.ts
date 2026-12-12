import {analysisWorkerCount,splitAnalysis} from './analysis-pool';
import {nextBoundary,sessionKey} from './session-clock.mjs';
import {useEffect,useRef,useState} from 'react';
import {createAnalysisPipeline} from './analysis-pipeline';
import type {AnalysisInput,AnalysisState} from './analysis-pipeline';
const empty:AnalysisState={analyses:[],detail:null,errors:{},pending:0,available:0,working:false,failure:''};
export function useAnalysis(input:AnalysisInput,selected:string|null){
 const [state,setState]=useState(empty),[retry,setRetry]=useState(0),[paused,setPaused]=useState(false);
 const latest=useRef({input,selected});latest.current={input,selected};
 const pipe=useRef<ReturnType<typeof createAnalysisPipeline>|null>(null);
 const hasInput=input.symbols.some(symbol=>!!input.feeds[symbol]);
 useEffect(()=>{
  if(!hasInput){setState(empty);setPaused(false);return;}
  const workers:Worker[]=[];
  function start(){return new Worker(new URL('./analysis.worker.ts',import.meta.url),{type:'module'});}
  try{workers.push(start());}catch(e){setState({...empty,failure:'Không khởi động được worker: '+String(e)});return;}
  if(analysisWorkerCount(latest.current.input.symbols.length,navigator)>1){
   try{workers.push(start());}catch{/* Worker quota reached. Keep the first worker. */}
  }
  const pool=splitAnalysis(workers,reply=>p.receive(reply));
  const p=createAnalysisPipeline(pool,setState);pipe.current=p;
  workers.forEach((w,i)=>{
   w.onmessage=e=>pool.accept(i,e.data);
   w.onerror=e=>p.fail('Worker phân tích bị dừng: '+(e.message||'lỗi bộ nhớ / trình duyệt')+'. Có thể thử lại từ giá đã tải, không cần quét lại.');
   w.onmessageerror=()=>p.fail('Không đọc được kết quả worker. Thử lại phân tích từ giá đã tải.');
  });
  p.update(latest.current.input);p.requestDetail(latest.current.selected);
  let timer:number, phase=sessionKey(Date.now());
  const checkClock=()=>{
   window.clearTimeout(timer);
   const now=Date.now();
   if(sessionKey(now)!==phase){
    phase=sessionKey(now);
    p.update(latest.current.input);
   }
   timer=window.setTimeout(checkClock,nextBoundary(now)-now+1);
  };
  checkClock();
  window.addEventListener('focus',checkClock);
  window.addEventListener('pageshow',checkClock);
  document.addEventListener('visibilitychange',checkClock);
  return()=>{
   window.clearTimeout(timer);
   window.removeEventListener('focus',checkClock);
   window.removeEventListener('pageshow',checkClock);
   document.removeEventListener('visibilitychange',checkClock);
   p.dispose();workers.forEach(w=>w.terminate());pipe.current=null;};
 },[retry,hasInput]);
 useEffect(()=>{pipe.current?.update(input);pipe.current?.requestDetail(selected);},[input.feeds,input.settings,input.symbols,input.mode,selected]);
 return {...state,paused,pause:()=>{pipe.current?.pause();setPaused(true);},resume:()=>{pipe.current?.resume();setPaused(false);},retry:()=>{setPaused(false);setRetry(v=>v+1);}};
}
