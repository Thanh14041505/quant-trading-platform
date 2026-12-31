import {useMemo,useState} from 'react';
import {REGIMES} from '../overview/regime-lab';
import {assigned,roles,stockMethods} from './adaptive.mjs';
import {timing} from './quality-timing.mjs';
import {exitLabels,exitWarning} from './family-exits.mjs';
import {styles} from './price-style.mjs';
import {liquidityFloor} from '../liquidity';
import {pct,rules,phases} from './RadarStudy.jsx';
import {Phase,PriorityCheck,ExitStudy} from './WalkStudy.jsx';

export const tabs={adaptive:'Phương pháp từng mã',check:'Kiểm định Top 5',exit:'Bán theo họ',shape:'Đặc tính giá',quality:'Tích sản × tín hiệu',drift:'Hiệu quả suy giảm'};
const grade=['Thiếu hồ sơ','Chưa đạt','Chờ điểm vào','Đủ điều kiện nghiên cứu'];
const money=n=>n>0?Math.round(n).toLocaleString('vi-VN'):'—';
const ratio=n=>Number.isFinite(n)?pct(n*100):'—';
function Signal({stock,method,report,state,settings}){
 const fired=state===report.current&&stock.latest.ids.includes(method.id);
 const g=report.walk.families[state+'|'+method.family];
 const key=g?.next.key??'base';
 const plan=stock.latest.plan;
 const floor=liquidityFloor('entry',settings.minValue*1e6);
 const blocked=!(stock.price>=settings.minPrice)?'Dưới ngưỡng giá':!(stock.avgValue20>=floor)?'GTGD20 chưa đạt '+floor/1e9+' tỷ':null;
 return <>
 <b>{method.id} · {rules[method.id].label}</b>
 <small className={fired?'good':''}>{state!==report.current?'Khác pha hiện tại':fired?'● Báo phiên chốt':'Chưa báo đúng quy tắc'}</small>
 <small>Thử bán · {exitLabels[key]}{g?.next.trained?'':' · chưa đủ mẫu so cách bán'}</small>
 {exitWarning(g)&&<small className="risk">Bộ chọn cách bán · {exitWarning(g)}</small>}
 {fired&&blocked&&<small className="risk">{blocked} · chỉ tham khảo</small>}
 {fired&&!blocked&&!stock.latest.warnings.length&&plan&&<small>Giả định vào {money(plan.entry)} đ · {['ten','five','twenty'].includes(key)?'không SL':<>SL {money(plan.stop)}{key==='half'&&' · chốt ½ '+money(plan.target)}</>}</small>}
 {!!stock.latest.warnings.length&&state===report.current&&<small className="risk">{stock.latest.warnings.join(' · ')}</small>}
 </>;
}

function QualityTable({stocks,choose}){
 return <div className="radar-scroll"><table aria-label="Chất lượng và điểm vào"><thead><tr>
  <th>Mã · giá đóng</th><th>Chất lượng theo ngành</th><th>Định giá</th><th>Cấu trúc dài hạn</th><th>Điều kiện còn thiếu hoặc đã đạt</th>
 </tr></thead><tbody>{stocks.map(({stock:p,fact:f,status})=>{
  const s=f?.screen;
  return <tr key={p.symbol}>
   <td><button onClick={()=>choose(p)}>{p.symbol}</button> {money(p.price)} đ<small>{p.industry||'Thiếu ngành'}</small>
    <small className={status.rank===3?'good':status.rank===2?'risk':''}>{grade[status.rank]}</small></td>
   <td>{s&&<b>{s.quality?'Đạt':'Chưa đủ điều kiện'}</b>}<small>{f?.date} · ROE {ratio(f?.roe)}</small>
    <small>Động lượng {ratio(s?.momentum)}</small>{s&&<details><summary>Tiêu chí</summary>{s.basis}</details>}</td>
   <td>{s?<>{s.key==='pb'?'P/B':'P/E'} · {s.aligned?s.metric.toFixed(2)+'×':'Chưa khớp'}
    <small>{s.percentile!=null?'P'+s.percentile.toFixed(1)+' / '+s.years+' năm':'Chưa đủ lịch sử'} · cần dưới P{s.threshold}</small><small>{s.date}</small></>:'—'}</td>
   <td>{s?.position!=null?s.position.toFixed(1)+'% biên năm':'—'}<small>MA100 · {money(s?.ma100)}</small><small>MA200 · {money(s?.ma200)}</small></td>
   <td>{status.reason}<small>{p.latest.ids.length?'Đang báo · '+p.latest.ids.join(', '):'Chưa báo'}</small></td>
  </tr>;
 })}</tbody></table></div>;
}

