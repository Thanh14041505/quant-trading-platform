import {useState,useMemo,useEffect,useRef} from 'react';
import {qualityFacts} from './quality-timing.mjs';
import PhaseBoard from './PhaseBoard.jsx';
import AdaptivePanel,{tabs} from './AdaptivePanel.jsx';
import {compareDays} from './adaptive.mjs';
import {REGIMES} from '../overview/regime-lab';
import {verifiedQuotes} from '../overview/vault.mjs';
import {methods} from './radar-rules.mjs';
import {matches} from './radar-view.mjs';
import {watchlist,currentFits,fitLabel,support,hasTicket} from './priorities.mjs';
import {Comparison,Industries,Selection,phases,rules,pct,tone} from './RadarStudy.jsx';
import './lab.css';
import './radar.css';

const families=[...new Set(methods.map(r=>r.family))];
const money=n=>Number.isFinite(n)?Math.round(n).toLocaleString('vi-VN'):'—';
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
  return <article key={id}><b>{state===report.current&&stock.latest.ids.includes(id)&&'● '}{rule.label} · {id}</b> {picked&&' · Được chọn cho đoạn tới'}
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

function Priorities({board,choose,book,report}){
 const check=useMemo(()=>report.walk?compareDays(report.walk.days,'top'):null,[report]);
 const {ranked,shortlist,floor}=board;
 return <section className="rd-focus" aria-label="Ưu tiên theo dõi">
  <div className="rd-tools"><h3>Ưu tiên theo dõi <span>{shortlist.length} / {ranked.length} mã</span></h3>
  <span>{book?ranked.filter(r=>r.ticket).length+' mã có vé Scanner':'Chưa đối chiếu Scanner'}</span></div>
  {check&&<p className="walk-note">Kiểm định cả rổ · {check.days} ngày khớp · ròng {pct(check.net)} · so nhóm qua lọc {pct(check.liquid.delta,' đpt')}. {check.net>0&&check.liquid.delta>0&&check.days>=30?'Cần kiểm tra độ bền.':'Chưa xác nhận lợi thế. Chỉ dùng để theo dõi.'}</p>}
  <p>Đúng tín hiệu phiên chốt · GTGD20 ≥ {floor/1e9} tỷ · qua ngưỡng giá · không kèm cảnh báo. Tối đa 5 mã, 2 mỗi ngành. Ưu tiên vé Scanner rồi bằng chứng riêng mã. Mẫu ít chỉ để quan sát.</p>
  {!!shortlist.length&&shortlist.every(t=>t.level===1)&&<p className="risk">Chưa có cặp phù hợp qua hết bộ lọc ưu tiên. Các mã dưới đây chỉ có bằng chứng sơ bộ.</p>}
  {!shortlist.length?<p className="risk">Chưa có mã đủ cơ sở ưu tiên. Các tín hiệu thô vẫn có trong bảng dưới.</p>:
   <div className="rd-watch">{shortlist.map(({stock,rows:[top],ticket,level},i)=>
    <button key={stock.symbol} onClick={()=>choose(stock)}>
     <span><b>{stock.symbol}</b><em>0{i+1}</em></span>
     <small>{stock.industry||'Chưa có ngành'}</small>
     <strong>{rules[top.id].label}</strong>
     <span className={level===3?'good':'risk'}>{fitLabel[level]}</span>
     <small>{pct(top.s.net)} · {top.s.n} lệnh · ngành trừ mã {pct(top.peer)}</small>
     <small>So VNINDEX {pct(top.s.excess,' đpt')} · bỏ lệnh tốt nhất {pct(top.s.trimmed)}</small>
     <small className="risk">{top.pass?'':top.reasons.filter(r=>r!=='Thiếu mẫu riêng mã').slice(0,2).join(' · ')||'Cần thêm lệnh xác nhận'}</small>
     <small>{stock.valueBasis==='ESTIMATED'?'Ước ':''}{(stock.avgValue20/1e9).toFixed(1)} tỷ/phiên</small>
     <span className={ticket?'good':'muted'}>{ticket?'Có vé Scanner':book?'Chỉ theo dõi':'Chưa đối chiếu'} · Đối chiếu ↓</span>
    </button>)}</div>}
  <div className="rd-reasons">{[...new Set(ranked.map(r=>r.reason).filter(Boolean))].map(k=><span key={k}>{k} · {ranked.filter(r=>r.reason===k).length}</span>)}</div>
 </section>;
}

