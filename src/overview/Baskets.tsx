import {IncomeBasket} from './IncomeBasket';
import {Compact,Note,Tag} from '../decision/Compact';
import type {RecommendReport} from '../recommend/engine';

// Ba rổ đọc thẳng từ báo cáo Khuyến nghị: không tính lại, không nới điều kiện.
interface Item{symbol:string;reason:string}
export default function Baskets({report,leading,onOpen}:{report:RecommendReport|null|undefined;leading:string[];onOpen:(symbol:string)=>void}){
  if(!report)return <p className="hz-empty">Chưa có báo cáo khuyến nghị. <a href="#recommend">Mở Khuyến nghị tổng hợp</a> để tạo ba rổ.</p>;
  const pick=(p:{symbol:string;reasons:string[]}):Item=>({symbol:p.symbol,reason:p.reasons[0]??''});
  const unique=(items:Item[])=>[...new Map(items.map(i=>[i.symbol,i])).values()];
  const baskets:[string,Item[]][]=[
    ['Lướt T+',unique(report.tplus.map(pick))],
    ['Trung hạn',unique([...report.accumulate,...report.hold].map(pick))],
  ];
  return <><h3>Ứng viên theo mục tiêu (báo cáo {report.asOf}{report.provisional?', tạm tính':''})</h3>
    <Compact name="ứng viên theo mục tiêu" identify={x=>x.symbol+' '+x.reason}
     groups={baskets.map(([label,items],i)=>({label,tone:['sky','mint','lilac'][i],items:items.map(x=>({...x,label}))}))}>
     {page=><table><thead><tr><th>Mã</th><th>Mục tiêu</th><th className="ql-text">Lý do theo dõi</th></tr></thead>
     <tbody>{page.map(x=><tr key={x.label+x.symbol}><td><button onClick={()=>onOpen(x.symbol)}>{x.symbol}</button>
     {leading.includes(x.symbol)&&<Tag tone="mint">Dẫn dắt</Tag>}</td>
     <td>{x.label}</td><td className="ql-text"><Note text={x.reason}/></td></tr>)}</tbody></table>}
    </Compact>
    <IncomeBasket result={report.longBasket} onOpen={onOpen}/>
    <small className="hz-empty">Ứng viên chưa phải lệnh mua: mở mã để xem điểm vào và điểm cắt lỗ.</small></>;
}
