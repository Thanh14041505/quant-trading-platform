import {ExitHorizons} from './ExitHorizons';
import {PathPanel} from './PathPanel';
import {Adaptive} from '../research/Adaptive.jsx';
import {FilterStudy} from './FilterStudy';
import {useEffect,useMemo,useState} from 'react';
import type {Analysis,Feed,Settings} from '../model';
import type {RecommendReport} from '../recommend/engine';
import {appendRecords,loadRecords} from '../desk/storage';
import {calibration,compareScenarios,captureForward,FORWARD_BOOK,HORIZONS,scoreForward,type ForwardSignal,type Outcome} from './forward';

import {capturePair,comparePairs,PAIRS,type Pair} from './rank-study';

export function RankStudy({pairs,score,replay=false}:{pairs:Pair[];score:(t:ForwardSignal)=>Outcome;replay?:boolean}){
  const [weak,setWeak]=useState(false);
  const sample=weak?pairs.filter(p=>p.ratio!=null&&p.ratio<.8):pairs;
  const study=comparePairs(sample,score);
  return <details open>
    <summary>So top 2 · Điểm gốc và Amihud</summary>
    <label><input type="checkbox" checked={weak} onChange={e=>setWeak(e.target.checked)}/> Chỉ dòng tiền yếu (GTGD 5/20 dưới 0,8×)</label>
    <p>{study.complete}/{sample.length} cặp phiên và cấu hình đủ kỳ · {study.changed} cặp khác danh sách · {study.locked} cặp còn kẹt lệnh.</p>
    <div className="table-scroll"><table><thead><tr><th>Xếp theo</th><th>Suất</th><th>Đã đóng</th><th>Khớp</th><th>Ròng / suất</th><th>Tệ nhất</th><th>Bán trễ</th></tr></thead>
      <tbody>{[study.baseline,study.adjusted].map((s,i)=><tr key={i}><td>{i?'Amihud':'Điểm T+'}</td>
        <td>{s.complete}</td><td>{s.closed}</td><td>{pct(s.fill)}</td><td>{pct(s.net)}</td><td>{pct(s.worst)}</td><td>{s.deferred}</td></tr>)}</tbody></table></div>
    <p>{replay?'Replay dùng giá × KL tại từng ngày chốt.':'Ghi từ v1.104 khi đủ dữ liệu cho toàn bộ ticket đã phát.'} Hai cách chọn tối đa 2 mã, cùng vốn giả định mỗi suất, cùng phí và quy tắc khớp. Suất không khớp tính 0%. Chờ cả hai phía đủ kết quả. Các phiên và cấu hình có thể trùng mã.</p>
    {Math.min(study.baseline.closed,study.adjusted.closed)<30&&<p>Mẫu dưới 30 lệnh đóng mỗi bên, cần thêm quan sát.</p>}
    {sample.slice(-10).reverse().map(p=><small key={p.id} style={{display:'block'}}>{p.session} · GTGD {p.ratio?.toFixed(2)??'—'}× · Gốc {p.baseline.map(t=>t.symbol).join(', ')} → Amihud {p.adjusted.map(t=>t.symbol).join(', ')}</small>)}
  </details>;
}

