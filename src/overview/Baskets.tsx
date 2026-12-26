import {Compact,Note,Tag} from '../decision/Compact';
import type {RecommendReport} from '../recommend/engine';
import {IncomeBasket} from './IncomeBasket';

// Ba rổ đọc thẳng từ báo cáo Khuyến nghị: không tính lại, không nới điều kiện.
interface Item{symbol:string;reason:string}
export default function Baskets({report,leading,onOpen}:{report:RecommendReport|null|undefined;leading:string[];onOpen:(symbol:string)=>void}){
  if(!report)return <p className="hz-empty">Chưa có báo cáo khuyến nghị. <a href="#recommend">Mở Khuyến nghị tổng hợp</a> để tạo ba rổ.</p>;
  const pick=(p:{symbol:string;reasons:string[]}):Item=>({symbol:p.symbol,reason:p.reasons[0]??''});
  const unique=(items:Item[])=>[...new Map(items.map(i=>[i.symbol,i])).values()];
  const long=(report.horizonRun?.records??report.horizonRecords??[])
    .filter(r=>(r.horizon==='HOLD_VALUE'||r.horizon==='INCOME')&&(r.status==='IN_RANGE'||r.status==='WATCH'))
    .sort((a,b)=>Number(b.status==='IN_RANGE')-Number(a.status==='IN_RANGE'));
  const allBaskets:[string,Item[]][]=[
    ['Lướt T+',unique(report.tplus.map(pick))],
    ['Trung hạn',unique([...report.accumulate,...report.hold].map(pick))],
    ['Dài hạn và cổ tức',unique(long.map(r=>({symbol:r.symbol,reason:`${r.status==='IN_RANGE'?'Trong vùng':'Theo dõi'}: ${r.reason}`})))],
  ];
  const baskets=report.longBasket?allBaskets.slice(0,2):allBaskets;
  return <><h3>Ứng viên theo mục tiêu (báo cáo {report.asOf}{report.provisional?', tạm tính':''})</h3>
    <Compact name="ứng viên theo mục tiêu" identify={x=>x.symbol+' '+x.reason}
     groups={baskets.map(([label,items],i)=>({label,tone:['sky','mint','lilac'][i],items:items.map(x=>({...x,label}))}))}>
     {page=><table><thead><tr><th>Mã</th><th>Mục tiêu</th><th className="ql-text">Lý do theo dõi</th></tr></thead>
     <tbody>{page.map(x=><tr key={x.label+x.symbol}><td><button onClick={()=>onOpen(x.symbol)}>{x.symbol}</button>
     {leading.includes(x.symbol)&&<Tag tone="mint">Dẫn dắt</Tag>}</td>
     <td>{x.label}</td><td className="ql-text"><Note text={x.reason}/></td></tr>)}</tbody></table>}
    </Compact>
    {report.longBasket&&<IncomeBasket result={report.longBasket} onOpen={onOpen}/>}
    <small className="hz-empty">Ứng viên chưa phải lệnh mua: mở mã để xem điểm vào và điểm cắt lỗ.</small></>;
}
