import {useState} from 'react';
import type {Analysis} from '../model';
import type {RecommendReport} from './engine';

export default function TrendMatrix({analyses,report}:{analyses:Analysis[];report:RecommendReport}){
 const [filter,choose]=useState(0);
 const names=['Tất cả','Vừa vào UPTREND (D)','PULLBACK trong UPTREND (W)','TURNING_UP (W)','TOP (D hoặc W)'];
 // Worker chỉ tính ma trận khi bật cờ, nên panel phải nói rõ thay vì hiện cả bảng «Thiếu».
 if(analyses.length&&!analyses.some(a=>a.trendMatrix))return <section className="panel">
  <h3>Ma trận xu hướng</h3>
  <p>Chưa tính ma trận xu hướng. Bật «Tính ma trận xu hướng» trong Cài đặt, rồi quét lại.</p>
 </section>;
 const rows=analyses.filter(({trendMatrix:t})=>!filter||t&&[true,t.D.changedRecently&&t.D.state==='UPTREND',
  t.D.state==='PULLBACK'&&t.W.state==='UPTREND',t.W.state==='TURNING_UP',
  t.D.state==='TOP'||t.W.state==='TOP'][filter]);
 return <section className="panel">
  <h3>Ma trận xu hướng · {rows.length} mã</h3>
  <label>Lọc nhanh <select value={filter} onChange={e=>choose(+e.target.value)}>
   {names.map((name,i)=><option key={name} value={i}>{name}</option>)}</select></label>
  <p>Mở từng ô để xem lý do và ngày bắt đầu. Dấu ≥ cho biết đã chạm giới hạn lịch sử.</p>
  <div className="table-scroll"><table><thead><tr>{['Mã','D','W','M','RS','Ngành','Dòng tiền'].map(k=><th key={k}>{k}</th>)}</tr></thead>
   <tbody>{rows.map(a=>{
    const symbol=a.row.symbol,alpha=report.alpha?.get(symbol);
    return <tr key={symbol}><th>{symbol}</th>{(['D','W','M'] as const).map(f=>{
     const t=a.trendMatrix?.[f];
     return <td key={f}>{t?<details><summary>{t.state}{t.changedRecently?' · mới':''}</summary>
       {t.since&&<p>{t.capped?'≥ ':''}{t.ageBars} nến · từ {t.since}</p>}
       {t.evidence.map(e=><p key={e}>{e}</p>)}</details>:'Thiếu'}</td>;
    })}<td>{alpha?.rank?.rating?.toFixed(1)??'Thiếu'}</td><td>{alpha?.sector?.grade??'C · thiếu'}</td>
     <td>{alpha?.flow?.state??'Thiếu'}</td></tr>;
   })}</tbody></table></div>
 </section>;
}