type Row={ticket:ForwardSignal;result:Outcome};
const pct=(v:number|null)=>v==null?'—':v.toFixed(2)+'%';
const stateText={NO_FILL:'Không khớp',LOCKED:'Hoãn bán',PENDING:'Chưa đủ phiên',MISSING:'Thiếu hoặc lệch dữ liệu'};
export function TicketResults({rows,asOf}:{rows:Row[];asOf?:string}) {
  const [by,setBy]=useState<'score'|'setup'|'regime'|'vsa'>('score');
  const groups=calibration(rows,by);
  return <>
    <PathPanel rows={rows} asOf={asOf}/>
    <label>Nhóm kết quả <select value={by} onChange={e=>setBy(e.target.value as typeof by)}>
      <option value="setup">Kiểu vào và ngưỡng ròng</option>
      <option value="score">Trạng thái và mức đạt tiêu chí</option>
      <option value="regime">Chiến thuật và xu hướng VNINDEX</option>
      <option value="vsa">Cảnh báo phân phối VSA</option>
    </select></label>
    <p>Xét giá mở phiên sau. Với vùng mới, kiểm tra lại khớp sau trượt giá và bước giá. Bỏ qua TP trước T+3, giữ yêu cầu thoát khi thủng SL. Cùng nến ưu tiên SL.
      R thực nhận là lãi/lỗ ròng chia cho rủi ro ban đầu tại giá khớp. MAE/MFE là mức giảm/tăng lớn nhất trong lệnh, loại cực trị phiên thoát.
      “Quay lại vùng” đếm phiên mở trên trần mua rồi lùi về vùng. Vẫn ghi nhận không khớp. Tỷ lệ lãi ròng cần 30 lệnh đã đóng mỗi nhóm. Các tín hiệu cùng mã có thể chồng lấn.</p>
    {by==='vsa'&&<p>Đối chiếu mô tả trên ticket đã phát. Cảnh báo VSA đơn lẻ chưa đủ bằng chứng để chặn mua.</p>}
    {!groups.length?<p>Chưa đủ dữ liệu.</p>:<div className="table-scroll"><table><thead><tr>
      <th>Nhóm</th><th>Đã phát</th><th>Không khớp</th><th>Quay lại vùng</th><th>Đã đóng</th><th>TP1 trước</th><th>SL trước</th><th>Hết hạn</th><th>SL bị hoãn</th><th>TB ròng</th><th>R thực nhận TB</th><th>MAE / MFE TB</th><th>Tỷ lệ có lãi</th>
    </tr></thead><tbody>{groups.map(g=><tr key={g.label}><td>{g.label}</td><td>{g.issued}</td><td>{g.missed}</td><td>{g.revisited}</td><td>{g.n}</td>
      <td>{g.TP1}</td><td>{g.SL}</td><td>{g.TIME}</td><td>{g.earlyStops}</td><td>{pct(g.mean)}</td>
      <td>{g.meanR==null?'—':g.meanR.toFixed(2)+'R'}</td><td>{pct(g.meanMae)} / {pct(g.meanMfe)}</td>
      <td>{g.winRate==null?'Chưa đủ dữ liệu':pct(g.winRate)}</td></tr>)}</tbody></table></div>}
    <p>{Object.entries(stateText).map(([id,label])=>label+' '+rows.filter(r=>r.result.state===id).length).join(' · ')}</p>
  </>;
}

