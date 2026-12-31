import {useState,useMemo,useEffect} from 'react';
import {sectorFacts} from '../capital/automatic.mjs';
import {REGIMES} from '../overview/regime-lab';
import {verifiedQuotes} from '../overview/vault.mjs';
import {methods} from './radar-rules.mjs';
import {matches,leads} from './radar-view.mjs';
import './lab.css';
import './radar.css';

const rules=Object.fromEntries(methods.map(m=>[m.id,m]));
const families=[...new Set(methods.map(r=>r.family))];
const phases=Object.keys(REGIMES);
const money=n=>Number.isFinite(n)?Math.round(n).toLocaleString('vi-VN'):'—';
const pct=(n,unit='%')=>Number.isFinite(n)?(n>0?'+':'')+n.toFixed(2)+unit:'—';
const tone=n=>n>0?'good':n<0?'bad':'';
function Scanner({profile}){
 const plan=profile?.short;
 if(!profile)return <>Chưa có hồ sơ khớp phiên</>;
 const status=profile.decision.finalStatus;
 return <>{plan?.tier==='BUY'&&profile.decision.finalTicket?status==='PROBE'?'Thăm dò':'Có vé mua':'Chưa có vé'}
 <small>{plan?'Vùng '+money(plan.zone.low)+' – '+money(plan.zone.high)+' · SL '+money(plan.stop)+' · TP1 '+money(plan.target):status}</small>
 <small>{plan?.next||profile.decision.reason}</small></>;
}

function Study({stock,rows,report,state}){
 const {peer,plan,atr}=stock.latest;
 return <details><summary>{rows.length?rows.length+' quy tắc · Xem lý do':'Xem bối cảnh'}</summary>
 <p>{stock.bars} nến · {peer?<>{peer.n} mã khác cùng ngành · trên MA20 {(peer.breadth*100).toFixed(0)}% · hơn chỉ số 20 phiên {pct(peer.rs,' đpt')}</>:'Chưa đủ 3 mã ngành khác cho độ rộng.'}</p>
 {plan&&stock.latest.ids.length>0&&<p>Mô phỏng từ giá đóng {money(plan.entry)} đ · ATR14 {money(atr)} · SL 2 ATR {money(plan.stop)} · chốt nửa ở 1R {money(plan.target)} rồi bám đỉnh 3 ATR. Tính lại từ giá mở phiên sau khi kiểm định. Đây là kịch bản thử.</p>}
 {rows.map(({id,s,n,peer:other,reasons,pass,picked})=>{
  const rule=rules[id],pool=report.pool?.[state+'|'+id],base=rule.base&&stock.cells[state+'|'+rule.base];
  return <article key={id}><b>{rule.label} · {id}</b> {picked&&' · Được chọn cho đoạn tới'}
   <small>{rule.family} · {rule.note}</small>
   {report.pending?<small>Đang kiểm định…</small>:<>
    <small>{s?<>{s.n} lệnh · {s.blocks} cụm · {s.positive}/{s.folds} đoạn dương · thắng {s.win.toFixed(0)}% · {pct(s.r,'R')} · ròng {pct(s.net)} · hơn VNINDEX {pct(s.excess,' đpt')} · ngành khác {pct(other)} ({n} mã)</>:'Chưa có lệnh ngoài mẫu cùng trạng thái.'}</small>
    <small>Toàn rổ {pct(pool?.net)} · {pool?.count??0} mã · {pool?.blocks??0} cụm · hơn chỉ số {pct(pool?.excess,' đpt')}</small>
    {s&&<small>Gấp đôi chi phí {pct(s.heavy)} · bỏ lệnh tốt nhất {pct(s.trimmed)} · xuyên SL khi chưa bán được {s.breach.toFixed(0)}% · chốt nửa {pct(s.half)}
     {rule.base&&<> · bản gốc {rule.base} {pct(base?.net)} ({base?.n??0} lệnh)</>}</small>}
    <small className={pass?'good':'muted'}>{pass?'Đủ điều kiện theo dõi':reasons.join(' · ')}</small>
   </>}
  </article>;
 })}
 </details>;
}

