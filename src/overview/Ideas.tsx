import {netCashYield} from '../overview/events';
import {Portfolio} from '../research/Portfolio.jsx';
import {ArrowUpRight,Sparkles} from 'lucide-react';
import {price,fmt,type Feed,type Settings} from '../model';
import {isStaleSession} from '../quant/dates';
import type {Pick,RecommendReport} from '../recommend/engine';
import type {OpenSetup} from '../recommend/StructureSetups';
import {rankIdeas,liquidityPlan,type Liquidity} from './impact';
import type {overviewMarket} from './market';

import {useEffect,useState} from 'react';
import {positions,sizeOrder} from './risk';
import {SessionChanges} from './SessionChanges';
import {usePins} from './Pins';

interface Props {
  feeds?:Record<string,Feed>;settings?:Settings;scope?:string[];
  market:ReturnType<typeof overviewMarket>;report:RecommendReport|null;liquidity:Liquidity;
  ready:Set<string>;onOpen:OpenSetup;demo:boolean;working:boolean;
}

export function Ideas({feeds,settings,scope,market,report,liquidity,ready,onOpen,demo,working}:Props){
  const [showPortfolio,show]=useState(false);
  const positionKey='tplus-positions-'+(demo?'demo':'live');
  const [text,setText]=useState(()=>{
    try{return sessionStorage.getItem(positionKey)??'';}catch{return '';}
  });
  useEffect(()=>{
    try{sessionStorage.setItem(positionKey,text);}catch{/* Storage is optional. */}
  },[text,positionKey]);
  const [participation,setParticipation]=useState('1');
  const [sector,setSector]=useState('40');
  const portfolio=positions(text,market.quotes);
  const pins=usePins(demo,market.asOf,market.quotes,onOpen);
  const stale=!demo&&isStaleSession(market.benchmark.at(-1)!.time);
  const pending=working||!report||report.provisional||report.asOf!==market.asOf||stale;
  const symbols=new Set(market.quotes.map(q=>q.symbol));
  const usable=(p:Pick)=>ready.has(p.symbol)&&symbols.has(p.symbol);
  const plan=(p:Pick)=>liquidityPlan(liquidity.rows.find(x=>x.symbol===p.symbol),liquidity.ratio);
  const trade=rankIdeas((report?.issued??report?.tplus??[]).filter(p=>{
    const signal=report?.tplusExecution.get(p.symbol);
    return usable(p)&&!signal?.excluded&&(signal?.status==='READY'||signal?.status==='PROBE');
  }),liquidity).adjusted;
  const blocked=new Map<string,number>();
  for(const [symbol,signal] of report?.tplusExecution??[]){
    if(signal.status!=='BLOCKED'||!signal.reason||!symbols.has(symbol))continue;
    blocked.set(signal.reason,(blocked.get(signal.reason)??0)+1);
  }
  const reason=[...blocked].sort((a,b)=>b[1]-a[1])[0];
  const watch=report?.watch.filter(p=>usable(p)&&report.tplusExecution.get(p.symbol)?.status==='WAIT')??[];
  const hold=report?.hold.filter(p=>usable(p)&&(!p.rangeEntry||p.rangeEntry.state==='IN_RANGE'))??[];
  const cash=report?.cashScreen;
  const lowCash=cash?.rows.filter(p=>!p.reasons.length&&ready.has(p.symbol))??[];
  const technical=report?.technicalHold.filter(p=>usable(p)&&(!p.rangeEntry||p.rangeEntry.state==='IN_RANGE'))??[];
  function row(p:Pick){
    const status=report?.tplusExecution.get(p.symbol)?.status;
    const tplus=p.category==='tplus';
    const label=tplus?(status==='WAIT'?'Chờ':status==='PROBE'?'Thăm dò':'Đủ điều kiện'):
      p.incomePlan?.eligible?'Gom khi có cầu':!p.incomePlan?'Theo dõi PTKT':
      p.buyZone&&p.price>=p.buyZone[0]&&p.price<=p.buyZone[1]?'Trong vùng':'Chờ về vùng';
    const q=market.quotes.find(q=>q.symbol===p.symbol);
    const size=q&&settings&&tplus&&status!=='WAIT'?sizeOrder(p,q,settings,portfolio,status==='PROBE',Number(participation),Number(sector),p.ticketShares):null;
    return <div key={p.symbol}><button className="ov-idea" onClick={()=>onOpen(p.symbol,p.structureSelected?p.structure:undefined)}>
      <span><strong>{p.symbol}</strong><b>{label}</b> {p.strategy}<ArrowUpRight size={14}/></span>
      {status==='WAIT'&&tplus?<small>{report?.tplusExecution.get(p.symbol)?.reason||p.thesis}</small>:
      <small>Giá {price(p.price)} · Vùng {p.buyZone?.map(price).join(' – ')??'—'} · {tplus?'Dừng':'Xem lại'} {price(p.stop)}
        {!tplus&&p.rr!=null&&' · R:R '+fmt(p.rr,2)+'×'}{tplus&&p.targets.length>0&&' · TP1 '+price(p.targets[0])}</small>}
      <small>{tplus?plan(p).text:p.incomePlan?.detail??p.label}</small>
      {!tplus&&p.incomePlan&&<small>{p.thesis}</small>}
      {size&&<small><b>Tối đa {fmt(size.shares,0)} CP · {fmt(size.cost/1e6,2)} triệu · giới hạn bởi {size.binding}</b>
        <br/>{q?.industry??'Khác'} sau mua {fmt(size.weight,1)}% · Lỗ tại SL {fmt(size.loss,0)} đ · gap 3% dưới SL {fmt(size.stress,0)} đ</small>}
    </button>{pins.control(p)}</div>;
  }
  return <section className="ov-card ov-wide ov-ideas">
    <div className="ov-head"><h2><Sparkles size={18}/> Khuyến nghị phiên {demo?'· Demo':''}</h2>
      <a href="#recommend">Xem phương pháp <ArrowUpRight size={14}/></a></div>
    {settings&&feeds&&<details className="research" onToggle={e=>{if(e.currentTarget.open)show(true);}}>
      <summary>Danh mục · Sổ giao dịch và kiểm tra rủi ro</summary>
      {showPortfolio&&<Portfolio {...{settings,feeds,market,demo}} apply={setText}/>}
    </details>}
    {pending?<p>{working?'Đang phân tích…':stale?'Phiên đã cũ. Quét lại để xem kế hoạch.':
      'Chờ phân tích và giá chốt cùng phiên VNINDEX.'}</p>:<>
      {!demo&&settings&&scope&&<SessionChanges {...{scope,settings,market,report,onOpen}}/>}
      {pins.board}
      {settings&&<details className="order-settings"><summary>Ước tính từng lệnh · Vốn {fmt(settings.capital/1e6,1)} triệu · {portfolio.held?.size??0} vị thế</summary>
        <div className="session-inputs">
          <label>Vị thế hiện có · mã, số CP mỗi dòng
            <textarea rows={3} placeholder={'SSI,1000\nVIX,500'} value={text} onChange={e=>setText(e.target.value)}/></label>
          <label>Giới hạn ngành (%) <input type="number" min="0" max="100" value={sector} onChange={e=>setSector(e.target.value)}/></label>
          <label>Tham gia GTGD (%) <input type="number" step="any" min="0" max="100" value={participation} onChange={e=>setParticipation(e.target.value)}/></label>
        </div>
        <small>Vị thế nhập tay lưu trong tab này. Tiền khả dụng = vốn trong cài đặt trừ giá trị vị thế theo giá chốt. Mỗi phương án tính riêng, lô 100 CP, gồm phí và trượt giá. Thăm dò dùng tối đa nửa ngân sách rủi ro. Mã chưa phân ngành gộp vào Khác.</small>
        {(portfolio.error||Number(sector)>100||Number(participation)>100||!(Number(sector)>0&&Number(participation)>0))&&<p role="alert">{portfolio.error||'Nhập tỷ lệ trên 0 đến 100%.'}</p>}
      </details>}
      {report.fast&&<div className="ov-fast research">
        <h3>T+ 2,5 phiên thử nghiệm · {report.fast.buys.length} mã canh mua</h3>
        {report.fast.rows.filter(r=>ready.has(r.symbol)&&!['LATE','BLOCK','THIN'].includes(r.state)).slice(0,3).map(r=>
          <button className="ov-idea" key={r.symbol} onClick={()=>onOpen(r.symbol)}>
            <span><strong>{r.symbol}</strong> {r.setup.name} · {r.state==='BUY'?'Canh mua':'Theo dõi'}</span>
            <small>{r.state==='BUY'&&r.plan?'Vùng '+price(r.plan.floor)+' – '+price(r.plan.cap)+' · Mục tiêu 3% ròng '+price(r.plan.tp)+' · R:R '+fmt(r.plan.rr,2)+'× · Vô hiệu '+price(r.stop):r.reasons[0]}</small>
          </button>)}
        <small>Thử nghiệm · <a href="#recommend">Khuyến nghị tổng hợp</a> → Mua T+ → Xem lại 21 phiên</small>
      </div>}
      <div className="ov-horizons">
        <div><h3>T+ · vài phiên đến 2 tuần</h3>
          {trade.length?trade.slice(0,2).map(row):<>
            <p>Chưa có mã đủ điều kiện mua hoặc thăm dò.</p>{watch.slice(0,1).map(row)}
            {!watch.length&&reason&&<small>{reason[1]} mã bị chặn · {reason[0]}</small>}
          </>}</div>
        <div><h3>Hold · từ vài tháng</h3>
          {hold.length?hold.slice(0,2).map(row):<>
            {technical.slice(0,1).map(row)}
            <p>{!technical.length?'Chưa có Hold PTKT đủ biên tại giá phiên. Xem danh sách chờ trong Hold dài hạn.':demo?'Demo chỉ đánh giá kỹ thuật.':
              'Chưa có mã đạt PTKT và cơ bản. Đồng bộ cơ bản và quét cổ tức trong Hold dài hạn.'}</p>
          </>}</div>
      </div>
      {!demo&&<div className="yield-board research">
        <h3>Hold · Cấu trúc giá + cổ tức · {lowCash.length} mã</h3>
        {lowCash.slice(0,3).map(p=><button className="ov-idea" key={p.symbol} onClick={()=>onOpen(p.symbol)}>
          <span><strong>{p.symbol}</strong> Cân nhắc gom từng phần · Lợi suất gộp {fmt(p.yieldPct,2)}% · sau thuế 5% {fmt(netCashYield(p.yieldPct),2)}%</span>
          <small>Vị trí {fmt(p.position,1)}% biên {p.length} phiên · Giá {price(p.price)} · Trần đủ biên {price(p.entryCap)} · R:R {fmt(p.rr,2)}× · Xem lại dưới {price(p.support)}</small>
          <small>{p.coverage}</small></button>)}
        {!lowCash.length&&<p>{cash?.scanned?'Chưa có mã đủ điều kiện.':'Cần quét cổ tức.'}</p>}
        <small>{cash?.scanned??0}/{cash?.total??scope?.length??0} mã đã quét quyền · <a href="#recommend">Khuyến nghị tổng hợp</a> → Hold dài hạn → Cấu trúc giá + cổ tức</small>
      </div>}
      <div className="ov-note">{liquidity.state} · {report.summary.strongBear?'Đang giảm mạnh, hạn chế mở vị thế mới. ':''}
        Giá nghìn đồng/CP. T+ ưu tiên theo độ nhạy thanh khoản trong nhóm đạt Scanner. Kiểm tra vùng vào trước khi đặt lệnh.</div>
    </>}
  </section>;
}
