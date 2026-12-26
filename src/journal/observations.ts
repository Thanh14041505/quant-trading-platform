import type {DecisionRun} from '../decision/record';
import {vnDateFromUnix} from '../quant/dates';
import type {Entry} from './journal';

// DecisionBook đã ghi độc lập với tab. Không ghi bản sao và không trộn schema v1.
export function observations(runs:readonly DecisionRun[]){
 const first=new Map<string,Entry>();
 for(const {snapshot:s,records,id,observedAt} of [...runs].sort((a,b)=>a.observedAt-b.observedAt||a.id.localeCompare(b.id))){
  if(s.mode!=='live'||s.runId!==id||s.observedAt!==observedAt||!s.asOf||!s.cutoffICT||
   !Number.isFinite(observedAt)||!(observedAt>=Date.parse(s.cutoffICT))||vnDateFromUnix(observedAt/1000)!==s.asOf||
   records.length!==s.scope.length||new Set(records.map(r=>r.symbol)).size!==records.length)continue;
  const scope=new Set(s.scope);
  if(records.some(r=>r.runId!==id||!scope.has(r.symbol)||r.horizon!=='TPLUS'))continue;
  for(const r of records){
   if(!r.price||!Number.isFinite(r.price)||r.price<=0||r.finalStatus==='UNKNOWN'||r.group==='DATA')continue;
   const key=JSON.stringify([s.asOf,r.symbol,r.horizon,r.policyVersion,s.settingsKey]);
   if(first.has(key))continue;
   const group=r.finalStatus==='READY'||r.finalStatus==='PROBE'?'buy':r.finalStatus==='WAIT'?'pending':'locked';
   first.set(key,{id:r.id,session:s.asOf,symbol:r.symbol,observedAt,group,close:r.price,scope:s.scope,
    setup:r.candidates.find(c=>c.id===r.selectedId)?.setupId??'Chưa chọn',why:r.reason});
  }
 }
 return [...first.values()];
}
