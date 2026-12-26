import {Pager,Tag} from '../decision/Compact';
const trendTone=(s:string)=>['UPTREND','TURNING_UP','CONFIRMED'].includes(s)?'mint':['DOWNTREND','TOP','SUPPLY'].includes(s)?'red':['FRAGILE','PULLBACK'].includes(s)?'gold':'sky';
import {useState} from 'react';
import type {Analysis} from '../model';
import type {RecommendReport} from './engine';

export default function TrendMatrix({analyses,report}:{analyses:Analysis[];report:RecommendReport}){
 const [query,search]=useState(''),[requested,go]=useState(0);
 const [filter,choose]=useState(0);
 const names=['Tất cả','Vừa vào UPTREND (D)','PULLBACK trong UPTREND (W)','TURNING_UP (W)','TOP (D hoặc W)'];
 // Worker chỉ tính ma trận khi bật cờ, nên panel phải nói rõ thay vì hiện cả bảng «Thiếu».
 if(analyses.length&&!analyses.some(a=>a.trendMatrix))return <section className="panel ql-analysis">
  <h3>Ma trận xu hướng</h3>
  <p>Chưa tính ma trận xu hướng. Bật «Tính ma trận xu hướng» trong Cài đặt, rồi quét lại.</p>
 </section>;
 const rows=analyses.filter(({trendMatrix:t})=>!filter||t&&[true,t.D.changedRecently&&t.D.state==='UPTREND',
  t.D.state==='PULLBACK'&&t.W.state==='UPTREND',t.W.state==='TURNING_UP',
  t.D.state==='TOP'||t.W.state==='TOP'][filter]).filter(a=>a.row.symbol.includes(query.trim().toUpperCase()));
 const page=Math.max(0,Math.min(requested,Math.ceil(rows.length/8)-1));
 return <section className="panel ql-analysis">
  <h3>Ma trận xu hướng · {rows.length} mã</h3>
  <label>Lọc nhanh <select value={filter} onChange={e=>{choose(+e.target.value);go(0);}}>
   {names.map((name,i)=><option key={name} value={i}>{name}</option>)}</select></label> <input type="search" placeholder="Tìm mã" aria-label="Tìm mã trong ma trận" value={query} onChange={e=>{search(e.target.value);go(0);}}/>
  <p>Mở từng ô để xem lý do và ngày bắt đầu. Dấu ≥ cho biết đã chạm giới hạn lịch sử.</p>
  <div className="table-scroll"><table><thead><tr>{['Mã','D','W','M','RS','Ngành','Dòng tiền'].map(k=><th key={k}>{k}</th>)}</tr></thead>
   <tbody>{rows.slice(8*page,8*page+8).map(a=>{
    const symbol=a.row.symbol,alpha=report.alpha?.get(symbol);
    return <tr key={symbol}><th>{symbol}</th>{(['D','W','M'] as const).map(f=>{
     const t=a.trendMatrix?.[f];
     return <td key={f}>{t?<details><summary><Tag tone={trendTone(t.state)}>{t.state}{t.changedRecently?' · mới':''}</Tag></summary>
       {t.since&&<p>{t.capped?'≥ ':''}{t.ageBars} nến · từ {t.since}</p>}
       {t.evidence.map(e=><p key={e}>{e}</p>)}</details>:'Thiếu'}</td>;
    })}<td>{alpha?.rank?.rating?.toFixed(1)??'Thiếu'}</td><td>{alpha?.sector?.grade??'C · thiếu'}</td>
     <td><Tag tone={trendTone(alpha?.flow?.state??'')}>{alpha?.flow?.state??'Thiếu'}</Tag></td></tr>;
   })}</tbody></table></div>{!rows.length&&<p>Không có mã phù hợp bộ lọc.</p>}<Pager count={rows.length} page={page} onPage={go}/>
 </section>;
}
