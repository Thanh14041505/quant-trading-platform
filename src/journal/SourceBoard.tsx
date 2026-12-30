import {useEffect,useMemo,useState} from 'react';
import type {Feed,Settings} from '../model';
import type {DecisionRun} from '../decision/record';
import {appendRecords,loadRecords} from '../desk/storage';
import {FORWARD_BOOK,type ForwardSignal} from '../signal-events/forward';
import {JOURNAL} from './journal';
import {observations} from './observations';
import {loadPicks,parsePicks,PICK_HORIZONS,PICK_SOURCES,scoreSources,type Pick,type SourceRow} from './picks';

const pct=(v:number|null)=>v==null?'—':v.toFixed(2)+'%';
const GATES:Record<string,string>={STRONG_BULL:'Tăng mạnh',BULL:'Tăng',SIDEWAYS:'Đi ngang',BEAR:'Giảm',STRONG_BEAR:'Giảm mạnh',UNKNOWN:'Chưa rõ'};

export default function SourceBoard({saved,feeds,settings}:{saved:DecisionRun[];feeds:Record<string,Feed>;settings:Settings}){
  const [h,setH]=useState<number>(3),[open,setOpen]=useState(false),[message,say]=useState('');
  const [stored,set]=useState<{picks:Pick[];tickets:ForwardSignal[]}>({picks:[],tickets:[]});
  const read=async()=>{
    try{set({picks:await loadPicks(),tickets:await loadRecords<ForwardSignal>(FORWARD_BOOK)});}
    catch{say('Không đọc được sổ trong trình duyệt.');}
  };
  useEffect(()=>{
    if(!open)return;
    void read();
    const refresh=()=>void read();
    window.addEventListener('quantlens.picks',refresh);
    return ()=>window.removeEventListener('quantlens.picks',refresh);
  },[open]);
  // Chỉ chấm khi người dùng mở bảng, để màn Tổng quan không chậm thêm.
  const rows=useMemo(()=>{
    if(!open)return [];
    const all:SourceRow[]=[
      ...observations(saved).filter(e=>e.group==='buy').map(e=>({source:'SCANNER' as const,symbol:e.symbol,session:e.session,costs:settings})),
      ...stored.tickets.map(t=>({source:'FORWARD' as const,symbol:t.symbol,session:t.session,gate:t.regime,costs:t.costs})),
      ...stored.picks.map(p=>({source:p.source,symbol:p.symbol,session:p.session,gate:p.market.gate,costs:p.costs,board:p.board,bucket:p.bucket})),
    ];
    return scoreSources(all,feeds,h);
  },[open,saved,stored,feeds,settings,h]);
  const download=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(stored.picks)],{type:'application/json'}));
    a.download='quantlens-goi-y-theo-nguon.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  };
  const restore=async(file:File)=>{
    try{const n=await appendRecords(JOURNAL,parsePicks(await file.text()));say(`Đã thêm ${n} dòng, dòng đã có được giữ nguyên.`);await read();}
    catch(e){say(String(e));}
  };
  return <details onToggle={e=>setOpen(e.currentTarget.open)}><summary>Kết quả theo nguồn gợi ý</summary>
    <p>Mua giá mở phiên sau tín hiệu, tính tới giá đóng phiên thứ {h}, trừ phí, thuế, trượt giá; không xét SL/TP. VNINDEX đo cùng khoảng. Dưới 30 mẫu thì chưa nên kết luận.</p>
    <p>Nên xem trước và rổ dài hạn chỉ được ghi khi mở Tổng quan sau 15:00 và quét xong; Family Lab ghi khi chạy sau 15:00. Phiên bỏ lỡ không ghi bù.</p>
    <p>Rổ đối chứng giữ nguyên lần đầu chốt giá và chia theo kế hoạch T+ khi đó. Mỗi mã một phiếu mỗi phiên. Trần lúc mua bỏ qua, sàn khi bán dời cả mốc VNINDEX. Bước giá chỉ áp dụng cho bản có sàn, tính gần đúng trên nến điều chỉnh. Scanner cũ dùng phí hiện tại.</p>
    <label>Sau <select value={h} onChange={e=>setH(Number(e.target.value))}>{PICK_HORIZONS.map(x=><option key={x} value={x}>{x} phiên</option>)}</select></label>{' '}
    <button onClick={download} disabled={!stored.picks.length}>Xuất JSON</button>{' '}
    <label>Nhập JSON <input type="file" accept=".json" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void restore(file);}}/></label>
    <p role="status">{message}</p>
    {!rows.length?<p>Chưa có gợi ý nào được lưu.</p>:<div style={{overflowX:'auto'}}><table aria-label="Kết quả theo nguồn gợi ý">
      <thead><tr><th>Nguồn</th><th>Thị trường</th><th>Đã lưu</th><th>Đã chấm</th><th>Chờ đủ phiên</th><th>Không khớp</th><th>Thiếu dữ liệu</th><th>Lãi ròng TB</th><th>Hơn VNINDEX TB</th><th>Tỷ lệ hơn VNINDEX</th></tr></thead>
      <tbody>{rows.map(r=><tr key={r.source+(r.gate??'')}><th scope="row">{r.gate===null?PICK_SOURCES[r.source]:''}</th><td>{r.gate===null?'Toàn kỳ':GATES[r.gate]??r.gate}</td>
        <td>{r.total}</td><td>{r.done}</td><td>{r.pending}</td><td>{r.noFill}</td><td>{r.missing}</td><td>{pct(r.net)}</td><td>{pct(r.excess)}</td><td>{r.beat==null?'—':r.beat.toFixed(0)+'%'}</td></tr>)}</tbody>
    </table></div>}
  </details>;
}
