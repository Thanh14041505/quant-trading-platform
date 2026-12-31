import {REGIMES} from '../overview/regime-lab';
import {sections,leaders} from './priorities.mjs';
import {leads} from './radar-view.mjs';
import {resilient} from './regime-audit.mjs';
import {methods} from './radar-rules.mjs';

export const rules=Object.fromEntries(methods.map(m=>[m.id,m]));
export const phases=Object.keys(REGIMES);
export const pct=(n,unit='%')=>Number.isFinite(n)?(n>0?'+':'')+n.toFixed(2)+unit:'—';
export const tone=n=>n>0?'good':n<0?'bad':'';

export function Selection({report,stock,clear,state}){
 return <details key={stock?.symbol||'all'} open={stock?true:undefined} className="rd-validation">
 <summary>Chọn trước rồi mới đo · {stock?stock.symbol+' / '+(stock.industry||'Chưa có ngành'):'Kết quả trên cả rổ'}</summary>
 {stock&&<div className="rd-tools"><button onClick={clear}>Về cả rổ</button>
  <span>{REGIMES[state]} · quy tắc riêng kỳ tới (đối chứng chỉ theo mã) {stock.picks[state]||'chưa chọn'}</span>
  {state===report.current&&<span>Báo phiên chốt · {stock.latest.ids.join(', ')||'không có'}</span>}</div>}
 <p>Trước mỗi đoạn, chọn độc lập theo mã và theo ngành từ các lệnh đã đóng. Đo từ {report.dates.join(' · ')}. Mỗi lệnh có trọng số bằng nhau. Bộ lọc tín hiệu phía trên không thay đổi lựa chọn đã chốt.</p>
 {stock&&<p>Ba dòng trong mỗi ô tương ứng ba đoạn. Dấu — là bỏ qua. {stock.industry?'Dòng ngành tính cả nhóm, dòng cuối áp dụng quy tắc ngành riêng cho '+stock.symbol+'.':'Thiếu phân ngành nên chỉ xét riêng mã.'}</p>}
 {sections(report,stock).map(([title,rows])=><div key={title}><strong>{title}</strong><div className="ql-metrics">{phases.map(r=>{
  const picks=rows.filter(v=>v.state===r),trades=picks.filter(v=>v.s),n=trades.reduce((s,v)=>s+v.s.n,0);
  const value=k=>n?trades.reduce((s,v)=>s+v.s[k]*v.s.n,0)/n:null;
  return <span className={state===r?'chosen':''} key={r}>{REGIMES[r]}<b className={tone(value('net'))}>{pct(value('net'))} · {n} lệnh</b>
   {picks.length?trades.length+'/'+picks.length+' lượt chọn có lệnh':'Không chọn quy tắc'}<br/>So chỉ số {pct(value('excess'),' đpt')}<br/>Chốt nửa {pct(value('half'))}
   {stock&&[1,2,3].map(i=>{
    const f=picks.filter(p=>p.fold===i),count=f.reduce((v,t)=>v+(t.s?.n||0),0);
    const avg=count?f.reduce((v,t)=>v+(t.s?t.s.n*t.s.net:0),0)/count:null;
    return <small key={i} title={report.dates[i-1]}>{i} · {f[0]?.id??'—'} {f.length>0&&(count?pct(avg)+' / '+count:'chưa có lệnh')}</small>;
   })}</span>;
 })}</div></div>)}
 <p>Chọn riêng cần ≥5 lệnh, ≥3 cụm, còn dương khi bỏ lệnh tốt nhất, gấp đôi chi phí và hơn chỉ số. Theo ngành dùng điều kiện nền của bảng dẫn đầu. Không cộng thành lợi nhuận tài khoản.</p>
 </details>;
}

const metrics={net:'Ròng gốc',excess:'Hơn VNINDEX',block:'Đều theo cụm',without:'Bỏ cụm lời nhất',base:'SL 2 ATR',half:'Chốt nửa 1R',five:'T+5',ten:'T+10',twenty:'T+20',ma:'Mất MA20'};
const metric=(cell,key)=>key==='block'?cell?.audit?.net:key==='without'?cell?.audit?.without:
 ['net','excess'].includes(key)?cell?.[key]:cell?.audit?.pair?.[key];
