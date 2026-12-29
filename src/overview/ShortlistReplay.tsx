import {useState} from 'react';
import {REGIMES} from './regime-lab';
import {shortlistReplay} from './shortlist-replay';

const number=(value:number|null)=>value===null?'Thiếu':value.toLocaleString('vi-VN',{maximumFractionDigits:2,signDisplay:'exceptZero'});

function ReplayResults({result}:{result:ReturnType<typeof shortlistReplay>}){
  const rows=[{name:'Toàn kỳ',...result.total},...result.byRegime.map(row=>({name:REGIMES[row.regime],...row}))];
  return <div className="hz-scroll">
    <p>{result.total.excess===null?'Chưa đủ dữ liệu kiểm chứng.':result.total.excess<=0
      ?'Danh sách không hơn rổ chia đều trong mẫu kiểm chứng.':'Danh sách hơn rổ chia đều trong mẫu kiểm chứng.'} {result.skipped} đợt thiếu căn cứ để chấm. Trong các đợt đã chấm, rổ có {result.unfilled} lượt không mua được và {result.lateExits} lượt bán trễ.</p>
    <table aria-label="Kiểm chứng Nên xem trước theo trạng thái"><thead><tr><th>Trạng thái</th><th>Số đợt</th><th>Danh sách (%)</th><th>Rổ chia đều (%)</th><th>So rổ (đpt)</th><th>So VNINDEX (đpt)</th><th>Thêm thưởng Scanner (đpt · số đợt)</th><th>So top điểm Scanner (đpt · số đợt)</th></tr></thead>
      <tbody>{rows.map(row=><tr key={row.name}><th scope="row">{row.name}</th><td>{row.periods}</td><td>{number(row.list)}</td>
        <td>{number(row.basket)}</td><td>{number(row.excess)}</td><td>{number(row.vsIndex)}</td>
        <td>{number(row.scannerDelta)} · {row.scannerPeriods}</td><td>{number(row.rankDelta)} · {row.rankedPeriods}</td></tr>)}</tbody>
    </table>
    <small>Mỗi đợt dùng giá mở phiên sau tín hiệu đến đóng cửa phiên thứ năm. Trừ phí, thuế và trượt giá theo cấu hình cho cả danh sách và rổ. Mã không khớp ở phiên mua tính là giữ tiền mặt (0%); phiên thứ năm không khớp thì bán ở phiên có khớp kế tiếp, còn VNINDEX vẫn đo đúng năm phiên. Sàn thanh khoản dùng giá × khối lượng 20 phiên đến lúc chọn. Mẫu giới hạn trong rổ hiện có và giả định khớp ở mốc giá mô phỏng. Điểm thưởng Scanner chỉ chấm khi có bản quyết định lưu trước giờ mở cửa, đủ mã để so công bằng. Top Scanner lấy điểm Sức mạnh STRENGTH-1 đã lưu cùng phiên.</small>
  </div>;
}

export default function ShortlistReplay({index,quotes,options}:{
  index:Parameters<typeof shortlistReplay>[0];
  quotes:Parameters<typeof shortlistReplay>[1];
  options:Parameters<typeof shortlistReplay>[2];
}){
  const [saved,save]=useState<{index:typeof index;quotes:typeof quotes;options:typeof options;result:ReturnType<typeof shortlistReplay>}>();
  const result=saved?.index===index&&saved.quotes===quotes&&saved.options.floor===options.floor&&
    saved.options.history===options.history&&saved.options.scanHistory===options.scanHistory&&saved.options.costs===options.costs&&saved.options.demo===options.demo?saved.result:null;
  return <section className="ov-card hz" aria-label="Kiểm chứng danh sách theo dõi">
    <h3>Kiểm chứng “Nên xem trước”</h3>
    <button onClick={()=>save({index,quotes,options,result:shortlistReplay(index,quotes,options)})}>Kiểm chứng danh sách trong quá khứ</button>
    {result&&<ReplayResults result={result}/>}
  </section>;
}
