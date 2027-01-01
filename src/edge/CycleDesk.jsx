import {useState,useMemo,useEffect,useRef} from 'react';
import {overviewMarket} from '../overview/market';
import {verifiedQuotes} from '../overview/vault.mjs';
import {REGIMES} from '../overview/regime-lab';
import {fingerprint} from '../decision/snapshot';
import {isStaleSession} from '../quant/dates';
import {sessionClose} from '../session-clock.mjs';
import {updateRecord} from '../hold/storage.mjs';
import {qualityFacts} from './quality-timing.mjs';
import {durations} from './phase-leaders.mjs';
import {pct,tone,rules} from './RadarStudy.jsx';
import {connect,retain,prior,longWindows} from './cycle-watch.mjs';
import {summarizeTurns} from './cycle.mjs';
import './cycle.css';

const phases=Object.entries(REGIMES);
const number=x=>x?.toLocaleString('vi-VN')??'—';
const percent=x=>Number.isFinite(x)?x.toFixed(1)+'%':'—';
function useStudy(input,h){
 const [job,set]=useState({});
 useEffect(()=>{
  if(!input)return;
  const worker=new Worker(new URL('./cycle.worker.js',import.meta.url),{type:'module'});
  worker.onerror=()=>set({input,h,error:'Không mở được bộ tính chu kỳ.'});
  worker.onmessage=({data})=>{set({input,h,...data});worker.terminate();};
  worker.postMessage({input,h});
  return ()=>worker.terminate();
 },[input,h]);
 return job.input===input&&job.h===h?job:{};
}

