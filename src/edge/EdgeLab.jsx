import Basket from './Basket.jsx';
import Probe from './Probe';
import {permissions,policies} from './selection.mjs';
import {vnDateFromUnix} from '../quant/dates';
import {useState,useRef,useEffect,useMemo} from 'react';
import {catalog} from './signals.mjs';
import {savedUniverse} from '../overview/family-history';
import {REGIMES} from '../overview/regime-lab';
import {entries,exits} from './replay.mjs';
import {publish,sortRows,fmt} from './fit-store.mjs';
import './lab.css';

const labels=Object.fromEntries(catalog.map(r=>[r.id,r.label]));
const num=x=>fmt(x,'');
function Breakdown({r}){
 return <div>
  <p>{r.signals} tín hiệu · {r.miss} bỏ mua · {r.pending} chờ · SL bị xuyên trước khi bán được {fmt(r.breach==null?null:100*r.breach)}</p>
  <p>Cùng chuẩn mở phiên sau, 2 ATR, 10 phiên · {fmt(r.base.net)} ({r.base.n} lệnh) · cấu hình chọn {fmt(r.full.net)} ({r.full.n} lệnh) · R {num(r.full.r)} · thắng {fmt(r.full.win)} · hệ số lợi nhuận {num(r.full.pf)} · sụt vốn {fmt(r.full.dd)}</p>
  <p>Bất lợi / thuận lợi TB {fmt(r.mae)} / {fmt(r.mfe)} · thuận lợi khi đã có thể bán {fmt(r.real)}. {Object.entries(r.reasons).map(([k,v])=>k+' × '+v).join(' · ')}</p>
  <p>Phản ứng độc lập sau tín hiệu · ròng / hơn VNINDEX</p>
  <div className="ql-metrics">{r.forward.map(f=><span key={f.h}>{f.h} phiên · {f.n} mẫu<b>{fmt(f.net)} / {fmt(f.excess)}</b></span>)}</div>
  <p>Ba lượt cuốn chiếu · trước → ngoài mẫu</p>
  <div className="ql-metrics">{r.folds.map((f,i)=><span key={i}>Đoạn {i+1}<b>{fmt(f.train)} ({f.size}) → {fmt(f.net)} ({f.n})</b></span>)}</div>
  <p>Ngoài mẫu · {r.blocks} cụm · biên dưới {fmt(r.lower)} · nhân đôi chi phí {fmt(r.heavy)} · vào mở phiên thứ 2 {fmt(r.late)} · bỏ lệnh tốt nhất {fmt(r.trimmed)} · gần nhất {fmt(r.recent)}</p>
  <p>{r.peers} mã cùng ngành khác · TB {fmt(r.peer)} · sau điều chỉnh {fmt(r.adjusted)}.</p>
  {r.today&&<p><strong>Tín hiệu nghiên cứu phiên cuối</strong> · {r.plan?'Giá giả định '+num(r.plan.entry)+' · SL '+num(r.plan.stop)+' · TP '+num(r.plan.target):'Thiếu biên giá hợp lệ'}</p>}
 </div>;
}