function Fundamentals({fact}){
 if(!fact)return <small>Chưa có kỳ hợp lệ</small>;
 const roe=Number.isFinite(fact.roe)?fact.roe*100:null;
 const ref=fact.reference.roe;
 return <details><summary>ROE {pct(roe)}</summary>
 <small>{fact.date} · ROE ngành {pct(ref.median==null?null:100*ref.median)} ({ref.n} mã khác)</small>
 <small>LN TTM so cùng kỳ {pct(Number.isFinite(fact.profitGrowth)?fact.profitGrowth*100:null)}</small>
 <small>P/E {pct(fact.pe,'×')} · P/B {pct(fact.pb,'×')} · tính lại từ giá gốc và số liệu cuối quý</small>
 </details>;
}

function Stocks({report,state,mode,ids,industry,query,onOpen,book,ready,facts}){
 const rows=matches(report,state,ids,industry,query,mode);
 const fit=mode==='fit';
 return <>
 <p>{rows.length} mã khớp · {fit?'Xếp theo bằng chứng trong trạng thái đã chọn. Mã có thể chưa phát tín hiệu.':mode==='risk'?'Rà soát vị thế nếu đang giữ. Cảnh báo kỹ thuật độc lập với bộ lọc quy tắc vào.':'Cùng một mã chỉ hiện một dòng. Mở lý do để xem mọi quy tắc cùng báo.'}</p>
 {!rows.length?<p>Không có mã khớp bộ lọc. Thử đổi họ hoặc chuyển sang lịch sử.</p>:
 <div className="radar-scroll"><table aria-label="Đối chiếu tín hiệu theo mã"><thead><tr>
  <th>Mã · giá đóng (đ)</th><th>{fit?'Phương pháp theo mã':'Tín hiệu phiên chốt'}</th><th>Ròng ngoài mẫu</th><th>Ngành trừ mã</th><th>Scanner phiên chốt</th>
 </tr></thead><tbody>{rows.map(({stock,rows:choices})=>{
  const top=choices[0],s=top?.s;
  return <tr key={stock.symbol}>
   <td><button disabled={!ready.has(stock.symbol)} onClick={e=>onOpen(stock.symbol,e.currentTarget)}>{stock.symbol}</button> {money(stock.price)}
    <small>{stock.industry||'Chưa có ngành'}</small>{facts&&<Fundamentals fact={facts[stock.symbol]}/>}</td>
   <td>{top&&<b>{rules[top.id].label}</b>}
    {!!stock.latest.warnings.length&&<small className="risk">{stock.latest.warnings.join(' · ')}</small>}
    {top&&!report.pending&&<small className={top.pass?'good':''}>{top.pass?'Đủ căn cứ theo dõi':top.reasons[0]}{top.picked&&' · Ứng viên kỳ tới'}{top.scope&&' · Qua lọc nhóm '+top.scope}</small>}
    <Study {...{stock,report,state}} rows={choices}/>
   </td>
   <td className={tone(s?.net)}>{pct(s?.net)}<small>{s?s.n+' lệnh · '+pct(s.r,'R'):report.pending?'Đang tính':top?'Thiếu mẫu':'Chưa có tín hiệu vào'}</small></td>
   <td>{pct(top?.peer)}<small>{top?top.n+' mã có lệnh':''}</small></td>
   <td><Scanner profile={book?.profiles.get(stock.symbol)}/></td>
  </tr>;
 })}</tbody></table></div>}
 </>;
}

