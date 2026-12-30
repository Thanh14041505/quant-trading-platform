import {MonthPlan,ValuePanel} from './ValuePanel';
import {useMemo,useState,useEffect} from 'react';
import {thesis,tranches,structure,styles} from './thesis.mjs';
import {loadRecords} from '../desk/storage';
import {pages} from '../hold/client.mjs';
import {quarterlyPeriods} from '../hold/fundamental-batch.mjs';
import {today} from '../hold/catalog.mjs';
import {backtest,spans} from './dca.mjs';
import {fmt} from '../edge/fit-store.mjs';
import {vnd,band} from '../decision/InvestmentRead';
import {longLabels} from '../decision/action-plan';
import '../edge/lab.css';

const pct=x=>Number.isFinite(x)?fmt(100*x):'—';
const fields={roe:'ROE',roa:'ROA',roic:'ROIC',eps:'EPS',revenueGrowth:'DT YoY',profitGrowth:'LN YoY',margin:'Biên ròng',debtEquity:'Nợ/VCSH',cfoTTM:'CFO / DT TTM',nim:'NIM',npl:'Nợ xấu',llr:'Bao phủ'};
const display=(k,x)=>!Number.isFinite(x)?'—':k==='eps'?vnd(x):k==='debtEquity'?fmt(x,'×'):pct(x);
function Metric({label,value}){return <span>{label}<b>{value}</b></span>;}
function Simulation({q,peers,index,settings,budget,demo,feed}){
 const [runs,store]=useState(null),[message,say]=useState(''),[months,pick]=useState(12);
 const adjusted=feed?.priceBasis==='ADJUSTED_OHLC'||demo;
 const sim=useMemo(()=>runs&&adjusted?backtest({a:q.sessions,peers,index,symbol:q.symbol,settings,runs,budget,months}):null,[runs,adjusted,q,peers,index,settings,budget,months]);
 const run=async()=>{
  try{store(demo?[]:await loadRecords('tplus-horizon-runs-v1'));say('');}
  catch{say('Không đọc được lịch sử nghiên cứu trong trình duyệt.');}
 };
 return <details><summary>So sánh giải ngân · một lần, định kỳ, có điều kiện</summary>
  <div className="ql-line"><label>Số tháng<select value={months} onChange={e=>pick(+e.target.value)}>{spans.map(n=><option key={n}>{n}</option>)}</select></label>
  <button className="button subtle" disabled={!adjusted||!budget} onClick={run}>Mô phỏng giải ngân</button></div>
  <p>Vốn có từ đầu · mua mở phiên đầu tháng, lô 100, tháng chưa đạt giữ tiền mặt không lãi. Định giá cuối kỳ sau phí giả định, có thể chưa bán được. VNINDEX theo đúng dòng tiền giải ngân. Chuẩn ngành chia đều mỗi khoản vào ≥3 mã khác cùng ngành hiện tại khớp lịch, có thiên lệch sống sót. XIRR chỉ tính phần tiền đã mua, CAGR trên toàn vốn. Nến điều chỉnh không cộng cổ tức lần hai. Thiếu điều kiện tại một kỳ thì ẩn kết quả cả chiến lược.</p>
  {!adjusted&&<p>Cần chuỗi giá đã xác nhận điều chỉnh.</p>}
  {message&&<p role="alert">{message}</p>}
  {runs&&!sim&&<p>Chưa đủ lịch khớp VNINDEX hoặc ngân sách.</p>}
  {sim&&<><p>{sim[0].start} → {sim[0].end} · {demo?'Demo, không dùng báo cáo thật':'Chỉ dùng báo cáo đã lưu trước phiên mua'}</p>
   <div className="ql-scroll"><table aria-label="Kết quả giải ngân"><thead><tr>{['Cách mua','Kỳ đủ dữ liệu','Số lệnh','Khóa trần','Tiền còn','Ròng','Hơn chỉ số','Hơn ngành','Sụt vốn','CAGR','XIRR phần mua','Dưới đỉnh lâu nhất'].map(k=><th key={k}>{k}</th>)}</tr></thead>
   <tbody>{sim.map(x=><tr key={x.label}><td>{x.label}</td><td>{x.available}/{x.expected}</td><td>{x.orders}</td><td>{x.blocked}</td><td>{vnd(x.cash)}</td>
    <td>{fmt(x.net)}</td><td>{fmt(x.excess)}</td><td>{fmt(x.vsPeers)} ({x.peers})</td><td>{fmt(x.dd)}</td><td>{fmt(x.cagr)}</td><td>{fmt(x.xirr)}</td><td>{x.under??"—"}</td></tr>)}</tbody></table></div></>}
 </details>;
}

