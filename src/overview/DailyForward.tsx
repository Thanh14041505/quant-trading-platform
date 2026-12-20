import {useEffect,useMemo,useState} from 'react';
import type {Feed} from '../model';
import type {DecisionRun} from '../decision/record';
import {loadRecords} from '../desk/storage';
import {FORWARD_BOOK,HORIZONS,scoreForward,type ForwardSignal} from '../signal-events/forward';
import {EvidenceLink} from '../validation/EvidenceLink';

const outcomes={PENDING:'Chưa đủ phiên',MISSING:'Thiếu dữ liệu',LOCKED:'Hoãn bán',NO_FILL:'Không khớp',CLOSED:'Đã đóng'};
export function DailyForward({run,feeds}:{run:DecisionRun;feeds:Record<string,Feed>}){
 const [ticketRows,setTickets]=useState<ForwardSignal[]>([]),[horizon,setHorizon]=useState<number>(5);
 const [load,setLoad]=useState(0),[status,setStatus]=useState('Đang đọc sổ Forward…');
 useEffect(()=>{
  let active=true;
  setStatus('Đang đọc sổ Forward…');
  loadRecords<ForwardSignal>(FORWARD_BOOK)
   .then(rows=>{if(active){setTickets(rows);setStatus('');}})
   .catch(error=>{if(active)setStatus('Không đọc được sổ Forward. '+String(error));});
  return()=>{active=false;};
 },[load,run.id]);
 const rows=useMemo(()=>ticketRows.filter(r=>r.decision?.revision===run.id)
  .map(ticket=>({ticket,decision:run.records.find(r=>r.symbol===ticket.symbol),result:scoreForward(ticket,feeds,horizon)})),[ticketRows,run,feeds,horizon]);
 return <section className="panel" aria-label="Forward theo revision"><h3>Forward theo revision</h3>
  <p>Vé quan sát thật, kết quả thực thi theo mô hình nến ngày. Lệnh và khớp thực tế quản lý trong Sổ giao dịch.</p>
  <label>Kỳ Forward <select value={horizon} onChange={e=>setHorizon(Number(e.target.value))}>
   {HORIZONS.map(h=><option key={h} value={h}>{h} phiên</option>)}</select></label>{' '}
  <button type="button" className="button subtle" onClick={()=>setLoad(n=>n+1)}>Đọc lại sổ</button>
  {status?<p role="status">{status}</p>:rows.length===0?<p>Chưa lưu vé Forward có định danh của revision này.</p>:
   <ul>{rows.map(({ticket,decision,result})=><li key={ticket.id}><strong>{ticket.symbol}</strong> · {outcomes[result.state]}
    {result.state==='CLOSED'&&' · '+result.barrier+' · '+result.netPct.toFixed(2)+'%'}
    {decision&&<> <EvidenceLink row={decision} asOf={run.snapshot.asOf}/></>}</li>)}</ul>}
 </section>;
}
