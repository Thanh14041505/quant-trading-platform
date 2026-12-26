import {SessionAudit} from './SessionAudit';
import {useMemo,useState} from 'react';
import './daily-conclusion.css';
import {price,type Analysis,type Feed,type Settings} from '../model';
import type {buildFocusReport} from '../focus';
import {ledger} from '../research/portfolio.mjs';
import {HoldingsToday} from '../research/HoldingsToday';
import type {RecommendReport} from '../recommend/engine';
import {HoldSection} from './HoldSection';
import {UnlockSection} from './UnlockSection';
import {FlowSection} from './FlowSection';
import {strongerThanMarket} from './market-unlock';
import type {ParticipantHistoryRow} from '../institutional/participant-history';
import {JournalPanel} from '../journal/JournalPanel';
import {dailyView,noTicketSummary,type DailyRow} from './daily-view';


type Props={book:{status:string;saved:import("./record").DecisionRun[]};run?:import("./record").DecisionRun;participants:readonly ParticipantHistoryRow[];report?:RecommendReport|null;analyses:Analysis[];finals?:Analysis[];focus:ReturnType<typeof buildFocusReport>;feeds:Record<string,Feed>;settings:Settings;demo:boolean;asOf:string;onOpen:(symbol:string)=>void};

function List({title,rows,empty,onOpen}:{title:string;rows:DailyRow[];empty:string;onOpen:(s:string)=>void}){
 const [expanded,setExpanded]=useState(false);
 const visible=expanded?rows:rows.slice(0,5);
 return <section className="daily-group">
  <h4>{title} · {rows.length}</h4>
  {!rows.length?<p>{empty}</p>:<div style={{overflowX:'auto'}}><table>
   <thead><tr><th>Mã</th><th>Trạng thái</th><th>Vùng mua</th><th>SL</th><th>TP1</th><th>Lý do</th></tr></thead>
   <tbody>{visible.map(r=><tr key={r.symbol}>
    <td data-label="Mã"><button type="button" className="ov-link" onClick={()=>onOpen(r.symbol)}>{r.symbol}</button></td>
    <td data-label="Trạng thái"><div><strong>{r.status}</strong><small>{r.source&&r.source+' · '}{r.setup}</small></div></td>
    <td data-label="Vùng mua">{r.zone?price(r.zone[0])+' – '+price(r.zone[1]):'—'}</td>
    <td data-label="SL">{r.stop?price(r.stop):'—'}</td>
    <td data-label="TP1">{r.target?price(r.target):'—'}</td>
    <td data-label="Lý do">{r.why}</td>
   </tr>)}</tbody></table></div>}
  {rows.length>5&&<button type="button" className="button subtle" aria-expanded={expanded}
   onClick={()=>setExpanded(!expanded)}>{expanded?'Thu gọn':'Xem thêm '+(rows.length-5)+' mã'} · {title}</button>}
 </section>;
}

/** Một chỗ đọc cuối ngày: thị trường → việc với mã đang giữ → mua / chờ mua. */
export default function DailyConclusion({book,run,participants,report,analyses,finals,focus,feeds,settings,demo,asOf,onOpen}:Props){
 const storage='tplus-ledger-v1-'+(demo?'demo':'live'); // cùng khoá với Sổ giao dịch
 const held=useMemo(()=>{
  let text='';try{text=localStorage.getItem(storage)??'';}catch{return {error:'Không đọc được bộ nhớ. Chưa xác minh vị thế.',rows:[]};}
  const book=ledger(text,asOf) as {error?:string;stocks?:{symbol:string;qty:number;opened:string;sold:number;basis:number}[]};
  return {error:book.error,rows:(book.stocks??[]).filter(p=>p.qty>0)
   .map(p=>({...p,verified:demo||feeds[p.symbol]?.priceBasis==='ADJUSTED_OHLC'}))};
 },[storage,asOf,demo,feeds]);
 const snapshot=run?.snapshot;
 const c=useMemo(()=>run&&run.snapshot.asOf===asOf?dailyView(run):null,[run,asOf]);
 // Nhãn cho bảng dòng tiền: mã đang nằm ở danh sách nào.
 const marks=useMemo(()=>{
  const m=new Map<string,string[]>(),add=(s:string,label:string)=>m.set(s,[...(m.get(s)??[]),label]);
  c?.buy.forEach(r=>add(r.symbol,'Có thể mua'));c?.pending.forEach(r=>add(r.symbol,'Canh phiên sau'));
  c?.locked.forEach(r=>add(r.symbol,'Bị khoá'));report?.hold.forEach(p=>add(p.symbol,'Hold'));
  strongerThanMarket(analyses,feeds,focus.minValue,Infinity).forEach(x=>add(x.symbol,'Khoẻ hơn thị trường'));
  return m;
 },[c,report,analyses,feeds,focus.minValue]);
 if(!analyses.length&&!run)return null;
 return <details className="panel daily-conclusion" open><summary>Kết luận cuối ngày</summary>
  <p><strong>Thị trường:</strong> {focus.marketText}</p>
  {c&&snapshot&&<SessionAudit snapshot={snapshot} feeds={feeds} settings={settings} report={report}/>}
  <UnlockSection analyses={analyses} feeds={feeds} minValue={focus.minValue} onOpen={onOpen}/>
  {held.error?<p className="warning">Sổ giao dịch lỗi: {held.error}</p>:
   held.rows.length?<HoldingsToday held={held.rows} storage={storage} feeds={feeds} settings={settings}/>:
   <p>Chưa có vị thế trong Sổ giao dịch.</p>}
  {!c?<p>Chưa có quyết định cuối: đợi quét xong toàn bộ.</p>:<>
  <p>Phiên {asOf} · revision {run?.id} · hiện 5 mã đầu mỗi nhóm</p>
  <div key={run?.id}>
  {!!c.data.length&&<List title="Thiếu dữ liệu" rows={c.data} empty="" onOpen={onOpen}/>}
  <List title="Có thể mua" rows={c.buy} empty={noTicketSummary(c)} onOpen={onOpen}/>
  <List title="Canh phiên sau" rows={c.pending} empty="Không có kế hoạch nào đang chờ." onOpen={onOpen}/>
  {c.locked.length>0&&<List title="Bị khoá" rows={c.locked} empty="" onOpen={onOpen}/>}
  </div>
  </>}
  {!demo&&<FlowSection feeds={feeds} snapshot={snapshot} benchmark={feeds.VNINDEX} report={report} participants={participants} asOf={asOf} marks={marks} onOpen={onOpen}/>}
  <HoldSection key={report?.horizonRun?.id} parent={c?run?.id:undefined} report={report} demo={demo} onOpen={onOpen}/>
  {!demo&&<JournalPanel {...book} feeds={feeds}/>}
 </details>;
}