function Comparison({report,state,ids,industry,query,select}){
 const ticker=query.trim().toUpperCase(),stock=ticker&&report.stocks.find(s=>s.symbol===ticker);
 if(ticker&&!stock)return <p>Nhập chính xác mã trong rổ.</p>;
 const get=(id,phase)=>{
  const key=phase+'|'+id;
  return stock?stock.cells[key]:industry?report.sectors[industry+'|'+key]:report.pool[key];
 };
 const ranked=methods.filter(m=>ids.has(m.id)).map(m=>({...m,v:get(m.id,state)}))
  .sort((a,b)=>Number(!!b.v)-Number(!!a.v)||Number(b.v?.n>=10)-Number(a.v?.n>=10)||(b.v?.net??0)-(a.v?.net??0));
 return <>
  <p>{stock?stock.symbol+' · '+(stock.industry||'thiếu ngành'):(industry||'Toàn rổ')+' · mỗi mã có lệnh có trọng số bằng nhau'}. Sắp theo {REGIMES[state]}, đưa mẫu dưới 10 lệnh xuống cuối. Chọn tiêu đề cột để đổi trạng thái.</p>
  <div className="radar-scroll"><table aria-label="Quy tắc theo năm trạng thái"><thead><tr><th>Quy tắc</th>
   {phases.map(r=><th key={r}><button aria-pressed={state===r} onClick={()=>select(r)}>{REGIMES[r]}{r===report.current?' •':''}</button></th>)}
  </tr></thead><tbody>{ranked.map(m=><tr key={m.id}>
   <td><details><summary>{m.label}</summary>{m.note}<small>{m.id} · {m.family}</small></details></td>
   {phases.map(r=>{
    const t=get(m.id,r);
    return <td key={r} className={state===r?'chosen':''}>{t?<><b className={t.n>=10?tone(t.net):''}>{pct(t.net)}</b>
     <small>{t.n} lệnh · {stock?t.positive+'/'+t.folds+' đoạn dương':t.count+' mã'}</small>
     <small>Hơn chỉ số {pct(t.excess,' đpt')}</small><small>Chốt nửa {pct(t.half)}</small><small>Phí ×2 {pct(t.heavy)}</small></>:'—'}</td>;
   })}
  </tr>)}</tbody></table></div>
 </>;
}

function Industries({report,state,ids,sectors,inspect}){
 return <>
 <p>Quy tắc ròng cao nhất trong nhóm qua lọc. ≥4 mã, ≥15 lệnh, ≥3 cụm 20 phiên, quá nửa mã lãi, hơn VNINDEX, còn dương khi bỏ mã tốt nhất và khi gấp đôi chi phí. Toàn rổ cần 10 mã và 30 lệnh. Bấm ô để xem chi tiết nhóm. Đây là so sánh sau khi biết kết quả.</p>
 <div className="radar-scroll"><table aria-label="Dẫn đầu từng ngành"><thead><tr><th>Ngành</th>{phases.map(k=><th key={k}>{REGIMES[k]}</th>)}</tr></thead>
 <tbody>{['',...sectors].map(name=><tr key={name}><td>{name||'Toàn rổ'}</td>
 {phases.map(k=>{
  const list=leads(report,name,k,ids),best=list[0];
  return <td className={state===k?'chosen':''} key={k}>{best?<><button onClick={()=>inspect(name,k)}>{best.id}</button>
   <small>{pct(best.s.net)} · {best.s.n} lệnh</small>
   <small>{best.s.count} mã · {best.s.blocks} cụm · {list.length} quy tắc đạt</small></>:'—'}</td>;
 })}</tr>)}</tbody></table></div>
 </>;
}

function Selection({report}){
 return <details><summary>Chọn trước rồi mới đo · Kết quả trên cả rổ</summary>
 <p>Mỗi mã và trạng thái chọn tối đa một quy tắc theo ròng quá khứ, cần ≥5 lệnh, ≥3 cụm, còn dương khi bỏ lệnh tốt nhất, tăng gấp đôi chi phí và vượt chỉ số. Nếu không đạt thì bỏ qua. Xem kết quả đoạn kế tiếp từ {report.dates.join(' · ')}. Mỗi lệnh có trọng số bằng nhau.</p>
 <p>Đối chứng theo ngành dùng cùng điều kiện với bảng dẫn đầu, chỉ xét đoạn đã kết thúc. Hai cách chọn có thể khác số lệnh và thời gian tiếp xúc thị trường.</p>
 {[['Theo mã',report.validation],['Theo ngành',report.sectorTest]].map(([title,rows])=><div key={title}><strong>{title}</strong><div className="ql-metrics">{phases.map(r=>{
  const picks=rows.filter(v=>v.state===r),trades=picks.filter(v=>v.s),n=trades.reduce((s,v)=>s+v.s.n,0);
  const value=k=>n?trades.reduce((s,v)=>s+v.s[k]*v.s.n,0)/n:null;
  return <span key={r}>{REGIMES[r]}<b className={tone(value('net'))}>{pct(value('net'))} · {n} lệnh</b>
    {trades.length}/{picks.length} lượt chọn có lệnh<br/>So chỉ số {pct(value('excess'),' đpt')}<br/>Chốt nửa {pct(value('half'))}</span>;
 })}</div></div>)}</details>;
}

