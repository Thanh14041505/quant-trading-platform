import {BackupPanel} from './BackupPanel';
import {useMemo,useState} from 'react';
import type {Feed} from '../model';
import type {DecisionRun} from '../decision/record';
import {observations} from './observations';
import {scoreJournal,GROUP_NAMES,HORIZONS} from './journal';

const pct=(v:number|null)=>v==null?'—':v.toFixed(2)+'%';

export function JournalPanel({saved,feeds,status}:{saved:DecisionRun[];feeds:Record<string,Feed>;status:string}){
 const [h,setH]=useState<number>(5);
 const entries=useMemo(()=>observations(saved),[saved]);
 const rows=useMemo(()=>scoreJournal(entries,feeds,h),[entries,feeds,h]);
 return <details><summary>Sổ theo dõi tín hiệu: {entries.length} dòng đã lưu</summary>
  <p>So giá đóng sau {h} phiên với VNINDEX. Đây không phải lãi lỗ lệnh: không xét khớp, SL, phí. Dưới 30 mẫu thì chưa nên kết luận.</p>
  <p>Đối chứng là trung vị rổ cùng phiên có GTGD bình quân 20 phiên từ 5 tỷ đồng, dùng giá hồi dựng. Thiếu dữ liệu thì bỏ trống.</p>
  <label>Sau <select value={h} onChange={e=>setH(Number(e.target.value))}>{HORIZONS.map(x=><option key={x} value={x}>{x} phiên</option>)}</select></label>
  <p>{status} · Đọc từ các revision T+ đã lưu. Sổ v1 được giữ riêng.</p>
  <button onClick={()=>window.dispatchEvent(new Event("finlens.retry-book"))}>Đọc và thử lưu lại</button><BackupPanel feeds={feeds}/>
  {!rows.length?<p>Chưa có tín hiệu nào được lưu.</p>:<div style={{overflowX:'auto'}}><table>
   <thead><tr><th>Nhóm</th><th>Setup</th><th>Đã lưu</th><th>Đã chấm</th><th>Chờ đủ phiên</th><th>Thiếu dữ liệu</th><th>Giá TB</th><th>Hơn VNINDEX TB</th><th>Tỷ lệ hơn VNINDEX</th><th>Hơn trung vị (mẫu)</th><th>Qua 28/12/2026</th></tr></thead>
   <tbody>{rows.map(r=><tr key={r.group+r.setup}><td>{GROUP_NAMES[r.group]}</td><td>{r.setup}</td><td>{r.total}</td><td>{r.scored}</td><td>{r.pending}</td><td>{r.missing}</td>
    <td>{pct(r.avg)}</td><td>{pct(r.excess)}</td><td>{r.beat==null?'—':r.beat.toFixed(0)+'%'}</td><td>{pct(r.vsPeers)} ({r.peerSamples})</td><td>{r.crossed}</td></tr>)}</tbody></table></div>}
 </details>;
}
