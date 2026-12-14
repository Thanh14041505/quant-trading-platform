import {useEffect,useMemo,useState} from 'react';
import type {Analysis,Feed,Settings} from '../model';
import type {RecommendReport} from '../recommend/engine';
import {appendRecords,loadRecords} from '../desk/storage';
import {calibration,captureForward,FORWARD_BOOK,HORIZONS,scoreForward,type ForwardSignal,type Outcome} from './forward';

type Row={ticket:ForwardSignal;result:Outcome};
const pct=(v:number|null)=>v==null?'—':v.toFixed(2)+'%';
const stateText={NO_FILL:'Không khớp',LOCKED:'Hoãn bán',PENDING:'Chưa đủ phiên',MISSING:'Thiếu hoặc lệch dữ liệu'};
export function TicketResults({rows}:{rows:Row[]}) {
  const [by,setBy]=useState<'score'|'regime'|'vsa'>('score');
  const groups=calibration(rows,by);
  return <>
    <label>Nhóm kết quả <select value={by} onChange={e=>setBy(e.target.value as typeof by)}>
      <option value="score">Trạng thái và mức đạt tiêu chí</option>
      <option value="regime">Chiến thuật và xu hướng VNINDEX</option>
      <option value="vsa">Cảnh báo phân phối VSA</option>
    </select></label>
    <p>Chỉ xét giá mở phiên kế tiếp trong vùng sau trượt giá và làm tròn. T+3, ưu tiên SL nếu cùng nến chạm cả hai mốc.
      Tỷ lệ lãi ròng cần 30 lệnh đã đóng mỗi nhóm. Các tín hiệu cùng mã có thể chồng lấn.</p>
    {by==='vsa'&&<p>Đối chiếu mô tả trên ticket đã phát. Cảnh báo VSA đơn lẻ chưa đủ bằng chứng để chặn mua.</p>}
    {!groups.length?<p>Chưa đủ dữ liệu.</p>:<div className="table-scroll"><table><thead><tr>
      <th>Nhóm</th><th>Đã phát</th><th>Đã đóng</th><th>TP1 trước</th><th>SL trước</th><th>Hết hạn</th><th>TB ròng</th><th>Tỷ lệ có lãi</th>
    </tr></thead><tbody>{groups.map(g=><tr key={g.label}><td>{g.label}</td><td>{g.issued}</td><td>{g.n}</td>
      <td>{g.TP1}</td><td>{g.SL}</td><td>{g.TIME}</td><td>{pct(g.mean)}</td>
      <td>{g.winRate==null?'Chưa đủ dữ liệu':pct(g.winRate)}</td></tr>)}</tbody></table></div>}
    <p>{Object.entries(stateText).map(([id,label])=>label+' '+rows.filter(r=>r.result.state===id).length).join(' · ')}</p>
  </>;
}

export function useForwardBook({report,analyses,feeds,settings,active}:{
  report:RecommendReport|null;analyses:Analysis[];feeds:Record<string,Feed>;settings:Settings;active:boolean;
}) {
  const [records,setRecords]=useState<ForwardSignal[]>([]),[error,setError]=useState('');

  useEffect(()=>{
    if(!report)return;
    let current=true;
    const issued=captureForward(report,analyses,feeds,settings,'live',Date.now());
    async function sync(){
      if (issued.length) await appendRecords(FORWARD_BOOK,issued);
      if (active&&current) {
        const list=await loadRecords<ForwardSignal>(FORWARD_BOOK);
        if(current) setRecords(list);
      }
      if(current) setError('');
    }
    sync().catch(e=>{if(current)setError('Không đọc hoặc lưu được sổ forward. '+String(e));});
    return ()=>{current=false;};
  },[active,report,analyses,feeds,settings]);
  return {records,error};
}
export function ForwardBook({book,feeds}:{book:ReturnType<typeof useForwardBook>;feeds:Record<string,Feed>}) {
  const {records,error}=book;
  const [open,setOpen]=useState(false),[h,setH]=useState(5);
  const rows=useMemo(()=>open?records.map(ticket=>({ticket,result:scoreForward(ticket,feeds,h)})):[],[records,feeds,open,h]);
  return <section className="panel">
    {error&&<p role="alert">{error}</p>}
    <details onToggle={e=>setOpen(e.currentTarget.open)}><summary>Sổ forward · {records.length} tín hiệu thật · Hiệu chỉnh và ba rào cản</summary>
      <p>Giữ lần phát đầu tiên của mỗi mã trong ngày tại trình duyệt này. Cần giá điều chỉnh và VNINDEX đã chốt cùng ngày.
        Quét lại để chấm. Khi thiếu sàn, dùng biên ±7% và bước giá HOSE.</p>
      <label>Kỳ đánh giá <select value={h} onChange={e=>setH(Number(e.target.value))}>
        {HORIZONS.map(n=><option value={n} key={n}>{n} phiên</option>)}</select></label>
      <TicketResults rows={rows}/>
      <details><summary>Chi tiết 100 tín hiệu gần nhất</summary>
        {rows.slice(-100).reverse().map(({ticket:t,result:r})=><p key={t.id}>
          {t.session} · <b>{t.symbol}</b> · {t.source} · {t.playbook} · {t.status} · {t.score}/100 · {t.regime}
          {' · '}Vùng {Math.round(t.low)}–{Math.floor(t.high)} · SL {Math.round(t.stop)} · TP1 {Math.round(t.target)}
          {' · '}{r.state==='CLOSED'?r.barrier+' · '+r.entry+' → '+r.exit+' · '+pct(r.netPct)+(r.deferred?' · bán trễ':''):stateText[r.state]}
          {' · '}Ghi lúc {new Date(t.observedAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</p>)}
      </details>
    </details>
  </section>;
}