export function useForwardBook({report,analyses,feeds,settings,active}:{
  report:RecommendReport|null;analyses:Analysis[];feeds:Record<string,Feed>;settings:Settings;active:boolean;
}) {
  const [pairs,setPairs]=useState<Pair[]>([]);
  const [records,setRecords]=useState<ForwardSignal[]>([]),[error,setError]=useState('');

  useEffect(()=>{
    if(!report)return;
    let current=true;
    const issued=captureForward(report,analyses,feeds,settings,'live',Date.now());
    async function sync(){
      if (issued.length){
        await appendRecords(FORWARD_BOOK,issued);
        const pair=capturePair(issued,report!,feeds,settings);
        if(pair)await appendRecords(PAIRS,[pair]);
      }
      if (active&&current) {
        const list=await loadRecords<ForwardSignal>(FORWARD_BOOK);
        const saved=await loadRecords<Pair>(PAIRS);
        if(current){setRecords(list);setPairs(saved);}
      }
      if(current) setError('');
    }
    sync().catch(e=>{if(current)setError('Không đọc hoặc lưu được sổ forward. '+String(e));});
    return ()=>{current=false;};
  },[active,report,analyses,feeds,settings]);
  return {records,error,pairs,asOf:report?.asOf};
}
function Scenarios({records,feeds,h}:{records:ForwardSignal[];feeds:Record<string,Feed>;h:number}){
  const [open,setOpen]=useState(false);
  const rows=useMemo(()=>open?compareScenarios(records,feeds,h):[],[open,records,feeds,h]);
  const names={MANAGED:'Mở cửa · chia lô theo hồ sơ',OPEN:'Mở cửa',RETEST:'Chờ về vùng',SPLIT:'Chờ về vùng + chia lô',STRESS:'Chờ về vùng + trượt giá ×2'};
  return <details onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>So sánh cách vào và chốt lời · mô phỏng</summary>
    <p>Chỉ xét tín hiệu lưu theo chế độ mới. Cùng một tập tín hiệu, mỗi dòng tính trung bình trên các lệnh đóng của dòng đó.
      Ngoài mở cửa, thử mua ở trần vùng nếu mở phía trên, chưa tới TP1, gap ≤ 2,5% và giá xuyên xuống qua trần ngay phiên sau.
      Dữ liệu ngày không xác nhận thứ tự khớp. Sổ chính vẫn xét mở cửa.</p>
    <p>Chia lô khi có ít nhất 200 cp và ATR14. Chốt theo hồ sơ đã chụp, mặc định 50% tại TP1, làm tròn lô.
      Từ phiên sau, nâng SL theo đỉnh từ khi mua trừ hệ số hồ sơ × ATR14 (mặc định 3), tối đa tới giá đóng. Chỉ xét TP2 đã quan sát nếu phiên trước đóng từ TP1 trở lên.</p>
    <div className="table-scroll"><table><thead><tr><th>Kịch bản</th><th>Đã đóng</th><th>Không khớp</th>
      <th>Chưa chấm</th><th>Chia lô</th><th>TB ròng</th><th>TB theo R</th></tr></thead>
      <tbody>{rows.map(r=><tr key={r.scenario}><td>{names[r.scenario]}</td><td>{r.n}</td><td>{r.missed}</td>
        <td>{r.pending}</td><td>{r.partial}</td><td>{pct(r.mean)}</td><td>{r.meanR==null?'—':r.meanR.toFixed(2)+'R'}</td></tr>)}</tbody></table></div>
    {rows.some(r=>r.n<30)&&<p>Mẫu dưới 30 lệnh ở ít nhất một dòng. Chưa đủ để chọn cách giao dịch.</p>}
  </details>;
}

export function ForwardBook({book,feeds}:{book:ReturnType<typeof useForwardBook>;feeds:Record<string,Feed>}) {
  const {records,error}=book;
  const [open,setOpen]=useState(false),[h,setH]=useState(5);
  const rows=useMemo(()=>open?records.map(ticket=>({ticket,result:scoreForward(ticket,feeds,h)})):[],[records,feeds,open,h]);
  return <section className="panel ql-analysis ql-forward">
    {error&&<p role="alert">{error}</p>}
    <details onToggle={e=>setOpen(e.currentTarget.open)}><summary>Sổ forward · {records.length} tín hiệu thật · Hiệu chỉnh và ba rào cản</summary>
      <p>Giữ lần phát đầu tiên của mỗi mã trong ngày tại trình duyệt này. Cần giá điều chỉnh và VNINDEX đã chốt cùng ngày.
        Quét lại để chấm. Khi thiếu sàn, dùng biên ±7% và bước giá HOSE.</p>
      <label>Kỳ đánh giá <select value={h} onChange={e=>setH(Number(e.target.value))}>
        {HORIZONS.map(n=><option value={n} key={n}>{n} phiên</option>)}</select></label>
      {open&&<RankStudy pairs={book.pairs} score={t=>scoreForward(t,feeds,h)}/>}
      <TicketResults rows={rows} asOf={book.asOf}/>
      {open&&<FilterStudy records={records} feeds={feeds} horizon={h}/>}
      {open&&<Scenarios records={records} feeds={feeds} h={h}/>}
      <Adaptive rows={rows} horizon={h}/>
      {open&&<ExitHorizons records={records} feeds={feeds}/>}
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
