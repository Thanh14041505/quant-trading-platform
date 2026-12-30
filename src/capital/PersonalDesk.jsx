import {Coach,Priorities} from './Coach.jsx';
import {useState,useEffect,useMemo} from 'react';
import {readJournal,alerts,observation,concentration,nearPlans,rotation,drift} from './desk.mjs';
import {modelLimits} from '../portfolio/desktop-risk';
import {ledger} from '../research/portfolio.mjs';
import {loadPicks,PICK_SOURCES} from '../journal/picks';
import {vnd,band} from '../decision/InvestmentRead';
import {fmt} from '../edge/fit-store.mjs';
import '../edge/lab.css';

function Rotation({index,quotes,onOpen}){
 const {views,sectors}=useMemo(()=>rotation(index,quotes),[index,quotes]);
 return <details>
  <summary>Luân chuyển 1 / 5 / 20 / 60 phiên · {sectors.filter(s=>s.strong>=2).slice(0,3).map(s=>s.name).join(' · ')||'Chưa có ngành mạnh ở hai khung'}</summary>
  <div className="ql-metrics">{views.map(v=><span key={v.h}>{v.h} phiên · {v.covered} mã
   <b>VNINDEX {fmt(v.indexChange)}</b>Trung vị {fmt(v.median)} · tăng {fmt(v.breadth)}</span>)}</div>
  <p>Ngành từ 3 mã. Mỗi ô ghi mức vượt VNINDEX theo trung vị, tỷ lệ mã tăng, thay đổi tỷ trọng giao dịch và mã dẫn dắt. Xếp theo số khung vượt chỉ số, ít nhất nửa ngành tăng và tỷ trọng giao dịch tăng.</p>
  {!sectors.length?<p>Chưa có ngành đủ ba mã cùng lịch.</p>:<div className="ql-scroll"><table><thead><tr><th>Ngành</th>{views.map(v=><th key={v.h}>{v.h} phiên</th>)}</tr></thead>
   <tbody>{sectors.map(s=><tr key={s.name}><td>{s.name} · {s.strong}/4</td>{s.cells.map((c,i)=><td key={i}>{c?<>
    <b>{fmt(c.rs)} · {fmt(c.breadth)}</b><br/>{fmt(c.shareDelta,' đpt')} {c.leader&&<button onClick={()=>onOpen(c.leader)}>{c.leader}</button>}
   </>:'—'}</td>)}</tr>)}</tbody></table></div>}
 </details>;
}

function Attribution({feeds}){
 const [rows,set]=useState(),[loading,busy]=useState(false),[error,say]=useState('');
 const read=async()=>{
  try{busy(true);say('');set(drift(await loadPicks(),feeds));}
  catch{say('Không đọc được sổ gợi ý.');}finally{busy(false);}
 };
 return <details><summary>Hiệu quả tín hiệu có suy giảm?</summary>
  <p>So phần vượt VNINDEX sau 10 phiên đã trừ chi phí. Mỗi ngày có cùng trọng số. Cảnh báo khi 10 ngày gợi ý đã chấm gần đây âm và thấp hơn 10 ngày trước đó. Các khoảng nắm giữ có thể chồng nhau.</p>
  <button className="button subtle" disabled={loading} onClick={read}>Đối chiếu sổ gợi ý</button> {error}
  {rows&&!rows.length&&<p>Chưa đủ gợi ý đã chấm.</p>}
  {rows?.map(r=><p key={r.source}>{PICK_SOURCES[r.source]} · {r.n} ngày · {fmt(r.prior)} → {fmt(r.recent)} {r.flag?'· hiệu quả giảm':r.prior==null?'· thiếu mẫu':''}</p>)}
 </details>;
}

function Split({p,onSave}){
 const [draft,set]=useState(p.short==null?'':String(Math.round(p.short/p.value*p.qty)));
 return <form className="ql-line" onSubmit={e=>{e.preventDefault();onSave({symbol:p.symbol,opened:p.opened,qty:p.qty,short:Number(draft)});}}>
  <input type="number" aria-label={'Số cổ phiếu T+ '+p.symbol} step="1" min="0" max={p.qty} value={draft} required onChange={e=>set(e.target.value)} style={{width:92}}/>
  <button type="submit">Ghi</button></form>;
}

