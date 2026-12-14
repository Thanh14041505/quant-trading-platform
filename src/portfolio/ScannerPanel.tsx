import {useState} from 'react';
import type {Settings} from '../model';
import type {ScannerOptions,ScannerReport} from './scanner';
import {segmentNames} from '../validation/statistics';
import {marketNames} from '../validation/regime';
import {DECISIONS} from '../execution';

const currency=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:0});
const money=(x:number|null)=>x==null?'—':currency.format(x);
const pct=(x:number|null)=>x==null?'—':x.toFixed(2)+'%';
const cases={BASE:'Cơ sở',CONSERVATIVE:'Thận trọng'};
const names={all:'Toàn kỳ',...segmentNames};
const exitNames:Record<string,string>={STOP:'Dừng lỗ',TP1:'Mục tiêu 1',RULE_EXIT:'Tín hiệu thoát',MAX_HOLD:'Hết kỳ giữ'};
const label=(s:string)=>({READY:'Đủ điều kiện',WAIT:'Chờ',...DECISIONS} as Record<string,string>)[s]??s;
export function AccountControls({options:o,update,settings,disabled}:{options:ScannerOptions;
 update:(o:ScannerOptions)=>void;settings:Settings;disabled:boolean}){
 return <details className="lab-extra">
  <summary>Backtest toàn bộ Scanner · tài khoản chung vốn</summary>
  <p>Chạy bước 1 với 1–400 mã. Vốn {money(settings.capital)} đ · rủi ro mỗi lệnh {settings.risk}% · mỗi mã tối đa {settings.maxPosition}%. Thay các giá trị này trong Cài đặt trước khi chạy.</p>
  <div className="validation-fields"><label>Quyết định mua<select disabled={disabled} value={o.source}
   onChange={e=>update({...o,source:e.target.value as ScannerOptions['source']})}>
   <option value="SCANNER">Scanner gốc · mọi thiết lập</option><option value="TPLUS">T+ thống nhất · Focus và cấu trúc</option>
  </select></label>
  {([['maxPositions','Số vị thế',1,30],['maxHold','Giữ tối đa (phiên)',3,500],
   ['maxTotalRiskPct','Rủi ro tổng (%)',.01,30],['maxSectorPct','Mỗi ngành (%)',1,100],
   ['gapCapPct','Gap tăng tối đa (%)',0,20],['participationPct','Tham gia KL (%)',.01,10],
   ['maxCorrelation','Tương quan tối đa',.1,1]] as const).map(([key,name,min,max])=>
    <label key={key}>{name}<input type="number" min={min} max={max} step={key==='maxPositions'||key==='maxHold'?1:'any'}
     value={o[key]} disabled={disabled} onChange={e=>update({...o,[key]:+e.target.value})}/></label>)}
  </div>
  <label><input type="checkbox" disabled={disabled} checked={o.includeProbes}
   onChange={e=>update({...o,includeProbes:e.target.checked})}/> Gồm thăm dò · tối đa nửa ngân sách rủi ro</label>
  <p>Ưu tiên điểm Scanner giảm dần rồi theo mã. Chỉ xét mở cửa phiên kế nằm trong vùng giá hợp lệ. Lô 100 cp, không vay. Bán sớm nhất sau 3 phiên, tiền về sau 2 phiên. Xét SL trước TP1 khi nến chạm cả hai. Kịch bản thận trọng nhân đôi trượt giá và bỏ khớp phiên một giá.</p>
 </details>;
}