function Stocks({report,state,mode,ids,industry,query,onOpen,book,ready,facts,choose,selected,settings,stale}){
 const [expand,more]=useState(false);
 const fit=['fit','current','active'].includes(mode),current=['current','active'].includes(mode);
 const list=matches(report,state,ids,industry,query,fit?'fit':mode);
 const board=mode==='live'&&!report.pending&&!report.failed.length&&!stale?watchlist(list,settings,book):null;
 const matchesNow=current?currentFits(list,mode==='active'):null;
 const rows=current?expand?(mode==='active'?matches(report,state,ids,industry,query,'live'):list):matchesNow:board?.ranked??list;
 return <>
 {board&&<Priorities {...{board,choose,book,report}}/>}
 {current&&<label><input type="checkbox" checked={expand} onChange={e=>more(e.target.checked)}/> Mở rộng cả mã chưa đạt · {matchesNow.length} mã phù hợp trong bộ lọc</label>}
 {current&&!expand&&<p>Chỉ xét {REGIMES[state]} · {report.day}. Mã đạt bộ lọc riêng hoặc được chọn kỳ tới với ≥3 lệnh ngoài mẫu trên ≥2 cụm, còn lãi khi bỏ lệnh tốt nhất, chịu phí đôi và hơn chỉ số. {mode==='active'?'Chỉ giữ quy tắc phù hợp đang báo.':'● đánh dấu quy tắc đang báo.'}</p>}
 <p>{rows.length} mã khớp · {fit?'Chọn một dòng để đối chiếu mã và ngành bên dưới.':mode==='risk'?'Rà soát vị thế nếu đang giữ. Cảnh báo độc lập với bộ lọc quy tắc vào.':'Mỗi mã một dòng. Mở lý do để xem mọi quy tắc cùng báo.'}</p>
 {!rows.length?<p>Không có mã khớp bộ lọc. Thử đổi họ hoặc chuyển sang lịch sử.</p>:
 <div className="radar-scroll"><table aria-label="Đối chiếu tín hiệu theo mã"><thead><tr>
  <th>Mã · giá đóng (đ)</th><th>{fit?'Phương pháp theo mã':'Tín hiệu phiên chốt'}</th><th>Ròng ngoài mẫu</th><th>Ngành trừ mã</th><th>Scanner phiên chốt</th>
 </tr></thead><tbody>{rows.map(({stock,rows:choices,reason})=>{
  const top=choices[0],s=top?.s,active=top&&state===report.current&&stock.latest.ids.includes(top.id);
  return <tr key={stock.symbol} className={selected?.symbol===stock.symbol?'chosen':''}
   onClick={e=>{if(!report.pending&&!e.target.closest('button,details'))choose(stock);}}>
   <td><button disabled={!ready.has(stock.symbol)} onClick={e=>onOpen(stock.symbol,e.currentTarget)}>{stock.symbol}</button> {money(stock.price)}
    <small>{stock.industry||'Chưa có ngành'}</small>{facts&&<Fundamentals fact={facts[stock.symbol]}/>}
    {!report.pending&&<button className="rd-link" onClick={()=>choose(stock)}>Đối chiếu {stock.symbol} ↓</button>}</td>
   <td>{top&&<b>{active&&<span className="good">● </span>}{rules[top.id].label}</b>}
    {!!stock.latest.warnings.length&&<small className="risk">{stock.latest.warnings.join(' · ')}</small>}
    {top&&!report.pending&&<small className={top.pass?'good':''}>{fitLabel[support(top)]}{!top.pass&&' · '+top.reasons[0]}{top.scope&&' · '+top.scope}</small>}
    {reason&&<small className="risk">{reason}</small>}
    <Study {...{stock,report,state}} rows={choices}/>
   </td>
   <td className={tone(s?.net)}>{pct(s?.net)}<small>{s?s.n+' lệnh · '+pct(s.r,'R'):report.pending?'Đang tính':top?'Thiếu mẫu':'Chưa có tín hiệu vào'}</small></td>
   <td>{pct(top?.peer)}<small>{top?top.n+' mã có lệnh':''}</small></td>
   <td>{stock.avgValue20!=null&&<small>{stock.valueBasis==='ESTIMATED'?'GTGD20 ước tính ':'GTGD20 '}{(stock.avgValue20/1e9).toFixed(2)} tỷ</small>}<Scanner profile={book?.profiles.get(stock.symbol)}/></td>
  </tr>;
 })}</tbody></table></div>}
 </>;
}

