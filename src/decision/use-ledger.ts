import {useEffect,useState} from 'react';
import {appendRecords,loadRecords} from '../desk/storage';
import type {DecisionRun} from './record';
export const DECISION_BOOK='tplus-decision-runs-v1';

// Store final decisions separately from the original signal/event observations.
// Never rewrite the old ledger, never import historical outcomes as decisions.
export function useDecisionLedger(run:DecisionRun|undefined){
 const [status,setStatus]=useState('Chưa có quyết định cuối để lưu.');
 const [saved,setSaved]=useState<DecisionRun[]>([]);
 useEffect(()=>{
  let alive=true;
  loadRecords<DecisionRun>(DECISION_BOOK).then(r=>{if(alive)setSaved(r);}).catch(e=>{if(alive)setStatus('Chưa đọc được nhật ký quyết định: '+String(e));});
  return()=>{alive=false;};
 },[]);
 useEffect(()=>{
  if(!run)return;
  let alive=true;
  appendRecords(DECISION_BOOK,[run]).then(async n=>{
   if(!alive)return;
   setStatus(n?'Đã lưu quyết định cuối.':'Đã có revision này, giữ nguyên bản đầu.');
   // Chỉ nối bản vừa lưu, không đọc lại toàn bộ nhật ký (mỗi revision nặng vài MB).
   if(n)setSaved(prev=>prev.some(r=>r.id===run.id)?prev:[...prev,run]);
  }).catch(e=>{if(alive)setStatus('CHƯA LƯU QUYẾT ĐỊNH: '+String(e));});
  return()=>{alive=false;};
 },[run]);
 return {status,saved};
}
