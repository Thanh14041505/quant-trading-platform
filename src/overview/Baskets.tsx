import type {RecommendReport} from '../recommend/engine';

// Ba rổ đọc thẳng từ báo cáo Khuyến nghị: không tính lại, không nới điều kiện.
interface Item{symbol:string;reason:string}
export default function Baskets({report,leading,onOpen}:{report:RecommendReport|null|undefined;leading:string[];onOpen:(symbol:string)=>void}){
  if(!report)return <p className="hz-empty">Chưa có báo cáo khuyến nghị. <a href="#recommend">Mở Khuyến nghị tổng hợp</a> để tạo ba rổ.</p>;
  const pick=(p:{symbol:string;reasons:string[]}):Item=>({symbol:p.symbol,reason:p.reasons[0]??''});
  const unique=(items:Item[])=>[...new Map(items.map(i=>[i.symbol,i])).values()];
  const long=(report.horizonRun?.records??report.horizonRecords??[])
    .filter(r=>(r.horizon==='HOLD_VALUE'||r.horizon==='INCOME')&&(r.status==='IN_RANGE'||r.status==='WATCH'))
    .sort((a,b)=>Number(b.status==='IN_RANGE')-Number(a.status==='IN_RANGE'));
  const baskets:[string,Item[]][]=[
    ['Lướt T+',unique(report.tplus.map(pick))],
    ['Trung hạn',unique([...report.accumulate,...report.hold].map(pick))],
    ['Dài hạn và cổ tức',unique(long.map(r=>({symbol:r.symbol,reason:`${r.status==='IN_RANGE'?'Trong vùng':'Theo dõi'}: ${r.reason}`})))],
  ];
  return <><h3>Ứng viên theo mục tiêu (báo cáo {report.asOf}{report.provisional?', tạm tính':''})</h3>
    <div className="hz-grid">{baskets.map(([name,items])=><div key={name}><h3>{name} <small>{Math.min(6,items.length)}/{items.length} mã</small></h3>
      {items.length?<ul className="hz-picks">{items.slice(0,6).map(i=><li key={i.symbol}>
        <button onClick={()=>onOpen(i.symbol)}>{i.symbol}</button>
        {leading.includes(i.symbol)&&<em>đang dẫn dắt</em>}<span className="hz-reason" title={i.reason}>{i.reason}</span></li>)}</ul>
        :<p className="hz-empty">Không có mã đạt, hoặc nguồn dữ liệu chưa chạy.</p>}
    </div>)}</div>
    <small className="hz-empty">Ứng viên chưa phải lệnh mua: mở mã để xem điểm vào và điểm cắt lỗ.</small></>;
}
