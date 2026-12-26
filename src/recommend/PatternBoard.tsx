import {Pager} from '../decision/Compact';
import {TechnicalEvidence} from '../structure/TechnicalEvidence';
import {structureView} from '../structure/technical-context';
import {useEffect,useState} from 'react';
import {price,type Analysis} from '../model';
import type {RecommendReport} from './engine';
import type {OpenSetup} from './StructureSetups';
import {alignedEffort,patternAdvice,patternHistory,type Signal} from './pattern-history';
import {EffortReadout} from '../workspace/EffortReadout';
import './pattern-board.css';

const frameName={D:'Ngày',W:'Tuần',M:'Tháng'};
function SignalLine({s}:{s:Signal}){
  return <div className="pattern-event">
    <b className={s.lost?'':s.sign==='tăng'?'positive':'negative'}>{frameName[s.frame]} · {s.name}</b>
    <span className={s.changePct>0?'positive':s.changePct<0?'negative':''}>
      Từ tín hiệu {s.changePct>0?'+':''}{s.changePct.toFixed(2)}%
    </span>
    <small>{s.date} · {s.age?s.age+' phiên trước':'Mới xác nhận'} · đóng {price(s.close)}</small>
    <small>{s.lost?'Đã mất mốc':'Còn giữ mốc'} {price(s.level)}
      {!s.lost&&<> · vô hiệu {price(s.stop)} ({s.sign==='giảm'?'+':'−'}{s.distancePct.toFixed(1)}% từ giá hiện tại)</>}</small>
    <TechnicalEvidence context={s.atSignal} title="Khi xác nhận"/>
    {s.current!==s.atSignal&&!s.lost&&<TechnicalEvidence context={s.current} title="Hiện tại"/>}
  </div>;
}
const trend=(ok:boolean|null,period:string)=>ok==null?'Thiếu MA20 '+period:(ok?'Giữ':'Dưới')+' MA20 '+period;
const pos=(value:number|null,n:number)=>n+'P '+(value==null?'—':Math.round(value*100)+'%');
function readRow(a:Analysis,report:RecommendReport,hold:Map<string,[number,number]|null>){
  const symbol=a.row.symbol,t=report.tplusExecution.get(symbol);
  if(!t||(t.excluded&&!t.patternOnly)||a.feed.sessionDate!==report.asOf||a.priceBasis?.provisional||
    a.feed.priceBasis==='RAW_OHLC'||a.feed.priceBasis==='UNVERIFIED')return null;
  const h=patternHistory(a.feed,a.technical.config);
  if(h.day!==report.asOf)return null;
  const events=[h.D,h.W,h.M].filter((s):s is Signal=>!!s).sort((x,y)=>x.age-y.age);
  if(!events.length)return null;
  const e=alignedEffort(a.feed,a.priceVolume?.session===h.day?a.priceVolume.effort:undefined);
  const zone=hold.get(symbol);
  const advice=patternAdvice(h,e,t,!!zone&&h.price>=zone[0]&&h.price<=zone[1]);
  const primary=events.find(s=>!s.lost);
  const view=primary?frameName[primary.frame]+' · '+structureView(primary.current,e,primary.sign==='tăng'):
    'Xác nhận đã mất hiệu lực. Chờ một cấu trúc mới.';
  const supported=primary?.current.aligned||primary?.current.matched;
  const sameFlow=primary?.sign==='tăng'?e.supportive:e.caution;
  const priority=!primary?0:primary.current.conflict?1:supported&&sameFlow?4:supported?3:2;
  return {symbol,h,e,advice,events,view,priority};
}
type Row=NonNullable<ReturnType<typeof readRow>>;
interface Snapshot {report:RecommendReport;analyses:Analysis[];done:number;rows:Row[]}

// Do not block input while replaying older D/W/M signals for a large scan.
// Publish only a complete ranking for the current report, never a stale batch.
function usePatternRows(analyses:Analysis[],report:RecommendReport){
  const [result,setResult]=useState<Snapshot>();
  useEffect(()=>{
    if(report.provisional)return;
    const hold=new Map(report.hold.map(p=>[p.symbol,p.buyZone]));
    const rows:Row[]=[];
    let i=0,timer=0;
    function step(){
      const until=performance.now()+10;
      while(i<analyses.length){
        const r=readRow(analyses[i++],report,hold);
        if(r)rows.push(r);
        if(performance.now()>=until)break;
      }
      if(i<analyses.length){
        setResult({report,analyses,done:i,rows:[]});
        timer=window.setTimeout(step,0);
      }else{
        rows.sort((a,b)=>a.events[0].age-b.events[0].age||b.priority-a.priority||a.symbol.localeCompare(b.symbol));
        setResult({report,analyses,done:i,rows});
      }
    }
    timer=window.setTimeout(step,0);
    return ()=>window.clearTimeout(timer);
  },[analyses,report]);
  return result?.report===report&&result.analyses===analyses?result:{done:0,rows:[] as Row[]};
}