function Details({t,q,peers,day,apiKey,demo,plan,feed,settings,budget,index,load}){
 const [busy,set]=useState(false),[message,say]=useState('');
 const cancel=useMemo(()=>new AbortController(),[]);
 useEffect(()=>()=>cancel.abort(),[cancel]);
 const extend=async()=>{
  set(true);
  try{
   const data=await pages({action:'fundamentals',group:'longquarter',symbols:q.symbol,asOf:today()},{apiKey,signal:cancel.signal},4);
   const series=quarterlyPeriods(data.rows.filter(r=>r.code===q.symbol));
   if(!series.length||data.truncated)throw Error('Không đủ dữ liệu quý từ nguồn.');
   load(series);say('Đã tải lịch sử mở rộng cho '+q.symbol);
  }catch(error){say(String(error));}finally{set(false);}
 };
 const {levels,ranges}=useMemo(()=>structure(q.sessions),[q]);
 const {holds,parts}=tranches(t,plan,budget);
 const {fair,safe}=t;
 const zone=plan?.reference;
 return <>
  <div className="ql-metrics">
   <Metric label={q.symbol+' · đóng cửa'} value={vnd(q.price)+' đ'}/>
   <Metric label="Vùng tham chiếu chung" value={band(zone)}/>
   <Metric label="Vùng đủ biên" value={band(plan?.zone)}/>
   <Metric label="Cản gần" value={vnd(t.study?.resistance)}/>
   <Metric label="Trần theo biên an toàn" value={vnd(fair?.cap)}/>
   <Metric label="Dư địa kịch bản cơ sở" value={fair?fmt((fair.prices[1]/q.price-1)*100):'—'}/>
  </div>
  <p>{plan?longLabels[plan.tier]+' · '+plan.reason:'Chưa vào danh sách tích sản'} · {t.policy||'Thiếu ngành'} · {t.study?.qualityText||'Chưa xác nhận chất lượng'} · {t.study?.valuation||'Thiếu tham chiếu'} {t.cycle&&' · '+t.cycle.label}</p>
  {fair?<p>{fair.metric==='pb'?'BVPS':'EPS chuẩn hóa'} {vnd(fair.base)} × P25 / trung vị / P75 của {fair.metric.toUpperCase()} trong {fair.years} năm ({fair.n} mẫu, {fair.date}) · {fair.prices.map(vnd).join(' / ')} đ. Kịch bản nghiên cứu dài hạn, không thay đổi vùng gom chung.</p>:
   <p>Chưa đủ lịch sử multiple, giá gốc và chỉ tiêu cùng cơ sở. Đồng bộ cơ bản và lịch sử P/E, P/B trong Fundamental &amp; Hold.</p>}
  <ValuePanel {...{t,plan,demo,day}}/>
  <details><summary>Chất lượng qua {t.series.length} quý · tăng trưởng và nguồn trả cổ tức</summary>
   <p>Kỳ công bố thiếu ngày được trễ 60 ngày. Các chỉ tiêu 12 tháng chồng lấn, số liệu mới nhất có thể đã điều chỉnh. EPS chuẩn hóa lấy mức thấp hơn giữa kỳ mới nhất và trung vị tối thiểu 4, tối đa 12 quý gần nhất.</p>
   {!demo&&<button className="button subtle" onClick={extend} disabled={busy}>{busy?'Đang tải…':'Tải 5 năm báo cáo cho '+q.symbol}</button>} {message}
   <div className="ql-scroll"><table><thead><tr><th>Ngày kỳ</th>{Object.values(fields).map(n=><th key={n}>{n}</th>)}</tr></thead>
    <tbody>{t.series.map(p=><tr key={p.date}><td>{p.date}</td>{Object.keys(fields).map(k=><td key={k}>{display(k,p[k])}</td>)}</tr>)}</tbody></table></div>
   <p>Yield 12 tháng {fmt(t.income?.yieldPct)} · đặc biệt {vnd(t.income?.special12)} đ/CP · chi trả / EPS {fmt(safe?.payout)} · CFO / lợi nhuận {t.financial?'không áp dụng':fmt(safe?.cover,'×')}</p>
   {safe?<p>{safe.caution?'Kiểm tra nguồn chi trả':'Đạt sàng lọc chi trả'} · tiền thường {vnd(safe.recurring)} đ/CP · giá để đạt yield mục tiêu nếu giữ nguyên / cắt 25% / cắt 50% · {safe.prices.map(vnd).join(' / ')} đ.</p>:<p>Thiếu cổ tức thường hoặc giá gốc cùng phiên.</p>}
  </details>
  <details><summary>Đối chiếu hỗ trợ ngày, tuần, tháng · {zone?levels.filter(l=>l.price>=zone[0]&&l.price<=zone[1]).length+' mốc trong vùng':'chưa có vùng'}</summary>
   <p>{plan?.zoneFrom} · mốc xem lại {vnd(plan?.stop)} đ. Đáy cần hai nến xác nhận mỗi phía. VWAP xấp xỉ từ giá điển hình.</p>
   <div className="ql-metrics">{levels.map(l=><Metric key={l.name} label={l.name} value={vnd(l.price)}/>)}</div>
   {ranges.map(r=><p key={r.n}>{r.n} phiên · {vnd(r.low)} – {vnd(r.high)} · vị trí {fmt(r.position)}</p>)}
  </details>
  <details><summary>Ba đợt giải ngân · {holds.length?'Tạm dừng':'Đạt bộ lọc ban đầu'}</summary>
   <p>{holds.join(' · ')||'Rà soát lại từng điều kiện trước mỗi đợt. Dừng khi mất hỗ trợ hoặc thay đổi luận điểm.'}</p>
   {parts.map((x,i)=><p key={i}>{i+1}. {x.when} · dự trù {vnd(x.cash)} đ {!holds.length&&' · tối đa '+x.lots+' lô 100 trước phí'}</p>)}
  </details>
  <Simulation {...{q,peers,index,settings,budget,demo,feed}}/>
 </>;
}

