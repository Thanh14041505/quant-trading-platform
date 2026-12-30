import {marketState} from '../journal/market-state';
import {InvestmentBrief} from './InvestmentBrief';
import {SectorHeatmap} from './SectorHeatmap';

import {useMemo,useState} from 'react';
import type {Candle} from '../quant/types';
import type {Quote} from './market';
import {HORIZONS,liquidViews,marketStance,connectDots,MIN_SECTOR_SHARE,pickChanges,type Horizon} from './horizons';
import Baskets from './Baskets';
import StockCard from './StockCard';
import {blockerOf} from './blocker';
import type {Analysis} from '../model';
import {vnDateFromUnix} from '../quant/dates';
import {buildSignals,flowOf,workspaceSignals} from './profile';
import {displayHistory} from '../institutional/display';
import {useRegime} from './regime-store';
import {STRATEGIES} from './regime-lab';
import {participantCalendar} from '../institutional/participant-history';
import type {ParticipantHistoryClient} from '../institutional/client';
import type {RecommendReport} from '../recommend/engine';
import './horizons.css';

const pct=(v:number|null)=>v===null?'—':`${v>0?'+':''}${v.toFixed(1)}%`;
const tone=(v:number|null)=>!v?'':v>0?'hz-up':'hz-down';
const TREND={up:'Tăng',down:'Giảm',side:'Đi ngang'};
const NAME:Record<Horizon,string>={1:'Phiên này',5:'5 phiên',20:'20 phiên',60:'60 phiên'};

interface Props{index:Candle[];quotes:Quote[];breadth50:{above:number;covered:number};floor:number|null;actionable:string[];onOpen:(symbol:string)=>void;report?:RecommendReport|null;participants:ParticipantHistoryClient;demo:boolean;analyses:Analysis[];final:boolean;brief?:boolean;stale?:boolean}