function MethodDetails({rows}){
 const [open,setOpen]=useState(false);
 return <details onToggle={e=>setOpen(e.currentTarget.open)}><summary>So {rows.length} quy tắc</summary>{open&&rows.map(t=><article key={t.id}><b>{t.id} · {roles[t.role]}</b>
    <small>{rules[t.id].label} · {pct(t.s.net)} / {t.s.n} lệnh</small>
    <small>{t.s.drift?.weak?'Hiệu quả giảm':t.role===3?'Đủ mức bổ trợ':t.reasons.join(' · ')}</small></article>)}</details>;
}

function TickerStudy({report,mode,facts,settings,choose,reset}){
 const quality=mode==='quality',drift=mode==='drift';
 const [state,select]=useState(drift?'':report.current),[symbol,search]=useState(''),[industry,sector]=useState('');
 const [only,filter]=useState(false);
 const data=useMemo(()=>report.stocks.map(stock=>{
  if(quality){
   const fact=facts?.[stock.symbol];
   return {stock,fact,status:timing(stock,fact,settings)};
  }
  const rows=(state?[state]:phases).flatMap(k=>stockMethods(report,stock,k)
    .filter(r=>!drift||r.s.drift?.weak).map(r=>({...r,state:k})));
  const primary=assigned(rows);
  const fired=state===report.current&&primary&&stock.latest.ids.includes(primary.id);
  return {stock,rows,primary,fired};
 }),[report,quality,drift,state,facts,settings]);
 const scope=data.filter(({stock:s})=>(!industry||s.industry===industry)&&s.symbol.includes(symbol.trim().toUpperCase()));
 const stocks=scope.filter(t=>quality?!only||t.status.rank>=2:drift?t.rows.length:!only||t.fired)
  .sort((a,b)=>quality?b.status.rank-a.status.rank||Number(b.fact?.screen?.quality===true)-Number(a.fact?.screen?.quality===true):
   drift?b.rows.length-a.rows.length:Number(!!b.fired)-Number(!!a.fired)||(b.primary?.role??0)-(a.primary?.role??0)||
   (b.primary?.s.n??0)-(a.primary?.s.n??0)||a.stock.symbol.localeCompare(b.stock.symbol));
 const industries=[...new Set(report.stocks.map(p=>p.industry).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'vi'));
 if(quality&&!facts)return <p>Chỉ xét hồ sơ thật cùng phiên. Hãy dùng rổ Live khi có dữ liệu cơ bản, giá và phân ngành đã chốt. Dữ liệu cũ hoặc Demo không dùng cho bảng này.</p>;
 return <>
 <div className="ql-line" onChange={reset}>
  {!quality&&<Phase state={state} change={k=>{select(k);filter(false)}} all={drift}/>}
  <label>Ngành nghiên cứu<select value={industry} onChange={e=>sector(e.target.value)}><option value="">Tất cả</option>{industries.map(i=><option key={i}>{i}</option>)}</select></label>
  <label>Tra mã<input value={symbol} placeholder="Ví dụ CTD" onChange={e=>search(e.target.value)}/></label>
  {!drift&&(quality||state===report.current)&&<label><input type="checkbox" checked={only} onChange={e=>filter(e.target.checked)}/> {quality?'Đạt chất lượng và định giá':'Báo đúng phương pháp'}</label>}
 </div>
 {quality?<><div className="ql-metrics rd-summary">
  {grade.map((label,i)=><span key={i}>{label}<b>{scope.filter(t=>t.status.rank===i).length} mã</b></span>)}
 </div><p>Phiên {report.day} · đối chiếu tiêu chí ngành với động lượng kinh doanh dương, vùng định giá từ P10 đến dưới ngưỡng ngành và chu kỳ. Tìm mã ở nửa dưới biên 252 phiên nhưng đã giữ MA100, qua ngưỡng giá và thanh khoản, có tín hiệu và không có cảnh báo. Chỉ nghiên cứu tích sản, chưa cấp vé. Dữ liệu hiện tại không áp dụng ngược vào quá khứ.</p>
 <QualityTable {...{stocks,choose}}/></>:drift?<>
 <p>{stocks.length} mã · {stocks.reduce((s,t)=>s+t.rows.length,0)} cặp quy tắc và trạng thái bị hạ hạng. Cần ≥10 lệnh ngoài mẫu cùng trạng thái. Phần trước dương nhưng 5 lệnh cuối không dương và ít nhất 3 lệnh lỗ. Dữ liệu ít hơn chưa đủ để đo.</p>
 <div className="radar-scroll"><table aria-label="Suy giảm theo mã"><thead><tr>
  <th>Mã · ngành</th><th>Quy tắc · pha</th><th>Trước 5 lệnh cuối</th><th>5 lệnh cuối</th><th>Ròng toàn kỳ</th>
 </tr></thead><tbody>{stocks.flatMap(({stock,rows})=>rows.map(({state:k,id,s})=>
 <tr key={stock.symbol+k+id}><td><button onClick={()=>choose(stock,k)}>{stock.symbol}</button><small>{stock.industry}</small></td>
  <td>{id} · {REGIMES[k]}<small>{rules[id].label}</small></td><td className="good">{pct(s.drift.before)}<small>{s.n-5} lệnh</small></td>
  <td className="bad">{pct(s.drift.recent)}<small>{s.drift.losses}/5 lệnh lỗ</small></td><td>{pct(s.net)}<small className="risk">Hạ khỏi ưu tiên</small></td></tr>))}</tbody></table></div>
 </>:<>
 <div className="ql-metrics rd-summary">
  <span>Trong phạm vi<b>{scope.length} mã</b></span><span>Chính thử nghiệm<b>{scope.filter(t=>t.primary?.role===4).length} mã</b></span>
  <span>Bổ trợ đứng đầu<b>{scope.filter(t=>t.primary?.role===3).length} mã</b></span>
  <span>Báo đúng phương pháp<b>{state===report.current?scope.filter(t=>t.fired).length+' mã':'Khác pha'}</b></span>
 </div>
 <p>Chọn một quy tắc trước khi xem tín hiệu. Chính thử nghiệm cần đạt bộ lọc riêng mã. Bổ trợ cần ≥5 lệnh, ≥3 cụm, hơn VNINDEX, chịu phí đôi, bỏ lệnh tốt nhất vẫn lãi và ngành trừ mã dương. Không chọn phương pháp suy giảm. Giá minh họa theo giá đóng, tính lại khi mua được ở phiên kế. Chỉ Scanner cấp vé.</p>
 <div className="radar-scroll"><table aria-label="Chọn phương pháp theo mã"><thead><tr><th>Mã · đặc tính hiện tại</th><th>Phương pháp ưu tiên</th><th>Bằng chứng</th><th>Ngành trừ mã</th><th>Phương pháp khác</th></tr></thead>
 <tbody>{stocks.map(({stock,rows,primary:r})=><tr key={stock.symbol}>
  <td><button onClick={()=>choose(stock,state)}>{stock.symbol}</button> {stock.industry}<small>{styles[stock.style?.kind]}</small>
   <small>{stock.style&&'ADX '+stock.style.adx.toFixed(1)+' · ATR '+stock.style.atr.toFixed(1)+'%'}</small></td>
  <td>{r?<Signal stock={stock} state={state} method={r} report={report} settings={settings}/>:<>Chưa chọn<small>{rows[0]?.reasons[0]||'Chưa đủ lịch sử'}</small></>}</td>
  <td>{r&&<><b className="good">{roles[r.role]}</b><small>{pct(r.s.net)} · {r.s.n} lệnh</small><small>So VNINDEX {pct(r.s.excess,' đpt')}</small></>}</td>
  <td>{r&&<>{pct(r.peer)}<small>{r.n} mã khác</small></>}</td>
  <td>{rows.length>0&&<MethodDetails rows={rows}/>}</td>
 </tr>)}</tbody></table></div>
 </>}
 {!stocks.length&&<p>Chưa có mã khớp bộ lọc.</p>}
 </>;
}
export default function AdaptivePanel(props){
 if(!props.report.walk)return <p>Chưa đủ kết quả toàn rổ để kiểm định. Kiểm tra các mã lỗi trước khi xếp hạng.</p>;
 if(props.mode==='check')return <PriorityCheck report={props.report}/>;
 if(['exit','shape'].includes(props.mode))return <ExitStudy report={props.report} styleMode={props.mode==='shape'}/>;
 return <TickerStudy {...props}/>;
}