export default function LongDesk({quotes,index,day,research,report,feeds,settings,demo,apiKey,onOpen}){
 const [margin,m]=useState(20),[target,y]=useState(5),[budget,b]=useState(settings.capital);
 const [style,filter]=useState(''),[symbol,select]=useState(''),[more,expand]=useState({});
 const book=report?.investment;
 const active=!demo&&research.scope===research.hydrated;
 const rows=useMemo(()=>{
  const records=new Map(report?.horizonRun?.records.filter(r=>r.horizon==='HOLD_VALUE').map(r=>[r.symbol,r]));
  return quotes.map(q=>{
   const key=q.symbol;
   const t=thesis({q,record:active?records.get(key):null,b:active?research.companies[key]:null,packet:active?research.packets[key]:null,
    feed:feeds[key],day,margin,target,extended:more[key]});
   return {t,q,plan:book?.profiles.get(key)?.long};
  }).sort((a,b)=>Number(b.plan?.tier==='GOM')-Number(a.plan?.tier==='GOM')||b.t.group.length-a.t.group.length||a.q.symbol.localeCompare(b.q.symbol));
 },[active,quotes,book,report?.horizonRun,research.companies,research.packets,feeds,day,margin,target,more]);
 const matches=rows.filter(r=>!style||r.t.group.includes(style));
 const item=matches.find(r=>r.q.symbol===symbol)??matches[0];
 const input=(label,v,set,min,max)=><label>{label}<input type="number" min={min} max={max} value={v} onChange={e=>set(Math.min(max,Math.max(min,+e.target.value)))}/></label>;
 return <section className="ov-card ql-lab" aria-label="Luận điểm tích sản">
  <h2>Tích sản · định giá và phân bổ</h2>
  <p>{day} · {rows.filter(r=>r.t.quality).length}/{rows.length} mã xác nhận chất lượng · {rows.filter(r=>r.t.fair).length} mã đủ ba kịch bản. Các nhóm có thể giao nhau.</p>
  <div className="ql-line">
   <label>Phong cách<select value={style} onChange={e=>filter(e.target.value)}><option value="">Tất cả</option>{styles.map(s=><option key={s} value={s}>{s} · {rows.filter(r=>r.t.group.includes(s)).length}</option>)}</select></label>
   <label>Mã tích sản<select value={item?.q.symbol??''} onChange={e=>select(e.target.value)}>{matches.map(({q})=><option key={q.symbol}>{q.symbol}</option>)}</select></label>
   {input('Biên an toàn %',margin,m,0,80)}{input('Yield mục tiêu %',target,y,.1,100)}{input('Ngân sách thử (đ)',budget,b,0,1e13)}
  </div>
  <MonthPlan rows={rows}/>
  {item?<><p><button onClick={()=>onOpen(item.q.symbol)}>Hồ sơ {item.q.symbol}</button> {item.t.group.join(' · ')||'Chưa đạt phong cách nào'}</p>
  <Details peers={quotes.filter(v=>v.industry&&v.industry===item.q.industry&&(demo||feeds[v.symbol]?.priceBasis==='ADJUSTED_OHLC'))} key={item.q.symbol} {...item} {...{index,budget,demo,apiKey,settings,day}} feed={feeds[item.q.symbol]} load={series=>expand(old=>({...old,[item.q.symbol]:series}))}/></>:
  <p>Chưa có mã đạt nhóm này. Kiểm tra chất lượng, động lượng và độ phủ báo cáo.</p>}
 </section>;
}
