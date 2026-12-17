import {pathStats,type Row} from './path';

const fmt=(n:number|null)=>n==null?'—':n.toFixed(2);
function Evidence({label,sample,before}:{label:string;sample:Row[];before?:string}){
 const s=pathStats(sample,before);
 return <div>
  <b>{label} · n={s.n} · kỳ vọng {fmt(s.expectancy)}R</b>
  {s.n<30?<p>Chưa đủ 30 lệnh đóng để ước lượng.</p>:<>
   <p>P25 / P50 / P75 / P90 · MFE (%) {s.mfe.map(fmt).join(' / ')} · độ lớn MAE (%) {s.mae.map(fmt).join(' / ')} · MAE P75 {fmt(s.atr75)} ATR.</p>
   <div className="table-scroll"><table><thead><tr>{['TP1 trước SL','TP2 sau TP1','1R','1,5R','2R','3R','Đóng vượt cản'].map(k=><th key={k}>{k}</th>)}</tr></thead>
    <tbody><tr>{s.rates.map((r,i)=><td key={i}>{r.rate==null?'Thiếu mẫu':Math.round(100*r.rate)+'% ('+Math.round(100*r.low!)+'–'+Math.round(100*r.high!)+'%)'} · n={r.n}</td>)}</tr></tbody>
   </table></div></>}
 </div>;
}

export function PathPanel({rows,asOf}:{rows:Row[];asOf?:string}){
 const groups=new Map<string,Row[]>();
 for(const row of rows){
  const t=row.ticket,kind=t.limits?.kind;
  if(!kind)continue;
  const label=kind+' · '+t.regime;
  if(!groups.has(label))groups.set(label,[]);
  groups.get(label)!.push(row);
 }
 const today=rows.filter(x=>x.ticket.session===asOf&&x.ticket.limits);
 return <details><summary>Phân vị, xác suất và kỳ vọng trước lệnh</summary>
  <p>Kỳ vọng theo lệnh mở cửa tới TP1, SL hoặc hết hạn. MFE/MAE trong thời gian giữ. Xác suất theo đường giá riêng đến SL gốc hoặc hết kỳ, chỉ xét phiên bán được. Cùng nến ưu tiên SL. TP2 phải có thật và chạm từ phiên sau TP1. Khoảng Wilson 95% mang tính tham khảo vì các mã và thời gian có thể trùng.</p>
  {today.map(({ticket:t})=><Evidence key={t.id} label={t.symbol+' · trước '+asOf}
   sample={rows.filter(x=>x.ticket.limits?.kind===t.limits?.kind&&x.ticket.playbook===t.playbook&&x.ticket.regime===t.regime)} before={asOf}/>)}
  {[...groups].map(([label,sample])=><Evidence key={label} label={label} sample={sample}/>)}
  {[0,25,50,75].map(lo=>{
   const sample=rows.filter(({ticket:t})=>t.resistance!=null&&t.resistance>=lo&&t.resistance<(lo===75?101:lo+25));
   return sample.length?<Evidence key={lo} label={'Cản '+lo+'–'+(lo===75?100:lo+24)} sample={sample}/>:null;
  })}
 </details>;
}