function Board({report,book,ready,onOpen,facts}){
 const [mode,tab]=useState('live'),[state,select]=useState(report.current),[industry,group]=useState(''),[family,set]=useState(''),[query,search]=useState(''),[rule,filter]=useState('');
 const live=['live','risk'].includes(mode);
 const rows=report.stocks,triggered=rows.filter(s=>s.latest.ids.length);
 const sectors=[...new Set(rows.map(s=>s.industry).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'vi'));
 const ids=new Set(methods.filter(r=>(!family||r.family===family)&&(!rule||r.id===rule)).map(r=>r.id));
 const basic={report,industry,ids,query,state:live?report.current:state};
 return <>
 <div className="ql-metrics">
  <span>Phiên · {report.day}<b>{REGIMES[report.current]}</b></span>
  <span>Có tín hiệu vào<b>{triggered.length} / {rows.length} mã</b></span>
  <span>Cần rà soát nếu giữ<b>{rows.filter(s=>s.latest.warnings.length).length} mã</b></span>
  <span>Khớp vé Scanner trong nhóm báo vào<b>{book?triggered.filter(s=>book.profiles.get(s.symbol)?.short?.tier==='BUY').length+' mã':'Chưa đối chiếu'}</b></span>
 </div>
 <div className="hz-switch">{Object.entries({live:'Tín hiệu vào',risk:'Cảnh báo vị thế',fit:'Lịch sử từng mã',compare:'So mã, ngành và thị trường',sectors:'Dẫn đầu từng ngành'}).map(([k,label])=>
  <button key={k} aria-pressed={mode===k} disabled={report.pending&&['fit','compare','sectors'].includes(k)} onClick={()=>{if(k==='compare'&&query.trim())group('');tab(k);}}>{label}</button>)}</div>
 <div className="ql-line">
  {!live&&<label>Trạng thái<select value={state} onChange={e=>select(e.target.value)}>{phases.map(k=><option key={k} value={k}>{REGIMES[k]}</option>)}</select></label>}
  {mode!=='sectors'&&<label>Ngành<select value={industry} onChange={e=>{group(e.target.value);search('');}}><option value="">Toàn rổ</option>{sectors.map(s=><option key={s}>{s}</option>)}</select></label>}
  <label>Họ tín hiệu<select value={family} onChange={e=>{set(e.target.value);filter('');}}><option value="">Tất cả các họ</option>{families.map(f=><option key={f}>{f}</option>)}</select></label>
  <label>Quy tắc vào<select value={rule} onChange={e=>filter(e.target.value)}><option value="">Tất cả quy tắc</option>{methods.filter(r=>!family||r.family===family).map(m=><option key={m.id} value={m.id}>{m.id} · {m.label}</option>)}</select></label>
  {mode!=='sectors'&&<label>Mã cổ phiếu<input placeholder="Ví dụ ACB" value={query} onChange={e=>{search(e.target.value);if(mode==='compare')group('');}}/></label>}
 </div>
 {mode==='sectors'?<Industries {...{sectors,ids,state,report}} inspect={(name,k)=>{group(name);select(k);search('');tab('compare');}}/>:
 mode==='compare'?<Comparison {...basic} select={select}/>:<Stocks {...basic} {...{mode,book,ready,onOpen,facts}}/>}
 {!report.pending&&<Selection report={report}/>}
 <details><summary>Đọc kết quả và giới hạn</summary>
 <p>Ba đoạn kiểm tra liên tiếp ở nửa sau lịch. Cột ròng dùng giá mở cửa kế tiếp, SL 2 ATR, bán sớm nhất T+3, thoát sau 10 phiên hoặc hoãn khi khóa sàn. Chốt nửa là phương án đối chứng cùng điểm vào. Có tính bước giá, phí, thuế và trượt giá theo cấu hình.</p>
 <p>Theo dõi cần 10 lệnh ngoài mẫu trong ít nhất 5 cụm 20 phiên, 2 đoạn dương, hơn VNINDEX, chịu được phí gấp đôi và bỏ lệnh tốt nhất, bình quân ≥3 mã ngành khác dương. Bộ lọc nhóm chỉ là bối cảnh, có tính cả mã đang xem. So nhiều quy tắc có thể trúng ngẫu nhiên. Rổ và phân ngành hiện tại có thiên lệch.</p>
 <p>Cảnh báo vị thế chỉ báo mốc vừa bị phá trên nến đóng. Ngành dẫn cần ≥3 mã khác, ≥60% trên MA20, trung bình tăng hơn chỉ số 20 phiên. Không tự động mua bán và không thay thế vé Scanner.</p>
 </details>
 </>;
}