export default function EdgeLab({index,quotes,history,feeds,demo,settings,parent,onOpen}){
 const [view,setView]=useState('one');
 const [cfg,change]=useState({entry:'OPEN',exit:'BASE',duration:10,regime:'',industry:'',pit:false});
 const [state,set]=useState({}),[code,select]=useState(''),[filter,find]=useState(''),[fired,show]=useState(false);
 const ref=useRef(null);
 const pit=useMemo(()=>cfg.pit?savedUniverse(index,history,feeds,demo):null,[cfg.pit,index,history,feeds,demo]);
 useEffect(()=>{set({});return ()=>{ref.current?.terminate();ref.current=null;};},[index,quotes,parent,pit,settings]);
 const run=()=>{
  const worker=new Worker(new URL('./edge.worker.js',import.meta.url),{type:'module'});
  const finish=s=>{worker.terminate();ref.current=null;set(s);};
  ref.current=worker;set({progress:{done:0,total:'…',reused:0}});
  worker.onmessage=({data})=>{
   if(worker!==ref.current)return;
   if(data.progress){set(data);return;}
   finish(data);
   if(data.result)void publish(data.result,parent,labels);
  };
  worker.onerror=()=>finish({error:'Không chạy được mô phỏng. Thử lại với một ngành.'});
  const gates=cfg.restricted?permissions(index,history,demo):null;
  const sample=gates?pit.quotes.map(q=>({...q,allowed:q.sessions.map(b=>gates.get(vnDateFromUnix(b.time))?.has(q.symbol)??false)})):pit?.quotes??quotes;
  worker.postMessage({index,quotes:sample,settings,demo,config:cfg});
 };
 const {progress,result,error}=state;
 const picker=(k,title,values)=><label>{title}<select value={cfg[k]} onChange={e=>{set({});change({...cfg,[k]:k==='duration'?Number(e.target.value):e.target.value});}}>
   {Object.entries(values).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>;
 const industries=[...new Set(quotes.map(q=>q.industry).filter(Boolean))].sort();
 const people=result?.people??[],p=people.find(r=>r.symbol===code)??people[0];
 const match=r=>catalog.some(m=>m.id===filter)?r.id===filter:(r.id+' '+labels[r.id]+' '+(r.role??'')).toLowerCase().includes(filter.toLowerCase());
 const rows=p?.rows.filter(r=>(!fired||r.today)&&match(r)).sort(sortRows)??[];
 const download=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(result)],{type:'application/json'}));
  a.download='chien-thuat-'+result.day+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 };
 return <section className="ov-card ql-lab" aria-label="Ma trận chiến thuật">
  <h2>Chiến thuật theo mã và ngành</h2>
  <p>{catalog.length} quy tắc · {demo?'Dữ liệu demo':cfg.pit?'Rổ đã chốt từng ngày, thiếu phân ngành lịch sử':'Rổ hiện tại và ngành hiện tại, có thiên lệch sống sót'}. Chỉ mô phỏng, không mở quyền mua.</p>
  <fieldset disabled={!!progress} className="ql-line">
   {picker('entry','Mua',entries)}{picker('exit','Bán',exits)}{picker('duration','Giữ tối đa',{5:'5 phiên',10:'10 phiên',20:'20 phiên',60:'60 phiên'})}
   {picker('regime','Thị trường',{'':'Mọi chế độ',...REGIMES})}
   {!cfg.pit&&picker('industry','Phạm vi',{'':'Mọi ngành',...Object.fromEntries(industries.map(s=>[s,s]))})}
   <label><input type="checkbox" checked={cfg.pit} onChange={e=>{set({});change({...cfg,pit:e.target.checked,industry:'',restricted:false});}}/> Theo rổ đã lưu {pit&&'· '+pit.days+' phiên'}</label>
   {cfg.pit&&<label><input type="checkbox" checked={!!cfg.restricted} onChange={e=>{set({});change({...cfg,restricted:e.target.checked});}}/> Chỉ phiên có vé mua hoặc thăm dò đã lưu</label>}
   <button className="button primary" disabled={!index.length||!(pit?.quotes??quotes).length} onClick={run}>Kiểm định chiến thuật</button>
  </fieldset>
  {progress&&<p role="status">{progress.done}/{progress.total} mã · dùng lại {progress.reused} <button onClick={()=>{ref.current?.terminate();ref.current=null;set({});}}>Dừng tính</button></p>}
  {error&&<p role="alert">{error}</p>}
  <details><summary>Giả định, cách hạ hạng và giới hạn</summary>
   <p>Nhãn thị trường từ toàn rổ. Tín hiệu cần nến đã chốt và chế độ xác định. Mua ở phiên sau, bỏ trần, lùi bán khi sàn. SL sớm nhất mở T+3, ưu tiên SL nếu chạm cả hai. Cấu hình thời gian dùng 2 ATR làm đơn vị R. Nến ngày điều chỉnh chỉ xấp xỉ giá khớp. Giá mô phỏng cho phiên tới dựa trên giá đóng hoặc đỉnh cộng một bước.</p>
   <p>Phản ứng từng tín hiệu cho phép chồng nhau. Lệnh cùng mã và quy tắc phải đóng trước tín hiệu mới. Ba đoạn kiểm tra nằm ở nửa sau lịch chỉ số, loại lệnh vượt biên. Mẫu ít kéo về TB ngành trừ chính mã đó với trọng số 30 lệnh, thiếu hai mã khác thì kéo về 0.</p>
   <p>Ít hơn 8 lệnh ngoài mẫu hoặc 4 cụm thì thiếu mẫu. Lãi ròng hoặc vượt chỉ số không dương thì loại. Bổ trợ cần 20 lệnh, qua các thử thách chi phí, trễ, bỏ lệnh tốt nhất, gần đây và 2 đoạn ổn định. Chính cần 30 lệnh và biên dưới dương theo cụm 20 phiên đã phạt số phép thử. Chỉ là sàng lọc, việc thử lại nhiều cấu hình làm tăng nguy cơ chọn nhầm.</p>
  </details>
  {result&&<>
   <p role="status">{people.length} mã đã tính · {result.day} · {REGIMES[result.current]??'Chưa rõ chế độ'} · {result.trials} phép so sánh dự phòng. <button onClick={download}>Xuất kết quả JSON</button></p>
   {!!result.failed.length&&<p role="alert">Mã lỗi · {result.failed.join(', ')}</p>}
   {p&&<Basket {...{people,view,setView}} pick={(symbol,id)=>{select(symbol);find(id);show(false);setView('one');}}/>}
   {p&&view==='one'&&<>
   <div className="ql-line"><label>Hồ sơ mã<select value={p.symbol} onChange={e=>select(e.target.value)}>{people.map(x=><option key={x.symbol}>{x.symbol}</option>)}</select></label>
    <label>Lọc phương pháp hoặc vai trò<input value={filter} onChange={e=>find(e.target.value)}/></label>
    <label><input type="checkbox" checked={fired} onChange={e=>show(e.target.checked)}/> Có tín hiệu hôm nay</label>
    <button onClick={()=>onOpen(p.symbol)}>Mở {p.symbol}</button></div>
   <Probe key={p.symbol} {...{p,quotes,index,settings,parent,demo,result}}/>
   <details><summary>Đặc tính giá · {p.industry??'Thiếu ngành'} · {p.sample} phiên được xét</summary>
    <div className="ql-metrics">{Object.entries(p.profile).map(([k,v])=><span key={k}>{k}<b>{num(v)}</b></span>)}</div></details>
   <div className="ql-scroll"><table aria-label="Kiểm định theo mã"><thead><tr>{['Phương pháp · mở để xem chi tiết','Vai trò','Tín hiệu','Lệnh ngoài mẫu','Ròng TB','Hơn chỉ số','Sau điều chỉnh','10 lệnh cuối'].map(k=><th key={k}>{k}</th>)}</tr></thead>
    <tbody>{rows.map(r=><tr key={r.id}><td><details><summary>{r.today?'● ':''}{labels[r.id]} · {r.id}</summary><Breakdown r={r}/></details></td>
     <td>{r.role}</td><td>{r.signals}</td><td>{r.n}</td><td>{fmt(r.net)}</td><td>{fmt(r.excess)}</td><td>{fmt(r.adjusted)}</td><td>{fmt(r.recent)}</td></tr>)}</tbody></table></div>
   {!rows.length&&<p>Không có tín hiệu khớp bộ lọc.</p>}
   <details><summary>Chọn trước rồi kiểm tra · phương pháp chung, ngành và từng mã</summary>
    <p>Chốt lựa chọn ở đầu mỗi đoạn bằng các lệnh đã đóng trước đó. Mỗi mã được cấp riêng {result.capital.toLocaleString('vi-VN')} đ đầu đoạn, cùng giới hạn vốn và rủi ro, lô 100. Mã không được chọn giữ tiền mặt. Lợi suất là trung bình tài khoản độc lập, không phải lãi mỗi lệnh. Chỉ mở lệnh còn đủ thời gian theo kế hoạch.</p>
    <p>Chọn chung cần 30 lệnh trên ít nhất 2 mã, dương sau phí, hơn VNINDEX và qua chi phí gấp đôi. Với ngành, loại chính mã đó. Với từng mã, cần 8 lệnh, bỏ lệnh tốt nhất vẫn dương và kéo về ngành. Mọi vé đã lưu dùng cùng cách khớp đang thử, không tái hiện mức SL/TP riêng từng vé.</p>
    {!result.test.length?<p>Không thể so sánh khi có mã lỗi hoặc thiếu lịch.</p>:
     <div className="ql-scroll"><table aria-label="So sánh cách chọn chiến thuật"><thead><tr>{['Kỳ kiểm tra','Cách chọn','Mã có phương pháp','Lệnh','Thiếu vốn','Lợi suất TB','Lựa chọn cho '+p.symbol].map(k=><th key={k}>{k}</th>)}</tr></thead>
      <tbody>{result.test.map(f=>f.summary.map(s=>{
       const choice=f.selections.find(t=>t.symbol===p.symbol).policies[s.key];
       return <tr key={f.from+s.key}><td>{f.from} → {f.to}</td><td>{policies[s.key]}</td><td>{s.selected}/{people.length}</td><td>{s.n}</td><td>{s.skipped}</td>
        <td>{s.missing?'Thiếu kết quả '+s.missing+' mã':fmt(s.net)}</td><td>{choice.id?choice.id+' · '+fmt(choice.net):'Giữ tiền'}</td></tr>;
      }))}</tbody></table></div>}
   </details>
   <details><summary>Toàn ngành · ngoài mẫu theo phương pháp</summary>
    <div className="ql-scroll"><table><thead><tr><th>Ngành</th><th>Quy tắc</th><th>Mã</th><th>Lệnh</th><th>Ròng TB</th><th>Mã lãi</th></tr></thead>
    <tbody>{result.sectors.filter(match).sort((a,b)=>b.n-a.n).map(r=><tr key={r.industry+r.id}><td>{r.industry}</td><td>{labels[r.id]}</td><td>{r.count}</td><td>{r.n}</td><td>{fmt(r.net)}</td><td>{fmt(r.breadth)}</td></tr>)}</tbody></table></div>
    {!result.sectors.length&&<p>Chưa có lệnh ngoài mẫu kèm ngành.</p>}</details>
   </>}
  </>}
 </section>;
}
