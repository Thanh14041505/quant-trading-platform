import {DEFAULT_SMC_SWING_PCT} from '../quant/smc-config';
import {useEffect,useMemo,useRef,useState} from 'react';import {createHoldPipeline} from './analysis-pipeline.mjs';
export function useHoldAnalysis(companies,feeds,membership,weights,smcSwingPct=DEFAULT_SMC_SWING_PCT){
 const input=useMemo(()=>({companies,feeds,membership,weights,smcSwingPct}),[companies,feeds,membership,weights,smcSwingPct]),latest=useRef(input),pipe=useRef(null);latest.current=input;
 const [state,setState]=useState({records:[],sectors:[],working:false,error:null}),[retry,setRetry]=useState(0);
 useEffect(()=>{let w;try{w=new Worker(new URL('./analysis.worker.js',import.meta.url),{type:'module'});}catch(e){setState(s=>({...s,error:String(e),working:false}));return;}
 const p=createHoldPipeline(w,patch=>setState(s=>({...s,...(patch.result||{}),working:patch.working,error:'error' in patch?patch.error:s.error})));pipe.current=p;w.onmessage=e=>p.receive(e.data);w.onerror=e=>p.fail('Worker Hold dừng: '+(e.message||'bộ nhớ / trình duyệt')+'. Thử phân tích lại từ dữ liệu đã tải.');w.onmessageerror=()=>p.fail('Không đọc được kết quả worker Hold.');p.update(latest.current);return()=>{p.dispose();w.terminate();pipe.current=null;};},[retry]);
 useEffect(()=>{pipe.current?.update(input);},[input]);
 const records=useMemo(()=>state.processedMembership!==membership||state.processedWeights!==weights||state.processedSwingPct!==smcSwingPct?[]:state.records.filter(r=>companies[r.symbol]===r.bundle&&feeds[r.symbol]===r.feed),[state.records,state.processedMembership,state.processedWeights,companies,feeds,membership,weights,smcSwingPct]);
 return {...state,records,retry:()=>{setState({records:[],sectors:[],working:false,error:null});setRetry(x=>x+1);}};
}