function Portfolio({report,save}){
 const {rows,missing,total,short,long,unknown,largest,stats,stopRisk,shock,industryShock}=report;
 return <details><summary>Vốn T+ {vnd(short)} đ · Tích sản {vnd(long)} đ · Chưa chia {vnd(unknown)} đ {missing.length?'· thiếu '+missing.length+' mã':''}</summary>
  {!!missing.length&&<p className="amber-text">Chỉ tính phần có giá và cơ sở xác minh được. Còn thiếu {missing.join(', ')}.</p>}
  <p>Khai số cổ phiếu T+ theo từng mã, phần còn lại là tích sản. Khi số lượng hoặc ngày mở thay đổi, cần phân loại lại. Chỉ dùng để đối chiếu.</p>
  <div className="ql-scroll"><table><thead><tr>{['Mã','Số CP','Giá trị','Tỷ trọng','Số CP T+','Tới SL','Phiên để thoát','Hai phiên sàn'].map(h=><th key={h}>{h}</th>)}</tr></thead>
   <tbody>{rows.map(p=><tr key={p.symbol}><td>{p.symbol}</td><td>{p.qty}</td><td>{vnd(p.value)}</td><td>{fmt(100*p.value/total)}</td>
   <td><Split key={[p.opened,p.qty,p.short].join()} p={p} onSave={save}/></td>
   <td>{vnd(p.loss)}</td><td>{p.exitDays==null?'—':Math.ceil(p.exitDays)}</td><td>{vnd(p.twoDays)}</td></tr>)}</tbody></table></div>
  <p>Giả định bán 5% GTGD bình quân 20 phiên mỗi ngày. Tổn thất về SL {stopRisk==null?'chưa đủ mốc':vnd(stopRisk)+' đ'} · hai phiên sàn {vnd(shock)} đ. Biên độ gần đúng, chưa gồm phí, có thể không bán được.</p>
  {largest&&<p>Nhóm lớn nhất · {largest[0]||'Thiếu ngành'} · {fmt(100*largest[1]/total)} · nếu nhóm giảm 10% thì mất {vnd(industryShock)} đ.</p>}
  {largest&&largest[1]/total*100>modelLimits.sectorPct&&<p className="amber-text">Tỷ trọng nhóm lớn nhất vượt mốc tham khảo {modelLimits.sectorPct}% phần cổ phiếu đã định giá.</p>}
  {rows.some(r=>r.value/total*100>modelLimits.symbolPct)&&<p className="amber-text">Mã vượt {modelLimits.symbolPct}% phần cổ phiếu đã định giá · {rows.filter(r=>r.value/total*100>modelLimits.symbolPct).map(r=>r.symbol).join(', ')}</p>}
  {stats?<p>{stats.n} phiên · beta {fmt(stats.beta,'')} · sụt vốn giả lập {fmt(stats.dd)} · lỗ TB 5% ngày xấu {fmt(stats.es)} · các cặp tương quan từ 0,7 {stats.pairs.filter(p=>p.corr>=.7).slice(0,5).map(p=>p.id+' '+fmt(p.corr,'')).join(' · ')||'—'}</p>:
  <p>Cần đủ giá đồng bộ tối thiểu 60 phiên cho toàn bộ vị thế để tính tương quan.</p>}
 </details>;
}

function Note({profile,notes,save}){
 const last=notes.at(-1);
 const [form,change]=useState({note:last?.note??'',below:last?.below||'',above:last?.above||''});
 const field=(key,label)=><label>{label}<input type="number" min="0" value={form[key]} onChange={e=>change({...form,[key]:e.target.value})}/></label>;
 return <>
  <form className="ql-line" onSubmit={e=>{e.preventDefault();save(observation(profile,form));}}>
   {field('below','Báo khi ≤ (đ)')}{field('above','Báo khi ≥ (đ)')}
   <label>Luận điểm và điều kiện sai<input type="text" maxLength={800} value={form.note} onChange={e=>change({...form,note:e.target.value})}/></label>
   <button className="button primary" type="submit">Lưu luận điểm</button>
  </form>
  {[...notes].reverse().map((r,i)=><p key={i}>{r.day} · {vnd(r.price)} đ · T+ {r.status} · {r.reason} · vùng {band(r.zone)} · mốc sai {vnd(r.stop)} · {r.note}</p>)}
 </>;
}

