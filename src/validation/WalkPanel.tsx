import type {walkForward,portfolioStats} from './walk-forward';

const fmt=(n:number|null)=>n==null?'—':n.toFixed(2);
function row(x:ReturnType<typeof portfolioStats>){
 return [x.n,fmt(x.net)+'%',fmt(x.drawdown)+'%',fmt(x.sharpe),fmt(x.profitFactor),fmt(x.expectancy)+'R'].join(' / ');
}
export function WalkPanel({study:s}:{study:ReturnType<typeof walkForward>}){
 return <details open><summary>{s.config.version} · {s.folds.length} kỳ · {s.total} lệnh OOS</summary>
  <p>Khóa bộ lọc R:R tại giá tín hiệu và cách bán theo lợi suất trừ nửa độ sâu sụt giảm trong kỳ học. Dưới 30 lệnh giữ cách cũ. Loại {s.excluded} ticket không có cặp kết quả trong 10 phiên. Giữ riêng từ {s.reservedFrom}.</p>
  <p>So cùng ticket mở phiên sau, dành 1/10 vốn mỗi phiên chia đều cho cặp khớp, tiền không dùng có lợi suất 0. Ghi nhận cuối kỳ. Đây là mô phỏng theo nhóm, có thể đánh giá thấp mức sụt giảm trong kỳ.</p>
  <p>Mỗi ô gồm số lệnh / ròng / drawdown / Sharpe năm / profit factor / kỳ vọng.</p>
  <div className="table-scroll"><table><thead><tr><th>Huấn luyện</th><th>Kiểm tra</th><th>Quy tắc đã khóa</th><th>Hiện hành</th><th>Thử nghiệm</th></tr></thead>
   <tbody>{s.folds.map(f=><tr key={f.from}><td>{f.start} → {f.trainEnd}</td><td>{f.from} → {f.to}</td>
    <td>{f.locked.rr||'Gốc'} · {f.locked.managed?'chia lô':'TP1'} · n={f.fit.n}</td>
    <td>{row(f.baseline)}</td><td>{row(f.candidate)}</td></tr>)}</tbody></table></div>
  <details><summary>Gợi ý hiệu chỉnh từ OOS</summary>
   <p>Đây là giả thuyết cho lần chạy sau. Chỉ áp dụng khi tự chọn trong Cài đặt. MAE giúp đối chiếu đệm, không thay mốc vô hiệu.</p>
   {s.suggestions.map(x=><p key={x.kind}>{x.kind} · n={x.baseline.n} · MAE P75 {fmt(x.mae75)} ATR · {x.proposal?
    'thử lọc từ '+(x.proposal.rule.rr||'ngưỡng cũ')+'R, '+(x.proposal.rule.managed?'chia lô':'bán TP1')+' · '+row(x.proposal.stats):'giữ cấu hình'}</p>)}
  </details>
 </details>;
}
