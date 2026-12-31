import {useState} from 'react';
import {REGIMES} from '../overview/regime-lab';
import {compareDays} from './adaptive.mjs';
import {exitLabels,familyById,exitWarning} from './family-exits.mjs';
import {styles} from './price-style.mjs';
import {phases,pct,tone} from './RadarStudy.jsx';

const delta=n=>pct(n,' đpt');
const controls={original:'Top 5 cũ',top:'Top 5 có hạ hạng',adaptive:'Quy tắc chọn trước'};
export function Phase({state,change,all=false}){
 return <label>Pha VNINDEX<select value={state} onChange={e=>change(e.target.value)}>
  {all&&<option value="">Tất cả 5 trạng thái</option>}
  {phases.map(k=><option key={k} value={k}>{REGIMES[k]}</option>)}
 </select></label>;
}

export function PriorityCheck({report}){
 const [state,select]=useState(''),[period,segment]=useState(''),[name,pick]=useState('top');
 const days=report.walk.days.filter(d=>(!state||d.state===state)&&(!period||d.fold===Number(period)));
 const s=compareDays(days,name);
 const signalDays=days.filter(d=>d[name].signals).reverse();
 return <>
 <div className="ql-line">
  <Phase state={state} change={select} all/>
  <label>Kỳ kiểm tra<select value={period} onChange={e=>segment(e.target.value)}><option value="">Cả ba đoạn</option>
   {report.dates.map((d,i)=><option key={d} value={i+1}>{i+1} · từ {d}</option>)}</select></label>
  <label>Cách chọn<select value={name} onChange={e=>pick(e.target.value)}>{Object.entries(controls).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
 </div>
 <div className="ql-metrics rd-summary">
  <span>Ngày khớp / ngày cả rổ báo<b>{s.days} / {s.offered}</b></span>
  <span>Ròng · SL 2 ATR<b>{pct(s.net)}</b></span>
  <span>So toàn bộ cùng ngày<b>{delta(s.all.delta)}</b></span>
  <span>So nhóm qua lọc<b>{delta(s.liquid.delta)}</b></span>
 </div>
 <p className="walk-note">{!s.n?'Chưa có mẫu khớp.':s.days<30?'Dưới 30 ngày có khớp, chưa đủ mẫu để kết luận.':
  s.net>0&&s.liquid.delta>0&&s.all.delta>0&&s.heavy>0&&s.without>0?'Nhỉnh hơn hai nhóm đối chứng trong mẫu này. Cần theo dõi thêm phiên mới.':'Chưa có lợi thế ổn định so với hai nhóm đối chứng.'}
  {' '}{s.n}/{s.signals} lượt khớp · {s.miss} bỏ mua · {s.signals-s.n-s.miss} chưa thoát trong đoạn · phí đôi {pct(s.heavy)} · bỏ ngày lời nhất {pct(s.without)} · so VNINDEX {delta(s.excess)}.</p>
 <p><b>Thay cách bán trên cùng điểm mua</b> · {s.exit.n} lượt trên {s.exit.days} ngày đủ dữ liệu. SL gốc {pct(s.exit.base)} · chọn trước theo họ {pct(s.exit.net)}.</p>
 <div className="radar-scroll"><table aria-label="Đối chứng theo trạng thái"><thead><tr>
  <th>Trạng thái</th><th>Ngày khớp</th><th>Ròng nhóm chọn</th><th>Tất cả cùng ngày</th><th>Qua lọc cùng ngày</th><th>So nhóm qua lọc</th><th>Thoát theo họ / gốc ghép</th>
 </tr></thead><tbody>{(state?[state]:phases).map(k=>{
  const t=compareDays(days.filter(d=>d.state===k),name);
  return <tr key={k}><td>{REGIMES[k]}</td><td>{t.days}/{t.offered}</td>
   <td className={tone(t.net)}>{pct(t.net)}<small>{t.n} lượt</small></td><td>{pct(t.all.net)}</td><td>{pct(t.liquid.net)}</td>
   <td className={tone(t.liquid.delta)}>{delta(t.liquid.delta)}</td><td>{pct(t.exit.net)} / {pct(t.exit.base)}<small>{t.exit.n} lượt</small></td></tr>;
 })}</tbody></table></div>
 <details><summary>Xem {signalDays.length} ngày có lựa chọn</summary>
  <div className="radar-scroll"><table aria-label="Kiểm tra theo ngày"><thead><tr><th>Phiên báo</th><th>Mã · quy tắc · ròng gốc</th><th>Nhóm chọn</th><th>Tất cả</th><th>Qua lọc</th></tr></thead>
  <tbody>{signalDays.map(d=><tr key={d.date}><td>{d.date}<small>{REGIMES[d.state]}</small></td>
   <td>{(name==='original'?d.originalCodes:name==='adaptive'?d.methods:d.codes).map(t=><small key={t.symbol}>{t.symbol} · {t.id} · {pct(t.net)}</small>)}</td>
   <td>{pct(d[name].net)}</td><td>{pct(d.all.net)}</td><td>{pct(d.liquid.net)}</td></tr>)}</tbody></table></div>
 </details>
 <p>Đầu mỗi đoạn khóa bằng chứng từ lệnh đã đóng trước đó. Mỗi ngày lấy tín hiệu đã xuất hiện, một lượt mỗi mã. Top 5 lấy tối đa hai mã mỗi ngành. Quy tắc chọn trước lấy mọi mã báo đúng phương pháp đã chọn, không giới hạn năm mã. Bỏ các tín hiệu không đủ 10 phiên sau khi mua đến hết đoạn. So với cả rổ báo và nhóm đủ giá, GTGD20 ước tính đạt ngưỡng vào, không cảnh báo. Ròng đều mã trong ngày rồi đều các ngày khớp. Mở phiên kế, bán sớm nhất T+3, hạn 10 phiên. Các cửa sổ có thể chồng nhau. Đây là hiệu quả tín hiệu, chưa tính vốn danh mục. Không dùng vé Scanner hoặc BCTC hiện tại cho quá khứ.</p>
 </>;
}

export function ExitStudy({report,styleMode}){
 const [state,select]=useState(report.current),[kind,filter]=useState('trend'),[query,search]=useState('');
 const families=Object.values(report.walk.families).filter(g=>g.state===state);
 const symbol=query.trim().toUpperCase();
 const target=symbol&&report.stocks.find(p=>p.symbol===symbol);
 const shape=target?.style?.kind??kind;
 const rows=styleMode?families.flatMap(g=>g.byStyle.filter(t=>t.kind===shape).map(t=>({...t,family:g.family}))):families;
 rows.sort((a,b)=>Number(b.n>=30)-Number(a.n>=30)||Number(b.n>0)-Number(a.n>0)||(styleMode?b.equal-a.equal:b.lift-a.lift)||b.n-a.n);
 return <>
 <div className="ql-line">
  <Phase state={state} change={select}/>
  {styleMode&&<><label>Đặc tính khi báo<select value={shape} onChange={e=>{filter(e.target.value);search('');}}>
   {Object.entries(styles).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
   <label>Tra đặc tính mã<input value={query} placeholder="VD ACB" onChange={e=>search(e.target.value)}/></label></>}
 </div>
 {styleMode?<p>{symbol&&!target?'Nhập đầy đủ mã trong rổ. ':''}{target?.style&&<b>{target.symbol} · {styles[shape]} · ATR {target.style.atr.toFixed(1)}% · ADX {target.style.adx.toFixed(1)} · hiệu suất đường giá {target.style.eff.toFixed(2)}. </b>}
  Mỗi điểm báo trong quá khứ được phân loại ngay lúc đó. Biến động cao khi ATR14 ≥4% giá. Xu hướng khi ADX14 ≥25 và hiệu suất đường giá 60 phiên ≥0,25. Đi ngang khi ADX &lt;20 và hiệu suất &lt;0,20. Còn lại là chuyển tiếp. Các mã bên phải có cùng đặc tính hiện nay.</p>:
 <p>Gộp các tín hiệu trùng họ của một mã, cách nhau ít nhất 22 phiên. Trước mỗi đoạn, so 6 cách bán trên cùng điểm mua. Giữ SL gốc nếu thiếu 30 lượt, 5 cụm hoặc chưa có phương án vượt chuẩn. Bấm tên họ để xem ba lần chọn và kết quả thử cho kỳ tới.</p>}
 {!rows.length?<p>Chưa có điểm mua đủ thời gian trong nhóm này.</p>:
 <div className="radar-scroll"><table aria-label={styleMode?'Kết quả theo đặc tính':'Kiểm định cách thoát'}><thead><tr>
  <th>Họ chiến thuật</th>{(styleMode?['Lượt · cụm','Ròng gốc','Đều cụm','So VNINDEX','Phí đôi','Đang báo cùng đặc tính']:
   ['Cách bán kỳ tới','Ròng chọn trước','Gốc cùng mẫu','Chênh đều cụm','So VNINDEX','Phí đôi']).map(h=><th key={h}>{h}</th>)}
 </tr></thead><tbody>{rows.map(g=>{
  const active=styleMode&&state===report.current?report.stocks.filter(p=>p.style?.kind===shape&&p.latest.ids.some(id=>familyById[id]===g.family)):[];
  return <tr key={g.family}><td>{styleMode?<>{g.family}{g.n<30&&<small className="risk">Ít mẫu</small>}</>:
   <details><summary>{g.family}</summary>
    {g.folds.map(f=><small key={f.fold}>Đoạn {f.fold} · {f.train} lượt trước → {exitLabels[f.key]} · {pct(f.net)} / {f.n} lượt</small>)}
    <b>Kỳ tới · {g.next.n} lượt</b>
    {g.next.choices.map(c=><small key={c.key}>{exitLabels[c.key]} · đều cụm {pct(c.avg)} · hơn gốc {delta(c.lift)} · {c.wins}/{g.next.blocks} cụm thắng</small>)}
   </details>}</td>
   {styleMode?<><td>{g.n} · {g.blocks}</td><td>{pct(g.net)}</td><td className={tone(g.equal)}>{pct(g.equal)}</td></>:
   <><td><b>{exitLabels[g.next.key]}</b><small>{g.next.trained?'Đã so 6 cách':'Thiếu mẫu, dùng gốc'}</small>
     <small className={exitWarning(g)?'risk':'good'}>{exitWarning(g)??'Bộ chọn vượt đối chứng trong mẫu kiểm tra'}</small></td>
    <td className={tone(g.net)}>{pct(g.net)}<small>{g.n} lượt</small></td><td>{pct(g.base)}</td>
    <td className={tone(g.lift)}>{delta(g.lift)}<small>{g.wins}/{g.blocks} cụm thắng</small></td></>}
   <td className={tone(g.excess)}>{delta(g.excess)}</td><td>{pct(g.heavy)}</td>
   {styleMode&&<td>{state!==report.current?'Khác pha hiện tại':active.map(p=>p.symbol).join(' · ')||'—'}</td>}
  </tr>;
 })}</tbody></table></div>}
 <p>Ròng bình quân lượt đã trừ chi phí. Cụm tính đều theo từng 20 phiên. Chỉ so các điểm mua đủ thời gian thử cả 6 phương án. Cảnh báo dựa trên kết quả của cả bộ chọn qua 3 đoạn, cách bán kỳ tới có thể khác. T+5, T+10 và T+20 bán theo thời gian, không có SL. Chênh VNINDEX dùng giá mở ngày vào và mở ngày thoát cuối, gần đúng khi bán trong phiên hoặc bán từng phần. Cột kỳ tới là giả thuyết nghiên cứu.</p>
 </>;
}
