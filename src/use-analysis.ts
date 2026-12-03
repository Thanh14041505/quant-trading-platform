import {useEffect,useRef,useState} from 'react';
import {createAnalysisPipeline} from './analysis-pipeline';
import type {AnalysisInput,AnalysisState} from './analysis-pipeline';
const empty:AnalysisState={analyses:[],detail:null,errors:{},pending:0,available:0,working:false,failure:''};
export function useAnalysis(input:AnalysisInput,selected:string|null){
 const [state,setState]=useState(empty),[retry,setRetry]=useState(0),[paused,setPaused]=useState(false);
 const latest=useRef({input,selected});latest.current={input,selected};
 const pipe=useRef<ReturnType<typeof createAnalysisPipeline>|null>(null);
 useEffect(()=>{
  let w:Worker;
  try{w=new Worker(new URL('./analysis.worker.ts',import.meta.url),{type:'module'});}catch(e){setState({...empty,failure:'Không khởi động được worker: '+String(e)});return;}
  const p=createAnalysisPipeline(w,setState);pipe.current=p;
  w.onmessage=e=>p.receive(e.data);
  w.onerror=e=>p.fail('Worker phân tích bị dừng: '+(e.message||'lỗi bộ nhớ / trình duyệt')+'. Có thể thử lại từ giá đã tải, không cần quét lại.');
  w.onmessageerror=()=>p.fail('Không đọc được kết quả worker. Thử lại phân tích từ giá đã tải.');
  p.update(latest.current.input);p.requestDetail(latest.current.selected);
  return()=>{p.dispose();w.terminate();pipe.current=null;};
 },[retry]);
 useEffect(()=>{pipe.current?.update(input);pipe.current?.requestDetail(selected);},[input.feeds,input.settings,input.symbols,input.mode,selected]);
 return {...state,paused,pause:()=>{pipe.current?.pause();setPaused(true);},resume:()=>{pipe.current?.resume();setPaused(false);},retry:()=>{setPaused(false);setRetry(v=>v+1);}};
}
