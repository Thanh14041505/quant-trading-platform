import {Compact} from '../decision/Compact';
import StockCard from './StockCard';
import type {Signal} from './profile';
import {horizonPlan,pickPlan,scannerPlan,type CandidatePlan} from './candidate-plan';
import type {Pick} from '../recommend/engine';
import type {RecommendReport} from '../recommend/engine';
import {IncomeBasket} from './IncomeBasket';

// Ba rổ đọc thẳng từ báo cáo Khuyến nghị: không tính lại, không nới điều kiện.
interface Item{symbol:string;reason:string;industry:string|null;plan:CandidatePlan;inRange:boolean}
export default function Baskets({report,leading,onOpen}:{report:RecommendReport|null|undefined;leading:string[];onOpen:(symbol:string)=>void}){
  if(!report)return <p className="hz-empty">Chưa có báo cáo khuyến nghị. <a href="#recommend">Mở Khuyến nghị tổng hợp</a> để tạo ba rổ.</p>;
  const decisions=new Map(report.decisionRun?.records.map(row=>[row.symbol,row]));
  const pick=(p:Pick):Item=>{
    const decision=p.category==='tplus'?decisions.get(p.symbol):undefined;
    return {symbol:p.symbol,reason:p.reasons[0]??p.strategy,industry:p.sector?.name??null,
      plan:decision?scannerPlan(decision):pickPlan(p),inRange:decision?decision.finalStatus==='READY':p.rangeEntry?.state==='IN_RANGE'};
  };
  const unique=(items:Item[])=>[...new Map(items.map(i=>[i.symbol,i])).values()];
  const long=(report.horizonRun?.records??report.horizonRecords??[])
    .filter(r=>(r.horizon==='HOLD_VALUE'||r.horizon==='INCOME')&&(r.status==='IN_RANGE'||r.status==='WATCH'))
    .sort((a,b)=>Number(b.status==='IN_RANGE')-Number(a.status==='IN_RANGE'));
  const allBaskets:[string,Item[]][]=[
    ['Lướt T+',unique(report.tplus.map(pick))],
    ['Trung hạn',unique([...report.accumulate,...report.hold].map(pick))],
    ['Dài hạn và cổ tức',unique(long.map(r=>({symbol:r.symbol,reason:r.status==='IN_RANGE'?'Trong vùng nghiên cứu':'Theo dõi',industry:null,plan:horizonPlan(r),inRange:r.status==='IN_RANGE'})))],
  ];
  const baskets=report.longBasket?allBaskets.slice(0,2):allBaskets;
  return <><h3>Ứng viên theo mục tiêu <small>· Báo cáo {report.asOf}{report.provisional?', tạm tính':''}</small></h3>
    <Compact size={6} name="ứng viên theo mục tiêu" identify={x=>[x.symbol,x.industry,x.reason].join(' ')}
     groups={baskets.map(([label,items],i)=>({label,tone:['sky','mint','lilac'][i],items:items.map(x=>({...x,label}))}))}>
     {page=><ul className="hz-cards hz-baskets">{page.map(x=>{
       const signals:Signal[]=[{source:x.label,verdict:x.inRange?'support':'neutral',headline:x.reason,plan:x.plan}];
       if(x.label==='Lướt T+'){
         const dates=report.dividendNotices?.[x.symbol];
         if(!dates||dates.length)signals.push({source:'Lịch quyền',verdict:dates?'against':'missing',
           headline:dates?'Cổ tức trong 5 ngày làm việc tới · GDKHQ '+dates.join(', '):'Thiếu lịch quyền cùng phiên'});
       }
       if(leading.includes(x.symbol))signals.push({source:'Dẫn dắt',verdict:'support',headline:'Có trong Nên xem trước'});
       return <StockCard key={x.label+x.symbol} symbol={x.symbol} industry={x.industry} signals={signals} onOpen={onOpen}/>;
     })}</ul>}
    </Compact>
    {report.longBasket&&<IncomeBasket result={report.longBasket} onOpen={onOpen}/>}
    <small className="hz-empty">Ứng viên chưa phải lệnh mua: mở mã để xem điểm vào và điểm cắt lỗ.</small></>;
}