function Turns({input,initial,openChart}){
 const [h,hold]=useState(initial.h),[to,target]=useState(initial.state),[from,source]=useState('');
 const [via,path]=useState(false),[group,filter]=useState(initial.symbol?'':null),[query,search]=useState(initial.symbol??'');
 const stock=group!==null;
 const {events,error}=useStudy(input,h);
 const {basket,total,stocks,sectors}=useMemo(()=>summarizeTurns(events??[],from,to,via),[events,from,to,via]);
 const rows=(stock?stocks:sectors).filter(r=>(!group||r.industry===group)&&r.name.toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi')));
 const route=(a,b,along)=>{target(b);source(a);path(along);filter(null);search('');};
 return <>
 <div className="cy-fields">
  <label>Từ pha<select value={from} onChange={e=>route(e.target.value,to,false)}>
   <option value="">Mọi pha trước</option>
   {phases.map(([id,name])=><option key={id} value={id} disabled={id===to}>{name}</option>)}
  </select></label>
  <label>Đến pha<select value={to} onChange={e=>route(from===e.target.value?'':from,e.target.value,via&&from!==e.target.value)}>
   {phases.map(([id,name])=><option key={id} value={id}>{name}</option>)}
  </select></label>
  <label>Thời gian giữ<select value={h} onChange={e=>hold(+e.target.value)}>
   {longWindows.map(k=><option key={k} value={k}>{k} phiên · {durations[k]}</option>)}
  </select></label>
  <label><input type="checkbox" disabled={!from.startsWith('STRONG_')} checked={via} onChange={e=>path(e.target.checked)}/> Qua pha trung gian</label>
 </div>
 <div className="cy-fields">
  <button onClick={()=>route('STRONG_BEAR','BULL',true)}>Bear mạnh → Bull</button>
  <button onClick={()=>route('STRONG_BULL','NEUTRAL',true)}>Bull mạnh → Trung tính</button>
  <button onClick={()=>route('STRONG_BULL','STRONG_BEAR',true)}>Bull mạnh → Bear mạnh</button>
 </div>
 <p>{via?'Lần đầu tới đích kể từ pha cực gần nhất, có thể đi qua các pha khác.':'Chỉ tính ngày chuyển trực tiếp sang pha đích.'} Mua mở cửa phiên sau xác nhận. So trên cùng mã và ngày mua. {events&&<>Có {total} lần chuyển, {basket?.n??0} lần có đủ kết quả.</>}</p>
 {error?<p role="alert">{error}</p>:!events?<p role="status">Đang so cách thoát…</p>:!basket?<p>Chưa có lần chuyển đủ lịch sử và khớp đủ các cách bán. Thử chọn mọi pha trước hoặc rút ngắn kỳ giữ.</p>:<>
 <div className="cy-metrics">
  {[['Giữ '+h+' phiên',basket.net,'So VNINDEX '+pct(basket.excess,' đpt')],['T+10 · SL 2 ATR',basket.fast,'Giữ TB '+basket.fastDays.toFixed(1)+' phiên'],
   ['Thoát khi đổi pha',basket.change,'Bất kỳ hướng nào'],['Thoát khi yếu đi',basket.weak,'Giữ TB '+basket.weakDays.toFixed(1)+' phiên'],
   ['Giảm bất lợi TB',basket.mae,basket.separate+' kỳ tách rời']].map(([label,x,text])=><div key={label}>{label}<b className={tone(x)}>{pct(x)}</b><small>{text}</small></div>)}
 </div>
 <p>Toàn rổ, bình quân từng lần đổi pha. {basket.separate<5&&<strong>Dưới 5 kỳ tách rời. </strong>}T+ chỉ giao dịch một lượt, chưa tái đầu tư sau khi bán. Lợi nhuận dài hạn có thể lớn hơn do giữ lâu hơn.</p>
 <div className="cy-fields">
  <button aria-pressed={!stock} onClick={()=>{filter(null);search('');}}>Theo ngành</button>
  <button aria-pressed={stock&&!group} onClick={()=>{filter('');search('');}}>Mọi mã</button>
  {group&&<b>{group}</b>}
  <input aria-label="Lọc bảng đổi pha" placeholder={stock?'Tìm mã…':'Tìm ngành…'} value={query} onChange={e=>search(e.target.value)}/>
  <span>{rows.length} {stock?'mã':'ngành'} · ưu tiên đủ 5 kỳ tách rời, sau đó xếp theo ròng</span>
 </div>
 <div className="cy-scroll"><table aria-label="Thoát sau khi đổi pha"><thead><tr>
  <th>{stock?'Mã':'Ngành'} · mở ngày</th><th>Lần / tách rời</th><th>Kỳ lãi</th><th>Giữ {h}</th>
  <th>So VNINDEX</th><th>T+10</th><th>Đổi pha</th><th>Yếu đi</th><th>Giảm bất lợi</th><th>Bỏ lần tốt nhất</th>
 </tr></thead><tbody>{[basket,...rows].map(r=><tr key={r.name}>
  <td>{r===basket?<b>{r.name}</b>:stock?openChart(r.name):<button onClick={()=>{filter(r.name);search('');}}>{r.name}</button>}
   <details><summary>{r.industry||'Xem từng lần'}</summary>
   {r.rows.map(t=><small key={t.day}>{t.day} · {t.members} mã · {pct(t.net)} · T+ {pct(t.fast)} · yếu {pct(t.weak)}</small>)}</details>
  </td>
  <td className={r.separate<5?'cy-warn':''}>{r.n} / {r.separate}</td><td>{percent(r.prob)}</td>
  {['net','excess','fast','change','weak','mae','without'].map(k=><td key={k} className={tone(r[k])}>{pct(r[k],k==='excess'?' đpt':'%')}</td>)}
 </tr>)}</tbody></table></div></>}
 <details><summary>Quy tắc thoát, chi phí và giới hạn</summary>
 <p>VNINDEX và độ rộng cùng xác định pha. Bán từ mở cửa T+3, hoãn khi khóa sàn. Yếu đi là hạ bậc, trừ Bull mạnh về Bull. Đổi pha và yếu đi đều bán mở cửa sau xác nhận, chậm nhất theo hạn giữ nếu bán được. Chỉ nhánh T+10 dùng SL 2 ATR.</p>
 <p>Giảm bất lợi là bình quân mức giảm sâu nhất từ giá mở mua tới trước khi bán cuối kỳ, gồm giá mở bán. Ngành cần 3 mã khớp cùng ngày. Chia đều theo mã rồi theo lần chuyển. Có phí, thuế và trượt giá. Kỳ tách rời đếm từ cũ đến mới, bỏ lượt khi kỳ trước chưa thoát.</p>
 <p>Đây là thống kê mô tả trên rổ và ngành hiện tại. Các kỳ có thể trùng nhau, thiếu dữ liệu hoặc chưa tới hạn. Bảng chưa kiểm định riêng từng tín hiệu và không tự đổi lệnh.</p>
 </details></>;
}

function Matching({rows,openChart,before,live,onCompare}){
 const [view,set]=useState('all'),[query,search]=useState('');
 const filters={all:['Tất cả',()=>true],fresh:['Mới khớp',r=>r.fresh&&!r.risk],ticket:['Khớp vé',r=>r.ticket],
  review:['Cần xem lại',r=>r.risk||!r.matches.length]};
 const selected=rows.filter(r=>filters[view][1](r)&&r.symbol.includes(query.trim().toUpperCase()));
 return <>
 <p>Đối chiếu mã, ngành, pha và kỳ giữ với {before?'bản lưu '+before.day:'phiên liền trước'}. Cần còn qua lọc, đủ giá, thanh khoản, có tín hiệu và không có cảnh báo. Kiểm tra riêng chất lượng tích sản và vé T+.</p>
 <div className="cy-fields">
  {Object.entries(filters).map(([k,[label,test]])=><button key={k} aria-pressed={view===k} onClick={()=>set(k)}>{label} · {rows.filter(test).length}</button>)}
  <input aria-label="Tra mã trong đối chiếu" placeholder="Tìm mã…" value={query} onChange={e=>search(e.target.value)}/>
 </div>
 {!selected.length?<p>Chưa có mã khớp bộ lọc. Có thể xem kết quả lịch sử ở bảng đổi pha.</p>:
 <div className="cy-scroll"><table aria-label="Đối chiếu giữ dài và Scanner"><thead><tr><th>Mã · ngành</th><th>Kỳ giữ qua lọc</th><th>Tín hiệu phiên chốt</th><th>Tích sản</th><th>Đối chiếu T+ Scanner</th></tr></thead>
 <tbody>{selected.map(({symbol,s,matches,past,profile,ticket,confirmed,fresh,risk,quality})=>{
  const plan=profile?.short;
  return <tr key={symbol}>
   <td>{openChart(symbol)}<small>{s?.industry}</small>
    <b className={risk?'cy-warn':confirmed?'good':''}>{!live?'Xem lại':risk?'Rà soát':!matches.length?'Hết điều kiện':fresh?'Mới khớp':confirmed?'Còn khớp':'Theo dõi'}</b>
   </td>
   <td>{matches.map(m=><details key={m.h}><summary>{m.h} phiên · {pct(m.net)} {m.confirmed?'✓':''}</summary>
    <small>{percent(m.prob)} kỳ lãi · hơn VNINDEX {pct(m.excess,' đpt')} · bỏ đợt tốt nhất {pct(m.without)}</small>
    <small>{m.n} kỳ tách rời · {pct(m.separate)} · {m.leader?'Ngành đạt':'Ngành chưa đạt'}</small>
    <small>{m.old?'Bản trước '+pct(m.old.net):'Chưa khớp bản trước'}</small>
    <button onClick={()=>onCompare(m.h,symbol)}>So cách bán · {m.h} phiên</button>
   </details>)}{!!past.length&&<small>Phiên trước · {past.join(' / ')}</small>}</td>
   <td>{risk&&<b className="cy-warn">{risk}</b>}<small>{s?.latest.ids.map(id=>rules[id]?.label??id).join(' · ')||'Chưa có tín hiệu vào'}</small></td>
   <td>{quality?.rank===3?<b className="good">Khớp tích sản</b>:quality?.rank===2?'Chờ điểm vào':'Chưa xác nhận'}<small>{quality?.reason}</small></td>
   <td>{ticket?<b className="good">{profile.decision.finalStatus==='PROBE'?'Vé thăm dò':'Vé mua T+'}</b>:!profile?'Chưa đối chiếu':profile.decision.finalTicket?'Kiểm tra vé riêng':'Chưa có vé'}
    {ticket&&<small>Vùng {number(plan.zone.low)} – {number(plan.zone.high)} · SL {number(plan.stop)} · TP1 {number(plan.target)}</small>}
    <small>{plan?.next||profile?.decision.reason}</small></td>
  </tr>;
 })}</tbody></table></div>}
 <p>✓ Cùng kỳ đạt ở bản trước. Mới khớp khi có tín hiệu mới so với nhóm đã qua lọc phiên liền trước. Ròng theo pha tính mọi ngày đủ điều kiện, chưa đo riêng quy tắc đang báo. Chỉ Scanner cấp vé, giữ nguyên SL và thời hạn vé T+. Rà soát là lời nhắc nếu đang giữ.</p>
 </>;
}

export default function CycleDesk({feeds,scope,membership,settings,demo,research,ready,onOpen}){
 const input=useMemo(()=>{
  const {quotes:raw,benchmark:index}=overviewMarket(feeds,scope,membership,demo);
  const quotes=demo?raw:verifiedQuotes(raw,feeds).included;
  return index.length>=205&&quotes.length?{index,quotes,settings,demo}:null;
 },[feeds,scope,membership,settings,demo]);
 const {now,since,from,via,previous,stocks,error}=useStudy(input);
 const [stored,record]=useState({}),[view,set]=useState(''),[initial,change]=useState({});
 const ref=useRef(null);
 const live=!!now&&!demo&&!research.report?.provisional&&!isStaleSession(input.index.at(-1).time)&&Date.now()>=sessionClose(now.day);
 useEffect(()=>{
  if(!live)return;
  let current=true;
  const key='cycle:1:'+fingerprint([[...scope].sort(),settings]);
  updateRecord(key,old=>retain(old,now)).then(history=>{
   if(current)record({now,before:prior(history,now.day,previous),saved:history.some(p=>p.day===now.day)});
  }).catch(()=>{if(current)record({now,saved:false});});
  return ()=>{current=false;};
 },[now,previous,live,scope,settings]);
 const before=live&&stored.now===now&&stored.saved?stored.before:null;
 const facts=useMemo(()=>live&&research.scope===research.hydrated?
  qualityFacts(input.quotes,research.companies,feeds,now.day):null,
  [live,research.scope,research.hydrated,research.companies,input,feeds,now]);
 const rows=useMemo(()=>now?connect({now,before,stocks,settings,book:live?research.report?.investment:null,facts}):[],
  [now,before,stocks,settings,live,research.report,facts]);
 function compare(h,state,symbol){
  change({h:Math.max(60,h),state,symbol});set('turns');
  ref.current?.scrollIntoView({block:'start'});
 }
 useEffect(()=>{
  const show=e=>compare(e.detail.h,e.detail.state);
  window.addEventListener('ql-cycle',show);
  return ()=>window.removeEventListener('ql-cycle',show);
 },[]);
 if(!input)return null;
 const openChart=symbol=>ready.has(symbol)?<button onClick={()=>onOpen(symbol)}>{symbol}</button>:<b>{symbol}</b>;
 const top=rows.filter(r=>r.matches.length&&!r.risk).slice(0,5);
 const review=rows.filter(r=>r.risk||!r.matches.length).length;
 return <section ref={ref} className="cy-desk" aria-label="Chu kỳ và kế hoạch giữ">
 <div className="cy-line">
  <div><b>Chu kỳ và kế hoạch giữ</b>
   <small>{now?<>{now.day} · {from&&REGIMES[from]+' → '}{REGIMES[now.current]} từ {since}{via&&via!==from?' · Sau '+REGIMES[via]:''}</>:error||'Đang đối chiếu các kỳ giữ…'}</small>
  </div>
  {now&&<div className="cy-brief">
   <b>{top.map(r=>r.symbol).join(' · ')||'Chưa có mã qua lọc và đang báo'}</b>
   <small>{!live?demo?'Demo · không lưu':'Dữ liệu cũ hoặc tạm tính · chỉ xem':stored.now!==now?'Đang lưu…':!stored.saved?'Chưa lưu được · chỉ xem':!before?'Đã lưu · chờ phiên kế':rows.filter(r=>r.fresh&&!r.risk).length+' mới khớp · '+rows.filter(r=>r.ticket).length+' khớp vé · '+review+' cần xem lại'}</small>
  </div>}
  <button aria-expanded={view==='match'} disabled={!now} onClick={()=>set(view==='match'?'':'match')}>Đối chiếu tín hiệu</button>
  <button aria-expanded={view==='turns'} onClick={()=>view==='turns'?set(''):compare(60,now?.current??'STRONG_BULL')}>Đổi pha và cách thoát</button>
 </div>
 {view==='match'&&now&&<Matching {...{rows,openChart,before,live}} onCompare={(h,symbol)=>compare(h,now.current,symbol)}/>}
 {view==='turns'&&<Turns key={initial.h+initial.state} {...{input,initial,openChart}}/>}
 </section>;
}