export function PatternBoard({analyses,report,onOpen}:{analyses:Analysis[];report:RecommendReport;onOpen?:OpenSetup}){
  const [filter,choose]=useState(''),[requested,go]=useState(0);
  const {rows,done}=usePatternRows(analyses,report);
  const visible=rows.filter(r=>!filter||(r.events[0].lost?'lost':r.events[0].sign)===filter);
  const page=Math.max(0,Math.min(requested,Math.ceil(visible.length/4)-1));
  const latest=rows.filter(r=>!r.events[0].lost);
  const up=latest.filter(r=>r.events[0].sign==='tăng').length;
  return <section className="session-plan-group pattern-board" aria-label="Khuyến nghị theo mẫu hình">
    <div className="session-plan-section-title"><div>
      <h3>Khuyến nghị theo mẫu hình</h3>
      <p>{report.provisional?'Chờ phiên đóng để xác nhận.':'Theo tín hiệu gần nhất của mỗi mã · '+report.asOf}</p>
    </div>
    {!!rows.length&&<div className="session-plan-metrics">
      <span className="positive">↑ Tăng {up}</span><span className="negative">↓ Giảm {latest.length-up}</span>
      <span>Mất mốc {rows.length-latest.length}</span>
    </div>}</div>
    <details><summary>Cách đọc tín hiệu và rủi ro</summary>
      <p>Hiển thị xác nhận gần nhất trong 5 nến ngày, 3 nến tuần và 2 nến tháng đã đóng. Chỉ xét mã qua điều kiện dữ liệu và thanh khoản. Mẫu hình cần vượt mốc kèm khối lượng. Nền 20 nến yêu cầu biên ≤18% và khối lượng ≥1,3 lần bình quân nền.</p>
      <p>% từ tín hiệu tính từ giá đóng cửa ngày đầu có thể biết xác nhận, giữ nguyên dấu kể cả mẫu giảm. Giá theo nghìn đồng. Giá đóng cửa quay ngược qua mốc làm mất xác nhận. Khoảng cách tới mốc vô hiệu thể hiện rủi ro cấu trúc, không phải xác suất hoặc mức cắt lỗ tự động.</p>
      <p>Phân kỳ (PK) phải trùng hai điểm xoay của mẫu. Mới trong 3 nến từ khi xác nhận, sau đó chỉ là bối cảnh tối đa 20 nến. MA20/50, Bollinger Bands và mây Ichimoku cùng khung được đối chiếu tại phiên tín hiệu và hiện tại. Không cộng điểm các chỉ báo có chung nguồn giá.</p>
      <p>Ngắn hạn xét ticket T+. Trung hạn đối chiếu tuần và vùng Hold. Dài hạn cần vùng Hold kết hợp cơ bản, xu hướng tuần và tháng. Vị trí 0–100% tính từ đáy lên đỉnh trong 63 và 252 phiên. Chỉ cân nhắc bán nếu đang nắm giữ.</p>
    </details>
    {!report.provisional&&done<analyses.length&&<p role="status">Đang đối chiếu mẫu hình · {done}/{analyses.length}</p>}
    {!rows.length&&done===analyses.length&&!report.provisional&&<p>Chưa có mẫu hình đủ điều kiện xác nhận gần đây.</p>}
    <div className="ql-tools">{[['','Tất cả','sky'],['tăng','Tăng','mint'],['giảm','Giảm','red'],['lost','Mất mốc','gold']].map(([id,label,tone])=><button key={id} aria-pressed={filter===id} className={tone} onClick={()=>{choose(id);go(0);}}>{label}</button>)}</div>
    {!visible.length&&!!rows.length&&<p>Không có mẫu hình trong nhóm.</p>}
    {visible.slice(page*4,page*4+4).map(({symbol,h,e,advice,events,view})=><article className="pattern-row" key={symbol}>
      <header><button className="rc-ticker" onClick={()=>onOpen?.(symbol)}>{symbol}</button>
        <b>{price(h.price)}</b><small>{pos(e.mid,63)} · {pos(e.long,252)}</small></header>
      <div>{events.map(s=><SignalLine s={s} key={s.frame}/>)}</div>
      <div className="pattern-outlook">
        <div><small>Ngắn hạn</small><b>{advice.short}</b></div>
        <div><small>Trung hạn</small><b>{advice.medium}</b></div>
        <div><small>Dài hạn</small><b>{advice.long}</b></div>
        <small>{trend(h.week,'tuần')} · {trend(h.month,'tháng')}</small>
        <small className="pattern-view">{view}</small>
        <EffortReadout value={e} brief/>
      </div>
    </article>)}
    <Pager count={visible.length} page={page} onPage={go} size={4}/>
  </section>;
}