export default function PersonalDesk({history,index,quotes,book,feeds,settings,demo,onOpen}){
 const mode=demo?'demo':'live',storage='tplus-ledger-v1-'+mode,key='quantlens.personal.1.'+mode;
 const empty={mode,version:1,notes:[],splits:[]};
 const [revision,update]=useState(0),[message,say]=useState(''),[code,select]=useState('');
 useEffect(()=>{
  const f=()=>update(n=>n+1);
  const events=['storage','trade-ledger-saved','holding-saved'];
  events.forEach(e=>window.addEventListener(e,f));
  return ()=>events.forEach(e=>window.removeEventListener(e,f));
 },[]);
 const snapshot=useMemo(()=>{
  try{
   const raw=localStorage.getItem(key);
   const data=raw?readJournal(raw,mode):empty;
   const lot=ledger(localStorage.getItem(storage)??'',book.day);
   const held=(lot.stocks??[]).filter(p=>p.qty>0).map(p=>({...p,verified:demo||feeds[p.symbol]?.priceBasis==='ADJUSTED_OHLC'}));
   const forms=Object.fromEntries(held.map(p=>[p.symbol,JSON.parse(localStorage.getItem([storage,p.symbol,p.opened,'manage1'].join('/'))??'{}')]));
   const splits=Object.fromEntries(data.splits.map(p=>[p.symbol,p]));
   return {data,problem:lot.error,portfolio:held.length?concentration({held,index,quotes,settings,feeds,day:book.day,forms,splits}):null};
  }catch{return {error:'Không đọc được dữ liệu cá nhân. Kiểm tra quyền lưu và dữ liệu trong trình duyệt.'};}
 },[book,revision,feeds,index,quotes,settings,key]);
 if(snapshot.error)return <p role="alert">{snapshot.error}</p>;
 const {data,portfolio,problem}=snapshot;
 const save=(patch,importing=false)=>{
  try{
   const raw=localStorage.getItem(key),prior=raw?readJournal(raw,mode):empty;
   const notes=[...new Map([...prior.notes,...patch.notes??[]].map(r=>[JSON.stringify([r.at,r.symbol,r.revision,r.note,r.below,r.above]),r])).values()].sort((a,b)=>a.at-b.at);
   const all=importing?[...patch.splits,...prior.splits]:[...prior.splits,...patch.splits??[]];
   const splits=[...new Map(all.map(p=>[p.symbol,p])).values()];
   const value=JSON.stringify({...prior,notes,splits});
   readJournal(value,mode);
   localStorage.setItem(key,value);update(n=>n+1);say('Đã lưu tại trình duyệt · '+notes.length+' ghi chú.');
  }catch(e){say('Chưa lưu. '+String(e));}
 };
 const restore=async file=>{
  try{save(readJournal(await file.text(),mode),true);}
  catch{say('Không nhập. Tệp không hợp lệ hoặc khác chế độ.');}
 };
 const download=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download='luan-diem-'+mode+'-'+book.day+'.json';
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 };
 const current=book.profiles.get(code)??book.profiles.values().next().value;
 const warnings=alerts(book,data.notes),near=nearPlans(book);
 const urgent=portfolio?.rows.filter(p=>['BÁN','CHỐT MỘT PHẦN','CẦN KHAI SL'].includes(p.action))??[];
 return <section className="ov-card ql-lab" aria-label="Ưu tiên cá nhân">
  <h2>{demo?'Demo · ':''}Cần xem trước · {book.day}</h2>
  {problem&&<p role="alert">{problem}</p>}
  {urgent.map(p=><p key={p.symbol}><button onClick={()=>onOpen(p.symbol)}>{p.symbol}</button> · vị thế đang giữ · {p.action}</p>)}
  {warnings.map(({row,changes})=><p key={row.symbol}><button onClick={()=>onOpen(row.symbol)}>{row.symbol}</button> · {changes.join(' · ')} · {row.note}</p>)}
  {!urgent.length&&!warnings.length&&<p>{data.notes.length?'Chưa có thay đổi trên các mã đã ghi và có trong rổ.':'Lưu luận điểm và mốc giá để theo dõi khi mở lại Tổng quan.'}</p>}
  <Priorities {...{book,near,onOpen}}/>
  <Coach {...{book,portfolio,quotes,settings,storage,index,history,mode,revision,problem}}/>
  {portfolio&&<Portfolio report={portfolio} save={split=>save({splits:[split]})}/>}
  <details><summary>Còn đúng một điều kiện T+ · {near.length} mã {near.slice(0,5).map(p=>p.symbol).join(' ')}</summary>
    <p>Chỉ theo dõi, chưa có quyền mua.</p>
    {near.map(p=><p key={p.symbol}><button onClick={()=>onOpen(p.symbol)}>{p.symbol}</button> · cách vùng {fmt(Math.abs(p.gap))} · {p.why} · {p.next}</p>)}</details>
  <Rotation {...{index,quotes,onOpen}}/>
  <details><summary>Nhật ký và cảnh báo giá · {data.notes.length} ghi chú</summary>
   <p>Chỉ kiểm tra khi mở Tổng quan với phiên đã chốt. Lưu mốc trống để ngừng cảnh báo giá. Bản cũ được giữ nguyên.</p>
   <p>Đã lưu · {[...new Set(data.notes.map(r=>r.symbol))].map(s=><button type="button" key={s} disabled={!book.profiles.has(s)} onClick={()=>select(s)}>{s}</button>)}</p>
   <label>Mã theo dõi <select value={current?.symbol} onChange={e=>select(e.target.value)}>{[...book.profiles.keys()].sort().map(s=><option key={s}>{s}</option>)}</select></label>
   {current&&<Note key={current.symbol+revision} profile={current} notes={data.notes.filter(r=>r.symbol===current.symbol)} save={r=>save({notes:[r]})}/>}
   <button onClick={download}>Xuất nhật ký và phân bổ</button>{' '}
   <label>Nhập lại JSON <input type="file" accept=".json" onChange={e=>{const f=e.target.files?.[0];if(f)void restore(f);e.target.value='';}}/></label>
  </details>
  {message&&<p role="status">{message}</p>}
  {!demo&&<Attribution feeds={feeds}/>}
 </section>;
}