export function Comparison({report,state,ids,industry,query,select,measure,change}){
 const ticker=query.trim().toUpperCase(),stock=ticker&&report.stocks.find(s=>s.symbol===ticker);
 if(ticker&&!stock)return <p>Nhập chính xác mã trong rổ.</p>;
 const get=(id,phase)=>{
  const key=phase+'|'+id;
  return stock?stock.cells[key]:industry?report.sectors[industry+'|'+key]:report.pool[key];
 };
 const paired=!['net','excess','block','without'].includes(measure);
 const sample=t=>paired?t?.audit?.pair?.n:t?.n;
 const ranked=methods.filter(m=>ids.has(m.id)).map(m=>{
  const t=get(m.id,state),v=metric(t,measure);
  return {...m,v,grade:v==null?0:sample(t)<10?1:resilient(t)?3:2};
 }).sort((a,b)=>b.grade-a.grade||(b.v??0)-(a.v??0));
 return <>
  <div className="rd-tools"><b>{stock?stock.symbol+' · '+(stock.industry||'thiếu ngành'):industry||'Toàn rổ'}</b>
  <label>Xếp theo <select value={measure} onChange={e=>change(e.target.value)}>
   {Object.entries(metrics).map(([k,v])=><option key={k} value={k}>{v}{!['net','excess','block','without'].includes(k)?' · cùng điểm mua':''}</option>)}
  </select></label><span>{ranked.filter(r=>r.grade===3).length} quy tắc bền theo cụm · {REGIMES[state]}</span></div>
  <p>Ưu tiên mẫu ≥10 lệnh và kết quả gốc bền theo cụm, sau đó sắp theo chỉ tiêu. Bấm tên trạng thái để đổi cột.</p>
  <p>{paired?'Chỉ các điểm mua đủ thời gian thử cả 6 cách bán, mỗi lệnh một phiếu. T+5/10/20 bán mở cửa, không SL. MA20 kèm SL và hạn 10 phiên. Đây là đối chứng cùng đầu vào, các cửa sổ dài có thể chồng nhau.':
  'Ròng gốc bình quân đều theo mã. Cụm 20 phiên tính đều theo cụm ngày báo, tránh một đợt hồi nhiều mã lấn át. Bền khi ≥10 lệnh, ròng gốc dương cả khi phí đôi, vượt chỉ số, ≥5 cụm, ≥2 đoạn dương, ròng và chênh VNINDEX theo cụm dương, bỏ cụm lời nhất vẫn lãi, không quá nửa lệnh cùng ngày.'}</p>
  <div className="radar-scroll"><table aria-label="Quy tắc theo năm trạng thái"><thead><tr><th>Quy tắc</th>
   {phases.map(r=><th key={r}><button aria-pressed={state===r} onClick={()=>select(r)}>{REGIMES[r]}{r===report.current?' •':''}</button></th>)}
  </tr></thead><tbody>{ranked.map(m=><tr key={m.id}>
   <td><details><summary>{m.label}</summary>{m.note}<small>{m.id} · {m.family}</small></details></td>
   {phases.map(r=>{
    const t=get(m.id,r),a=t?.audit,p=a?.pair,value=metric(t,measure);
    return <td key={r} className={state===r?'chosen':''}>{value!=null?<><b className={sample(t)>=10?tone(value):''}>{pct(value,measure==='excess'?' đpt':'%')}</b>
     {paired?<><small>{p.n}/{t.n} lệnh ghép</small><small>SL {pct(p.base)} · ½ {pct(p.half)}</small>
      <small>5 / 10 / 20 phiên</small><small>{[p.five,p.ten,p.twenty].map(n=>pct(n)).join(' / ')}</small>
      <small>MA20 {pct(p.ma)} · VNINDEX T+10 {pct(p.index)}</small></>:<>
     <small>{t.n} lệnh · {a.days} ngày · {t.blocks} cụm</small>
     <small>Gốc {pct(t.net)} · so chỉ số {pct(t.excess,' đpt')}</small>
     <small>Đều cụm {pct(a.net)} · so chỉ số {pct(a.excess,' đpt')}</small>
     <small>Bỏ cụm lời nhất {pct(a.without)}</small>
     <small>Đông nhất {a.peak} lệnh · {a.day}</small>
     <small>Phí ×2 {pct(t.heavy)} · chốt ½ {pct(t.half)}</small>
     <small className={resilient(t)?'good':'risk'}>{resilient(t)?'Bền theo cụm':'Cần kiểm tra'} · {a.up}/{t.blocks} cụm lãi · {stock?t.positive+'/'+t.folds+' đoạn dương':t.count+' mã'}</small></>}</>:'—'}</td>;
   })}
  </tr>)}</tbody></table></div>
 </>;
}

