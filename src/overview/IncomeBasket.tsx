import type {longBasket} from './long-basket';

const number=(value:number)=>value.toLocaleString('vi-VN',{maximumFractionDigits:2});

export function IncomeBasket({result,onOpen}:{result?:ReturnType<typeof longBasket>;onOpen:(symbol:string)=>void}){
  return <section aria-label="Dài hạn và cổ tức">
    <h3>Dài hạn và cổ tức</h3>
    {!result?<p>Chờ báo cáo cùng phiên để xếp hạng.</p>:!result.passed
      ?<p>Chưa có mã đạt đủ tiêu chí trong {result.checked} ứng viên có lịch cổ tức và giá. Kiểm tra hồ sơ cơ bản còn thiếu ở Fundamental & Hold.</p>
      :<><p>Hiện {result.rows.length}/{result.passed} mã đạt trong {result.checked} ứng viên có lịch cổ tức và giá.</p>
      <div className="hz-scroll"><table>
        <thead><tr><th>Mã</th><th>Lợi suất</th><th>ROE</th><th>Định giá / tham chiếu</th></tr></thead>
        <tbody>{result.rows.map(row=><tr key={row.symbol}><th scope="row"><button type="button" onClick={()=>onOpen(row.symbol)}>{row.symbol}</button></th>
          <td>{number(row.yieldPct)}%</td><td>{number(row.roe)}%</td><td>{row.metric==='pb'?'P/B':'P/E'} · {number(row.ratio)}×</td></tr>)}</tbody>
      </table></div></>}
    <details><summary>Tiêu chí lọc và thứ tự</summary>
      <p>Cần cổ tức đều 3 năm, lợi suất 4% đến dưới 10%, không có cảnh báo chi trả, đạt chất lượng ngành và định giá không vượt tham chiếu. Doanh nghiệp ngoài ngân hàng cần ROE từ 15% và có số nợ vay trên vốn chủ. Ngân hàng dùng P/B, ROE từ 12%, nợ xấu dưới 3% và bao phủ từ 60%.</p>
      <p>Xếp theo định giá so với tham chiếu, rồi lợi suất, ROE và chỉ tiêu nợ trong nhóm tương ứng.</p>
    </details>
  </section>;
}