export default function Radar({index,quotes,feeds,settings,demo,report,ready,onOpen,stale,research}){
 const input=useMemo(()=>demo?{included:quotes,unverified:[]}:verifiedQuotes(quotes,feeds),[demo,quotes,feeds]);
 const [run,restart]=useState(0),[job,update]=useState({});
 useEffect(()=>{
  if(!input.included.length||index.length<205)return;
  const worker=new Worker(new URL('./radar.worker.js',import.meta.url),{type:'module'});
  update({input,index,settings});
  worker.onerror=()=>update({input,index,settings,error:'Không chạy được kiểm định.'});
  worker.onmessage=({data})=>update(j=>({...j,...data}));
  worker.postMessage({index,quotes:input.included,settings,demo});
  return ()=>worker.terminate();
 },[input,index,settings,demo,run]);
 const current=job.input===input&&job.index===index&&job.settings===settings;
 const result=current&&(job.result??job.preview);
 const day=result?.day;
 const facts=useMemo(()=>day&&!demo&&!stale&&research.scope===research.hydrated?
  sectorFacts(input.included,research.companies,feeds,day):null,[day,demo,stale,research.scope,research.hydrated,research.companies,input,feeds]);
 const book=!stale&&report?.investment?.day===result?.day?report?.investment:null;
 return <section className="ov-card hz ql-lab radar" aria-label="Tín hiệu theo thị trường">
 <h2>Tín hiệu theo thị trường · {methods.length} quy tắc</h2>
 <p>{demo?'Dữ liệu Demo. ':stale?'Phiên đã cũ, chỉ xem lại. ':''}Tín hiệu để theo dõi. Chỉ Scanner cấp vé mua. Nhãn thị trường theo độ rộng và VNINDEX của Family Lab.</p>
 {!!input.unverified.length&&<details><summary>{input.unverified.length} mã chưa xác minh giá điều chỉnh</summary>{input.unverified.join(', ')}</details>}
 {!input.included.length||index.length<205?<p>Cần ít nhất 205 phiên VNINDEX và giá điều chỉnh đã xác minh.</p>:
 current&&job.error?<p role="alert">{job.error} <button onClick={()=>restart(run+1)}>Thử lại</button></p>:
 !result?<p role="status">Đang đọc tín hiệu mới nhất…</p>:<>
  {result.pending&&<p role="status">Đang kiểm định lịch sử · {job.progress?.done??0}/{input.included.length} mã</p>}
  {!!result.short.length&&<p>Chưa có 61 nến liên tục · {result.short.join(', ')}</p>}
  {!!result.failed.length&&<p role="alert">Lỗi · {result.failed.join(' · ')}</p>}
  {!result.current?<p>Chưa đủ dữ liệu phân loại thị trường.</p>:<Board key={result.day} report={result} {...{book,ready,onOpen,facts}}/>}
 </>}
 </section>;
}