export function Industries({report,state,ids,sectors,inspect,pick}){
 const groups=['',...sectors].map(name=>{
  const byState=Object.fromEntries(phases.map(k=>[k,leads(report,name,k,ids)]));
  const count=phases.filter(k=>byState[k].length).length;
  return {name,byState,count};
 }).sort((a,b)=>Number(!b.name)-Number(!a.name)||Number(!!b.byState[state].length)-Number(!!a.byState[state].length)||b.count-a.count);

 return <>
 <p>Quy tắc có ròng cao nhất qua lọc ngành (≥4 mã, ≥15 lệnh, ≥3 cụm, đa số mã lãi, hơn VNINDEX, chịu phí đôi và bỏ mã tốt nhất). Toàn rổ cần 10 mã và 30 lệnh. Đưa ngành có kết quả ở {REGIMES[state]} lên trước. Chọn quy tắc để so 5 trạng thái.</p>
 <p>Mã lãi dẫn đầu theo đúng quy tắc, ưu tiên mã đạt lọc, sau đó mẫu từ 3 lệnh rồi ròng. ● đang báo phiên chốt. Chọn mã để xem lịch sử. Đây là xếp hạng sau khi đo.</p>
 <div className="radar-scroll"><table aria-label="Dẫn đầu từng ngành"><thead><tr><th>Ngành</th>{phases.map(k=><th key={k}>{REGIMES[k]}</th>)}</tr></thead>
 <tbody>{groups.map(({name,byState})=><tr key={name}><td>{name||'Toàn rổ'}</td>
 {phases.map(k=>{
  const list=byState[k],best=list[0];
  if(!best)return <td key={k} className={state===k?'chosen':''}>—</td>;
  const top=leaders(report,name,k,best.id);
  return <td className={state===k?'chosen':''} key={k}><button title={rules[best.id].label} onClick={()=>inspect(name,k,best.id)}>{best.id}</button>
   <b className="good"> {pct(best.s.net)}</b>
   <small>{rules[best.id].label}</small>
   <small>{best.s.count} mã · {best.s.n} lệnh · {list.length} quy tắc đạt</small>
   <small className={resilient(best.s)?'good':'risk'}>{resilient(best.s)?'Bền theo cụm':'Chưa bền theo cụm'}</small>
   {top.slice(0,3).map(({stock,row,active})=><button className="rd-leader" key={stock.symbol} onClick={()=>pick(stock,k,best.id)}>
    <b>{active?'● ':''}{stock.symbol}</b> {pct(row.s.net)} · {row.s.n} lệnh{row.pass?' ✓':row.s.n<3?' · ít mẫu':''}</button>)}
   {k===report.current&&top.slice(3).some(t=>t.active)&&<details><summary>Cùng báo · {top.slice(3).filter(t=>t.active).length} mã</summary>{top.slice(3).filter(t=>t.active).map(({stock,row})=>
    <button key={stock.symbol} className="rd-leader" onClick={()=>pick(stock,k,best.id)}>● {stock.symbol} · {pct(row.s.net)} · {row.s.n} lệnh</button>)}</details>}
   {list.length>1&&<details><summary>Thêm {list.length-1} quy tắc</summary>{list.slice(1).map(({id,s})=><div key={id}>
    <button onClick={()=>inspect(name,k,id)}>{id} {pct(s.net)}</button>
    {leaders(report,name,k,id).slice(0,3).map(({stock,row})=><button className="rd-leader" key={stock.symbol} onClick={()=>pick(stock,k,id)}>{stock.symbol} {pct(row.s.net)} · {row.s.n} lệnh</button>)}
   </div>)}</details>}
   </td>;
 })}</tr>)}</tbody></table></div>
 </>;
}