function Board({report,book,ready,onOpen,facts,settings,stale}){
 const [selected,pin]=useState(null),[measure,change]=useState('net');
 const anchor=useRef(null);
 const [pinnedState,focus]=useState(null);
 function choose(stock,phase){
  focus(phase);
  pin(stock);
  requestAnimationFrame(()=>anchor.current?.scrollIntoView({block:'start'}));
 }
 const [mode,tab]=useState('live'),[state,select]=useState(report.current),[industry,group]=useState(''),[family,set]=useState(''),[query,search]=useState(''),[rule,filter]=useState('');
 const study=Object.hasOwn(tabs,mode)||mode==='phase';
 const live=['live','risk','current','active'].includes(mode);
 const rows=report.stocks,triggered=rows.filter(s=>s.latest.ids.length);
 const sectors=[...new Set(rows.map(s=>s.industry).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'vi'));
 const ids=new Set(methods.filter(r=>(!family||r.family===family)&&(!rule||r.id===rule)).map(r=>r.id));
 const basic={report,industry,ids,query,state:live?report.current:state};
 return <>
 <div className="ql-metrics rd-summary">
  <span>Phiên · {report.day}<b>{REGIMES[report.current]}</b></span>
  <span>Có tín hiệu vào<b>{triggered.length} / {rows.length} mã</b></span>
  <span>Cần rà soát nếu giữ<b>{rows.filter(s=>s.latest.warnings.length).length} mã</b></span>
  <span>Khớp vé Scanner trong nhóm báo vào<b>{book?triggered.filter(s=>hasTicket(book.profiles.get(s.symbol))).length+' mã':'Chưa đối chiếu'}</b></span>
 </div>
 <div className="hz-switch">{Object.entries({live:'Tín hiệu vào',current:'Mã phù hợp hiện tại',active:'Phù hợp và đang báo',risk:'Cảnh báo vị thế',fit:'Lịch sử từng mã',compare:'So mã, ngành và thị trường',sectors:'Dẫn đầu từng ngành'}).map(([k,label])=>
  <button key={k} aria-pressed={mode===k} disabled={report.pending&&!['live','risk'].includes(k)} onClick={()=>{pin(null);if(k==='compare'&&query.trim())group('');tab(k);}}>{label}</button>)}</div>
 <div className="hz-switch rd-deep"><b>Kiểm định</b>
  <button aria-pressed={mode==='phase'} onClick={()=>{pin(null);tab('phase');}}>Ngành và mã theo pha</button>{Object.entries(tabs).map(([k,label])=>
  <button key={k} aria-pressed={mode===k} disabled={!!report.pending} onClick={()=>{pin(null);tab(k);}}>{label}</button>)}</div>
 {mode==='phase'?(report.phase?<PhaseBoard {...{report,choose,book,stale}}/>:<p role="status">{report.pending?'Đang đo sức mạnh theo pha…':'Thiếu dữ liệu để đo sức mạnh theo pha.'}</p>):study?<AdaptivePanel key={mode} {...{report,facts,settings,mode,choose}} reset={()=>pin(null)}/>:<>
 <div className="ql-line" onChange={()=>pin(null)}>
  {!live&&<label>Trạng thái<select value={state} onChange={e=>select(e.target.value)}>{phases.map(k=><option key={k} value={k}>{REGIMES[k]}</option>)}</select></label>}
  {mode!=='sectors'&&<label>Ngành<select value={industry} onChange={e=>{group(e.target.value);search('');}}><option value="">Toàn rổ</option>{sectors.map(s=><option key={s}>{s}</option>)}</select></label>}
  <label>Họ tín hiệu<select value={family} onChange={e=>{set(e.target.value);filter('');}}><option value="">Tất cả các họ</option>{families.map(f=><option key={f}>{f}</option>)}</select></label>
  <label>Quy tắc vào<select value={rule} onChange={e=>filter(e.target.value)}><option value="">Tất cả quy tắc</option>{methods.filter(r=>!family||r.family===family).map(m=><option key={m.id} value={m.id}>{m.id} · {m.label}</option>)}</select></label>
  {mode!=='sectors'&&<label>Mã cổ phiếu<input placeholder="Ví dụ ACB" value={query} onChange={e=>{search(e.target.value);if(mode==='compare')group('');}}/></label>}
 </div>
 {(industry||family||query||rule)&&<button className="rd-link" onClick={()=>{group('');set('');search('');filter('');pin(null);}}>Xóa bộ lọc</button>}
 {mode==='sectors'?<Industries {...{sectors,ids,state,report}} inspect={(name,k,id)=>{group(name);select(k);filter(id);search('');tab('compare');}}
  pick={(stock,k,id)=>{search(stock.symbol);group(stock.industry||'');select(k);filter(id);tab('fit');choose(stock);}}/>:
 mode==='compare'?<Comparison {...basic} {...{select,measure,change}}/>:<Stocks key={mode} {...basic} {...{mode,book,ready,onOpen,facts,choose,selected,settings,stale}}/>}
 </>}
 {!report.pending&&<div ref={anchor}><Selection report={report} stock={selected} state={study?pinnedState||report.current:basic.state} clear={()=>pin(null)}/></div>}
 <details><summary>Đọc kết quả tín hiệu và giới hạn của 88 quy tắc</summary>
 <p>Ba đoạn kiểm tra liên tiếp ở nửa sau lịch. Cột ròng dùng giá mở cửa kế tiếp, SL 2 ATR, bán sớm nhất T+3, thoát sau 10 phiên hoặc hoãn khi khóa sàn. Chốt nửa là phương án đối chứng cùng điểm vào. Có tính bước giá, phí, thuế và trượt giá theo cấu hình.</p>
 <p>Quan sát mẫu mỏng cần ít nhất 3 lệnh ở 3 cụm, ròng dương cả khi phí gấp đôi và ít nhất hai điều kiện trong ba điều kiện sau. Vượt chỉ số, ngành trừ mã dương, bỏ lệnh tốt nhất vẫn lãi. Không tính số quy tắc cùng báo thành điểm.</p>
 <p>Đạt bộ lọc mã cần 10 lệnh ngoài mẫu trong ít nhất 5 cụm 20 phiên, 2 đoạn dương, hơn VNINDEX, chịu được phí gấp đôi và bỏ lệnh tốt nhất, bình quân ≥3 mã ngành khác dương. Bộ lọc nhóm chỉ là bối cảnh, có tính cả mã đang xem. So nhiều quy tắc có thể trúng ngẫu nhiên. Rổ và phân ngành hiện tại có thiên lệch.</p>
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
  qualityFacts(input.included,research.companies,feeds,day):null,[day,demo,stale,research.scope,research.hydrated,research.companies,input,feeds]);
 const book=!stale&&report?.investment?.day===result?.day?report?.investment:null;
 return <section className="ov-card hz ql-lab radar" aria-label="Tín hiệu theo thị trường">
 <h2>Tín hiệu theo thị trường · {methods.length} quy tắc</h2>
 <a href="#opportunities">Cơ hội mọi pha · so tín hiệu với 4 cách xét vé ↗</a>
 <p>{demo?'Dữ liệu Demo. ':stale?'Phiên đã cũ, chỉ xem lại. ':''}Tín hiệu để theo dõi. Chỉ Scanner cấp vé mua. Nhãn thị trường theo độ rộng và VNINDEX của Family Lab.</p>
 {!!input.unverified.length&&<details><summary>{input.unverified.length} mã chưa xác minh giá điều chỉnh</summary>{input.unverified.join(', ')}</details>}
 {!input.included.length||index.length<205?<p>Cần ít nhất 205 phiên VNINDEX và giá điều chỉnh đã xác minh.</p>:
 current&&job.error?<p role="alert">{job.error} <button onClick={()=>restart(run+1)}>Thử lại</button></p>:
 !result?<p role="status">Đang đọc tín hiệu mới nhất…</p>:<>
  {result.pending&&<p role="status">{job.progress?.done===input.included.length?'Đang so cách bán và kiểm định danh sách theo từng đoạn…':<>Đang kiểm định lịch sử · {job.progress?.done??0}/{input.included.length} mã</>}</p>}
  {!!result.short.length&&<p>Chưa có 61 nến liên tục · {result.short.join(', ')}</p>}
  {!!result.failed.length&&<p role="alert">Lỗi · {result.failed.join(' · ')}</p>}
  {!result.current?<p>Chưa đủ dữ liệu phân loại thị trường.</p>:<Board key={result.day} report={result} {...{book,ready,onOpen,facts,settings,stale}}/>}
 </>}
 </section>;
}
