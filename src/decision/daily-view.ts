import {ticketEntry} from '../execution';
import type {DecisionRecord,DecisionRun} from './record';
import type {BuyRow} from './daily-conclusion';

export type DailyRow=BuyRow&{source:DecisionRecord['source'];selectedId:string|null;revision:string};
export function dailyView(run:DecisionRun){
 const groups:{buy:DailyRow[];pending:DailyRow[];locked:DailyRow[];data:DailyRow[]}={buy:[],pending:[],locked:[],data:[]};
 const records=new Map<string,DecisionRecord|null>();
 for(const r of run.records){
  if(r.runId!==run.id||r.horizon!=='TPLUS'||run.snapshot.runId!==run.id)continue;
  records.set(r.symbol,records.has(r.symbol)?null:r);
 }
 // Giữ cả mã tải lỗi. Không phục hồi vùng từ Scanner hay xếp hạng lại theo Focus.
 for(const symbol of new Set(run.snapshot.scope)){
  const r=records.get(symbol);
  const t=r?.finalTicket??null,z=ticketEntry(t);
  const selected=r?.candidates.find(c=>c.id===r.selectedId);
  const status=r?.finalStatus;
  const group=!r||status==='UNKNOWN'||r.group==='DATA'?'data':status==='READY'||status==='PROBE'?'buy':
   status==='WAIT'?'pending':'locked';
  const label=group==='data'?'THIẾU DỮ LIỆU':status==='READY'?'MUA':status==='PROBE'?'THĂM DÒ':
   status==='BLOCKED'?'BỊ KHOÁ':r?.group==='PRICE'?'CHỜ GIÁ':'CHỜ XÁC NHẬN';
  groups[group].push({symbol,revision:run.id,status:label,setup:selected?.setupId??'Chưa chọn',source:r?.source??null,
   selectedId:r?.selectedId??null,why:r?.reason??'Thiếu hoặc trùng bản ghi cùng revision',score:0,
   zone:z?[z.low,z.high]:null,stop:t?.sl??null,target:t?.tp1??null});
 }
 return groups;
}