type Account=ScannerReport['accounts'][number];
function Equity({account:a}:{account:Account}){
 const points=a.equity,capital=a.limits.capital;
 const values=points.flatMap(p=>[p.equity,p.benchmark]);
 const lo=Math.min(capital*.995,...values),hi=Math.max(capital*1.005,...values);
 const y=(n:number)=>140-128*(n-lo)/(hi-lo);
 const line=(k:'equity'|'benchmark')=>points.map((p,i)=>
  (10+620*i/(points.length-1)).toFixed(2)+','+y(p[k]).toFixed(2)).join(' ');
 return <figure className="account-chart"><figcaption>
  <strong>Danh mục {pct(a.net)}</strong> · <span>VNINDEX {pct(a.benchmark)}</span> · Mốc vốn {money(capital)} đ
 </figcaption>
 <svg viewBox="0 0 640 158" role="img" aria-label="Đường vốn danh mục và đối chứng VNINDEX">
  <path stroke="#637486" strokeDasharray="4 5" d={'M10 '+y(capital)+' H630'}/>
  <polyline fill="none" points={line('benchmark')} stroke="#edb463" strokeWidth="1.7"/>
  <polyline fill="none" points={line('equity')} stroke="#50dec1" strokeWidth="2.2"/>
 </svg>
 <figcaption>{points[0].date} → {points.at(-1)!.date} · Thấp nhất {money(Math.min(...points.map(p=>p.equity)))} đ · Cao nhất {money(Math.max(...points.map(p=>p.equity)))} đ</figcaption>
 </figure>;
}
export function ScannerPanel({report:r}:{report:ScannerReport}){
 const [range,setRange]=useState<Account['range']>('all'),[scenario,setScenario]=useState<Account['scenario']>('BASE');
 const [query,setQuery]=useState('');
 const pool=r.accounts.filter(x=>x.range===range);
 const a=pool.find(x=>x.scenario===scenario)!;
 const last=a.equity.at(-1)!;
 const include=(s:string)=>s.includes(query.trim().toUpperCase());
 const filtered=r.decisions.filter(d=>include(d.symbol)&&d.day>=a.limits.start&&d.day<=a.limits.end);
 const counts=new Map<string,number>();
 for(const d of filtered)counts.set(d.status,1+(counts.get(d.status)??0));
 const orders=a.orders.filter(x=>include(x.symbol)),trades=a.trades.filter(x=>include(x.symbol));
 return <details className="lab-extra scanner-account">
  <summary>Danh mục Scanner · {r.options.source==='SCANNER'?'Tất cả thiết lập':'Bộ lọc T+'} · {r.options.includeProbes?'gồm thăm dò':'chỉ mua đủ điều kiện'}</summary>
  <div className="validation-fields"><label>Kỳ tài khoản<select value={range} onChange={e=>setRange(e.target.value as Account['range'])}>
   {Object.entries(names).map(([k,n])=><option key={k} value={k}>{n}</option>)}</select></label>
   <label>Kịch bản<select value={scenario} onChange={e=>setScenario(e.target.value as Account['scenario'])}>
    {Object.entries(cases).map(([k,n])=><option key={k} value={k}>{n}</option>)}</select></label></div>
  <p>Mỗi kỳ bắt đầu với toàn bộ tiền mặt. Kỳ tài khoản độc lập với bộ lọc thời gian và số phiên theo dõi tín hiệu. Vị thế mở giữ theo giá đóng cửa cuối kỳ.</p>
  <div className="table-scroll"><table><thead><tr>{['Kịch bản','Khớp / xét','Đóng / mở','Thắng','Ròng','VNINDEX','Sụt giảm','Phí và thuế (đ)'].map(t=><th key={t}>{t}</th>)}</tr></thead>
   <tbody>{pool.map(x=><tr key={x.scenario} className={a===x?'picked':''}>
    <td><button onClick={()=>setScenario(x.scenario)}>{cases[x.scenario]}</button></td><td>{x.fills}/{x.orders.length}</td>
    <td>{x.closed}/{x.open.length}</td><td>{pct(x.winRate)}</td><td>{pct(x.net)}</td><td>{pct(x.benchmark)}</td>
    <td>{pct(x.drawdown)}</td><td>{money(x.fees)}</td></tr>)}</tbody></table></div>
  {!a.fills&&<p className="validation-note">Không có lệnh mua khớp. Tài khoản giữ tiền mặt.</p>}
  <Equity account={a}/>
  <p>Cuối kỳ {money(last.equity)} đ · tiền mặt {money(last.cash)} đ · chờ về {money(last.unsettled)} đ · {a.pending} ticket ngày cuối chưa thể thực hiện.</p>
  {a.open.length>0&&<p>Đang giữ {a.open.map(x=>x.symbol+' ×'+x.shares+' @ '+money(x.mark)+' đ').join(' · ')}</p>}
  <p>{a.missingSectors.length} mã thiếu ngành được gộp chung. {a.missingExchanges.length} mã chưa có sàn nên không áp dụng biên độ riêng. Thanh toán và giới hạn khớp là giả định theo nến D1.</p>
  <details><summary>Giới hạn và các lượt bỏ qua</summary>
   <p>{a.limits.maxPositions} vị thế · tối đa {a.limits.maxHold} phiên · rủi ro tổng {a.limits.maxTotalRiskPct}% · mỗi ngành {a.limits.maxSectorPct}% · tham gia {a.limits.participationPct}% KL · gap tối đa {a.limits.gapCapPct}% · tương quan {a.limits.maxCorrelation}</p>
   <ul>{Object.entries(a.skipped).map(([k,n])=><li key={k}>{k} · {n}</li>)}</ul>
  </details>
  <div className="validation-fields"><label>Lọc nhật ký theo mã<input value={query} placeholder="Tất cả mã" onChange={e=>setQuery(e.target.value)}/></label></div>
  <p>{filtered.length} lượt đủ lịch sử · {[...counts].map(([k,n])=>label(k)+' ×'+n).join(' · ')}</p>
  <p>Hiện tối đa 100 dòng gần nhất mỗi bảng. Xuất JSON để đọc đầy đủ.</p>
  <h3>Khớp lệnh và lý do từ chối · {orders.length}</h3>
  <div className="table-scroll"><table><thead><tr>{['Mã','Tín hiệu','Mở phiên','Thiết lập','Thị trường','Vùng (đ)','SL / TP1','Open','Khớp (đ)','CP / dự kiến','Kết quả'].map(t=><th key={t}>{t}</th>)}</tr></thead>
   <tbody>{orders.slice(-100).reverse().map(x=><tr key={x.symbol+x.date}><td>{x.symbol}</td><td>{x.signal}</td><td>{x.date}</td>
    <td>{x.ticket.strategy}</td><td>{marketNames[x.ticket.regime]}</td><td>{money(x.ticket.low)}–{money(x.ticket.high)}</td>
    <td>{money(x.stop)} / {money(x.ticket.tp1)}</td><td>{money(x.price)}</td><td>{money(x.fill)}</td><td>{x.shares}/{x.intended}</td><td>{x.reason}</td></tr>)}</tbody></table></div>
  <h3>Các lần bán · {trades.length}</h3>
  <div className="table-scroll"><table><thead><tr>{['Mã','Mua','Bán','Giá mua','Giá bán','CP','Lãi lỗ ròng (đ)','Kết quả','Nguyên nhân'].map(t=><th key={t}>{t}</th>)}</tr></thead>
   <tbody>{trades.slice(-100).reverse().map(t=><tr key={t.symbol+t.exitDate}><td>{t.symbol}</td><td>{t.entryDate}</td><td>{t.exitDate}</td>
    <td>{money(t.entry)}</td><td>{money(t.exit)}</td><td>{t.shares}</td><td>{money(t.netPnl)}</td><td>{pct(t.returnPct)}</td><td>{exitNames[t.reason]??t.reason}</td></tr>)}</tbody></table></div>
  <details><summary>Quyết định từng mã sau đóng cửa</summary>
   <div className="table-scroll"><table><thead><tr><th>Mã</th><th>Ngày</th><th>Scanner</th><th>T+</th><th>Điểm</th><th>Thiết lập</th><th>Lý do</th></tr></thead>
    <tbody>{filtered.slice(-100).reverse().map(x=><tr key={x.symbol+x.day}><td>{x.symbol}</td><td>{x.day}</td><td>{label(x.scanner)}</td><td>{label(x.focus)}</td>
     <td>{x.priority}</td><td>{x.strategy}</td><td>{x.reason||'Đã ghi ticket'}</td></tr>)}</tbody></table></div>
  </details>
 </details>;
}
