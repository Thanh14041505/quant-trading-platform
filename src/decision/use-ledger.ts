import {useEffect,useState,useRef} from 'react';
import {appendRecords,loadRecords} from '../desk/storage';
import type {DecisionRun} from './record';
export const DECISION_BOOK='tplus-decision-runs-v1';
const channel='finlens.decision.saved';

export function useDecisionLedger(run:DecisionRun|undefined){
 const [status,setStatus]=useState('Chưa có quyết định cuối để lưu.');
 const [saved,setSaved]=useState<DecisionRun[]>([]);
 const loaded=useRef(false);
 const [retry,again]=useState(0);
 useEffect(()=>{
  let alive=true,version=0;
  const refresh=async()=>{
   const current=++version;
   try{
    const all=await loadRecords<DecisionRun>(DECISION_BOOK);
    if(alive&&current===version){loaded.current=true;setSaved(all);}
   }catch(e){if(alive)setStatus('Chưa đọc được nhật ký quyết định · '+String(e));}
  };
  // Chỉ gửi thông báo thay đổi. Dữ liệu tài khoản không đi qua kênh liên tab.
  const bus=typeof BroadcastChannel==='function'?new BroadcastChannel(channel):null;
  if(bus)bus.onmessage=()=>void refresh();
  const update=()=>{loaded.current=false;again(n=>n+1);};
  window.addEventListener('finlens.retry-book',update);
  async function save(){
   if(run){
    try{
     const n=await appendRecords(DECISION_BOOK,[run]);
     if(n&&alive)bus?.postMessage('saved');
     if(n&&alive&&loaded.current)setSaved(prev=>prev.some(x=>x.id===run.id)?prev:[...prev,run]);
     if(alive)setStatus(n?'Đã lưu quyết định cuối.':'Đã có revision này, giữ nguyên bản đầu.');
    }catch(e){if(alive)setStatus('CHƯA LƯU QUYẾT ĐỊNH · '+String(e));}
   }
   if(alive&&!loaded.current)await refresh();
  }
  void save();
  return()=>{alive=false;bus?.close();window.removeEventListener('finlens.retry-book',update);};
 },[run,retry]);
 return {status,saved};
}
