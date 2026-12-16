import {ArrowUpRight,Sparkles} from 'lucide-react';
import {price} from '../model';
import {isStaleSession} from '../quant/dates';
import type {Pick,RecommendReport} from '../recommend/engine';
import type {OpenSetup} from '../recommend/StructureSetups';
import {liquidityPlan,type Liquidity} from './impact';
import type {overviewMarket} from './market';

interface Props {
  market:ReturnType<typeof overviewMarket>;report:RecommendReport|null;liquidity:Liquidity;
  ready:Set<string>;onOpen:OpenSetup;demo:boolean;working:boolean;
}

export function Ideas({market,report,liquidity,ready,onOpen,demo,working}:Props){
  const stale=!demo&&isStaleSession(market.benchmark.at(-1)!.time);
  const pending=working||!report||report.provisional||report.asOf!==market.asOf||stale;
  const symbols=new Set(market.quotes.map(q=>q.symbol));
  const usable=(p:Pick)=>ready.has(p.symbol)&&symbols.has(p.symbol);
  const plan=(p:Pick)=>liquidityPlan(liquidity.rows.find(x=>x.symbol===p.symbol),liquidity.ratio);
  const trade=report?.tplus.filter(p=>{
    const signal=report.tplusExecution.get(p.symbol);
    return usable(p)&&!signal?.excluded&&(signal?.status==='READY'||signal?.status==='PROBE');
  }).sort((a,b)=>plan(b).priority-plan(a).priority)??[];
  const blocked=new Map<string,number>();
  for(const [symbol,signal] of report?.tplusExecution??[]){
    if(signal.status!=='BLOCKED'||!signal.reason||!symbols.has(symbol))continue;
    blocked.set(signal.reason,(blocked.get(signal.reason)??0)+1);
  }
  const reason=[...blocked].sort((a,b)=>b[1]-a[1])[0];
  const watch=report?.watch.filter(p=>usable(p)&&report.tplusExecution.get(p.symbol)?.status==='WAIT')??[];
  const hold=report?.hold.filter(usable)??[];
  const technical=report?.technicalHold.filter(usable)??[];
  function row(p:Pick){
    const status=report?.tplusExecution.get(p.symbol)?.status;
    const tplus=p.category==='tplus';
    const label=tplus?(status==='WAIT'?'Chờ':status==='PROBE'?'Thăm dò':'Đủ điều kiện'):
      p.incomePlan?.eligible?'Gom khi có cầu':!p.incomePlan?'Theo dõi PTKT':
      p.buyZone&&p.price>=p.buyZone[0]&&p.price<=p.buyZone[1]?'Trong vùng':'Chờ về vùng';
    return <button className="ov-idea" key={p.symbol} onClick={()=>onOpen(p.symbol,p.structureSelected?p.structure:undefined)}>
      <span><strong>{p.symbol}</strong><b>{label}</b> {p.strategy}<ArrowUpRight size={14}/></span>
      {status==='WAIT'&&tplus?<small>{report?.tplusExecution.get(p.symbol)?.reason||p.thesis}</small>:
      <small>Giá {price(p.price)} · Vùng {p.buyZone?.map(price).join(' – ')??'—'} · {tplus?'Dừng':'Xem lại'} {price(p.stop)}
        {tplus&&p.targets.length>0&&' · TP1 '+price(p.targets[0])}</small>}
      <small>{tplus?plan(p).text:p.incomePlan?.detail??p.label}</small>
    </button>;
  }
  return <section className="ov-card ov-wide ov-ideas">
    <div className="ov-head"><h2><Sparkles size={18}/> Khuyến nghị phiên {demo?'· Demo':''}</h2>
      <a href="#recommend">Xem phương pháp <ArrowUpRight size={14}/></a></div>
    {pending?<p>{working?'Đang phân tích…':stale?'Phiên đã cũ. Quét lại để xem kế hoạch.':
      'Chờ phân tích và giá chốt cùng phiên VNINDEX.'}</p>:<>
      <div className="ov-horizons">
        <div><h3>T+ · vài phiên đến 2 tuần</h3>
          {trade.length?trade.slice(0,2).map(row):<>
            <p>Chưa có mã đủ điều kiện mua hoặc thăm dò.</p>{watch.slice(0,1).map(row)}
            {!watch.length&&reason&&<small>{reason[1]} mã bị chặn · {reason[0]}</small>}
          </>}</div>
        <div><h3>Hold · từ vài tháng</h3>
          {hold.length?hold.slice(0,2).map(row):<>
            {technical.slice(0,1).map(row)}
            <p>{!technical.length?'Chưa có mã đạt PTKT tuần/tháng. Cần tối thiểu 20 tháng giá.':demo?'Demo chỉ đánh giá kỹ thuật.':
              'Chưa có mã đạt PTKT và cơ bản. Đồng bộ cơ bản và quét cổ tức trong Hold dài hạn.'}</p>
          </>}</div>
      </div>
      <div className="ov-note">{liquidity.state} · {report.summary.strongBear?'Đang giảm mạnh, hạn chế mở vị thế mới. ':''}
        Giá nghìn đồng/CP. T+ ưu tiên theo độ nhạy thanh khoản trong nhóm đạt Scanner. Kiểm tra vùng vào trước khi đặt lệnh.</div>
    </>}
  </section>;
}