export default function HorizonBoard({index,quotes,breadth50,floor,actionable,onOpen,report,participants,demo,analyses,final,brief=false,stale=false}:Props){
  const [h,setH]=useState<Horizon>(5);
  // Ngành tính trên toàn rổ; mã dẫn dắt phải đạt sàn thanh khoản người dùng chọn.
  const views=useMemo(()=>liquidViews(index,quotes,floor),[index,quotes,floor]);
  const stance=marketStance(index,breadth50);
  const picks=useMemo(()=>connectDots(views,actionable).slice(0,10),[views,actionable]);
  // Dùng cùng lịch đóng cửa, rổ đã tải và mốc đang chọn ở Ngoại & tự doanh.
  const {benchmark,rows,display:{day,period},ready,loading,retryAt,issues,load}=participants;
  const history=useMemo(()=>displayHistory({
    calendar:participantCalendar(benchmark),rows,symbols:picks.map(p=>p.symbol),asOf:day,
  }),[benchmark,rows,picks,day]);
  const [requested,setRequested]=useState<string|null>(null);
  const flows=new Map(Object.values(history.bySymbol).map(symbol=>
    [symbol.symbol,history.asOf?flowOf(symbol.windows[period],period):undefined]));
  const loadFor=(symbol:string)=>{
    const flow=flows.get(symbol);
    const through=history.asOf;
    if(demo||!through||(flow?.foreign!=null&&flow.prop!=null))return;
    return {
      disabled:!ready||loading||retryAt!==undefined,
      label:loading&&requested===symbol?'Đang tra giao dịch…':'Tải giao dịch còn thiếu',
      status:requested===symbol&&!loading?(issues.join(' · ')||'Nguồn vẫn thiếu dữ liệu cho kỳ này.'):undefined,
      run:()=>{setRequested(symbol);void load([symbol],through);},
    };
  };
  const regime=useRegime();
  const fitOf=(symbol:string)=>{
    if(regime?.quotes!==quotes)return undefined;
    const f=regime.report.fits.find(x=>x.symbol===symbol);
    return f?{strategy:STRATEGIES[f.strategy],n:f.n}:null;
  };
  const records=[...(report?.horizonRun?.records??report?.horizonRecords??[]),...(report?.decisionRun?.records??[])];
  const dayBar=index.at(-1);
  const asOf=dayBar?vnDateFromUnix(dayBar.time):'';
  const analysisBySymbol=new Map(analyses.map(row=>[row.row.symbol,row]));
  const decisionBySymbol=new Map(report?.decisionRun?.records.map(row=>[row.symbol,row]));
  const flowBySector=new Map(report?.asOf===asOf?report.sectorFlow.map(row=>[row.name,row]):[]);
  const view=views.find(v=>v.h===h)!;
  const changes=useMemo(()=>pickChanges(index,quotes),[index,quotes]);
  const [term,search]=useState('');
  const [allSectors,setAllSectors]=useState(false);
  const [showLeaders,setShowLeaders]=useState(false);
  const sectorNames=[...new Set(views.flatMap(v=>v.sectors.map(s=>s.name)))].filter(n=>n.toLowerCase().includes(term.toLowerCase().trim()));
  if(brief){
    const sectors=views.find(v=>v.h===5)?.sectors.filter(s=>s.share>=MIN_SECTOR_SHARE).slice(0,3)??[];
    const current=report?.asOf===asOf&&!report.provisional?report:null;
    const book=current?.investment;
    const state=marketState(index,quotes,breadth50);
    const names:Record<string,string>={STRONG_BULL:'Tăng mạnh',BULL:'Tăng',NEUTRAL:'Trung tính',SIDEWAYS:'Đi ngang',BEAR:'Giảm',STRONG_BEAR:'Giảm mạnh',UNKNOWN:'Chưa đủ mẫu'};
    return <section className="ov-card hz daily-brief" aria-label="Tóm tắt cuối phiên">
      <div className="brief-heading"><h2>{demo?'Demo · ':''}Cổng T+ · {names[state.gate]??state.gate}</h2><small>VNINDEX · {asOf}</small></div>
      <p>{current?.summary.marketText||stance.note}{stale&&<> <strong className="amber-text">Dữ liệu cũ · cần quét lại</strong></>}</p>
      <details><summary>Độ rộng · {stance.label} · Lab · {names[state.series??'UNKNOWN']}</summary>
        <p>Cổng T+ dùng VNINDEX và chính sách từng vé. Độ rộng mô tả rổ đang xem. Lab xét cả độ rộng, MA50/200 và 3 phiên xác nhận để phân nhóm nghiên cứu. Hai chỉ báo sau không cấp quyền mua.</p></details>
      <div className="brief-markets">
        {(['short','medium','long'] as const).map((key,i)=><span key={key}>{['Ngắn','Trung','Dài'][i]} hạn <b>{stance.trends[key]?TREND[stance.trends[key]]:'—'}</b></span>)}
        <span>Trên MA50 <b>{stance.breadth==null?'—':stance.breadth.toFixed(0)+'%'}</b></span>
        <span>Ngành hút tiền <b>{current?.summary.topSectors.join(' · ')||'Chưa xác nhận'}</b></span>
      </div>
      {book&&!stale?<InvestmentBrief key={book.parent} book={book} demo={demo} onOpen={onOpen}/>:
        <p>{stale||report?.provisional?'Quét lại giá đã chốt để xem kế hoạch.':'Chờ kết quả cùng phiên.'}</p>}
      <details className="brief-more" open={!book}><summary>Ngành dẫn dắt và mã nổi bật theo giá</summary>
      <div className="daily-brief-grid">
       <div><h3>Ngành dẫn dắt · 5 phiên</h3>{sectors.length?<ol>{sectors.map(sector=>
        <li key={sector.name}><b>{sector.name}</b> <span className={tone(sector.change)}>{pct(sector.change)}</span>
         <small> · {sector.share.toFixed(1)}% GTGD rổ</small></li>)}</ol>:<p>Chưa đủ dữ liệu ngành.</p>}</div>
       <div><h3>Nên xem trước</h3>{picks.length?<ul>{picks.slice(0,5).map(pick=>
        <li key={pick.symbol}><button type="button" onClick={()=>onOpen(pick.symbol)}>{pick.symbol}</button>
         <small> · {pick.actionable?'Có quyết định để xem':'Đang theo dõi'}</small></li>)}</ul>:<p>Chưa có mã đạt bộ lọc.</p>}</div>
      </div></details>
    </section>;
  }
  return <section className="ov-card hz" aria-label="Toàn cảnh đa khung">
    <h2>{stance.label}</h2>
    <p>{stance.note} Ngắn hạn: {stance.trends.short?TREND[stance.trends.short]:'—'}, trung hạn: {stance.trends.medium?TREND[stance.trends.medium]:'—'}, dài hạn: {stance.trends.long?TREND[stance.trends.long]:'—'}. Mã trên MA50: {stance.breadth===null?'—':`${stance.breadth.toFixed(0)}%`}.</p>
    <div className="hz-tabs">{views.map(v=><button key={v.h} aria-pressed={h===v.h} onClick={()=>{setH(v.h);setShowLeaders(false)}}>
      <span>{NAME[v.h]}</span><b className={tone(v.indexChange)}>{pct(v.indexChange)}</b>
      <small>{v.breadth===null?'Thiếu dữ liệu':`${v.breadth.toFixed(0)}% mã tăng (${v.covered} mã)`}</small>
      {v.breadth!==null&&<progress max={100} value={v.breadth}/>}
    </button>)}</div>
    <div className="hz-grid">
      <div className="hz-scroll"><h3>Ngành dẫn dắt và dòng tiền <small>(từ {MIN_SECTOR_SHARE}% giá trị giao dịch)</small></h3>
        <table><thead><tr><th>Ngành</th><th>Giá</th><th>Tỷ trọng tiền</th><th>Thay đổi</th></tr></thead>
        <tbody>{view.sectors.filter(s=>s.share>=MIN_SECTOR_SHARE).slice(0,15).map(s=><tr key={s.name}><td>{s.name} <small>{s.count} mã</small></td><td className={tone(s.change)}>{pct(s.change)}</td><td>{s.share.toFixed(1)}%</td><td className={tone(s.shareDelta)}>{s.shareDelta>0?'+':''}{s.shareDelta.toFixed(1)} điểm</td></tr>)}</tbody></table></div>
      <div className="hz-scroll"><h3>Mã mạnh hơn VNINDEX, tiền không giảm <small>· {view.leaders.length} mã</small></h3>
        <table><thead><tr><th>Mã</th><th>Giá</th><th>So chỉ số</th><th>GTGD</th></tr></thead>
        <tbody>{view.leaders.slice(0,showLeaders?undefined:15).map(l=><tr key={l.symbol}><td><button onClick={()=>onOpen(l.symbol)}>{l.symbol}</button></td><td className={tone(l.change)}>{pct(l.change)}</td><td>{pct(l.excess)}</td><td>{l.valueRatio.toFixed(1)}×</td></tr>)}</tbody></table>
        {!view.leaders.length&&<p>Chưa có mã đủ điều kiện trong khung này.</p>}
        {view.leaders.length>15&&<button className="leader-toggle" aria-expanded={showLeaders} onClick={()=>setShowLeaders(!showLeaders)}>{showLeaders?'Thu gọn còn 15 mã':'Xem cả '+view.leaders.length+' mã'}</button>}</div>
    </div>
    <div className="hz-scroll"><div className="ql-line"><h3>Ngành qua các khung</h3><input type="search" placeholder="Tìm ngành" aria-label="Tìm ngành" value={term} onChange={e=>search(e.target.value)}/></div>
      <SectorHeatmap views={views} names={sectorNames} limit={allSectors?undefined:8}/>
      {sectorNames.length>8&&<p><button onClick={()=>setAllSectors(!allSectors)}>{allSectors?'Thu gọn':`Xem cả ${sectorNames.length} ngành`}</button></p>}</div>
    <h3>Nên xem trước <small>· {picks.length} mã</small></h3>
    <div className="hz-delta">
      <div><b className="hz-up">Mới vào so với phiên trước</b>{changes.added.map(code=><button key={code} onClick={()=>onOpen(code)}>{code}</button>)}{!changes.added.length&&'Không có'}</div>
      <div><b className="hz-down">Rớt khỏi danh sách</b>{changes.removed.map(code=><button key={code} onClick={()=>onOpen(code)}>{code}</button>)}{!changes.removed.length&&'Không có'}</div>
    </div>
    {!demo&&picks.length>0&&history.asOf&&<small>Giao dịch tổ chức · {period} phiên đến {history.asOf}</small>}
    <ul className="hz-cards">{picks.map(p=><StockCard key={p.symbol} symbol={p.symbol} industry={p.industry} onOpen={onOpen}
      flowLoad={loadFor(p.symbol)}
      blocker={p.actionable?undefined:blockerOf(analyses.find(a=>a.row.symbol===p.symbol),final)}
      signals={[
        ...buildSignals({...p,stance:stance.label,flow:flows.get(p.symbol),fit:fitOf(p.symbol),records:records.filter(r=>r.symbol===p.symbol)}),
        ...workspaceSignals({asOf,sector:p.industry?flowBySector.get(p.industry):undefined,
          analysis:analysisBySymbol.get(p.symbol),structure:report?.tplusExecution.get(p.symbol)?.structure,
          decision:decisionBySymbol.get(p.symbol),decisionAsOf:report?.decisionRun?.snapshot.asOf}),
      ]}/>)}</ul>
    <Baskets report={report} onOpen={onOpen} leading={picks.map(p=>p.symbol)}/>
    <small>Tính trên rổ đang quét, không phải toàn thị trường. Tỷ trọng tiền là ước tính giá × khối lượng, không phải dòng tiền ròng.</small>
  </section>;
}
