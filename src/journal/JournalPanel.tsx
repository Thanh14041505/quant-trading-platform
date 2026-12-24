import {useEffect,useMemo,useState} from 'react';
import type {Feed} from '../model';
import {appendRecords,loadRecords} from '../desk/storage';
import type {Conclusion} from '../decision/daily-conclusion';
import {captureEntries,scoreJournal,GROUP_NAMES,HORIZONS,JOURNAL,type Entry} from './journal';

const pct=(v:number|null)=>v==null?'—':v.toFixed(2)+'%';

export function JournalPanel({all,feeds,session}:{all?:Conclusion;feeds:Record<string,Feed>;session:string}){
 const [entries,setEntries]=useState<Entry[]>([]),[h,setH]=useState<number>(5),[error,setError]=useState('');
 useEffect(()=>{
  let on=true;
  (async()=>{
   if(all){const fresh=captureEntries(all,feeds,session,Date.now());if(fresh.length)await appendRecords(JOURNAL,fresh);}
   const list=await loadRecords<Entry>(JOURNAL);
   if(on){setEntries(list);setError('');}
  })().catch(e=>{if(on)setError('Không đọc hoặc lưu được sổ tín hiệu. '+String(e));});
  return()=>{on=false;};
 },[all,feeds,session]);
 const rows=useMemo(()=>scoreJournal(entries,feeds,h),[entries,feeds,h]);
 return <details><summary>Sổ theo dõi tín hiệu: {entries.length} dòng đã lưu</summary>
  <p>So giá đóng sau {h} phiên với VNINDEX. Đây không phải lãi lỗ lệnh: không xét khớp, SL, phí. Dưới 30 mẫu thì chưa nên kết luận.</p>
  <label>Sau <select value={h} onChange={e=>setH(Number(e.target.value))}>{HORIZONS.map(x=><option key={x} value={x}>{x} phiên</option>)}</select></label>
  {error?<p className="warning">{error}</p>:!rows.length?<p>Chưa có tín hiệu nào được lưu.</p>:<div style={{overflowX:'auto'}}><table>
   <thead><tr><th>Nhóm</th><th>Setup</th><th>Đã lưu</th><th>Đã chấm</th><th>Giá TB</th><th>Hơn VNINDEX TB</th><th>Tỷ lệ hơn VNINDEX</th></tr></thead>
   <tbody>{rows.map(r=><tr key={r.group+r.setup}><td>{GROUP_NAMES[r.group]}</td><td>{r.setup}</td><td>{r.total}</td><td>{r.scored}</td>
    <td>{pct(r.avg)}</td><td>{pct(r.excess)}</td><td>{r.beat==null?'—':r.beat.toFixed(0)+'%'}</td></tr>)}</tbody></table></div>}
 </details>;
}
