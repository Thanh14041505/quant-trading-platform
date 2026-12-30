import {DividendBadge} from '../overview/DividendBadge';
import {Compact,Tag,Note} from './Compact';
import ActionPlan from './ActionPlan';
import {SessionAudit} from './SessionAudit';
import {CloseFunnel} from './CloseFunnel';
import {useMemo} from 'react';
import './daily-conclusion.css';
import {price,type Analysis,type Feed,type Settings} from '../model';
import {SizingHint} from '../overview/SizingHint';
import type {buildFocusReport} from '../focus';
import type {RecommendReport} from '../recommend/engine';
import {HoldSection} from './HoldSection';
import {UnlockSection} from './UnlockSection';
import {FlowSection} from './FlowSection';
import {strongerThanMarket} from './market-unlock';
import type {ParticipantHistoryRow} from '../institutional/participant-history';
import {JournalPanel} from '../journal/JournalPanel';
import SourceBoard from '../journal/SourceBoard';
import {dailyView,noTicketSummary,type DailyRow} from './daily-view';


type Props={display?:import('../institutional/display').DisplayWindow;scope?:string[];book:{status:string;saved:import("./record").DecisionRun[]};run?:import("./record").DecisionRun;participants:readonly ParticipantHistoryRow[];report?:RecommendReport|null;analyses:Analysis[];finals?:Analysis[];focus:ReturnType<typeof buildFocusReport>;feeds:Record<string,Feed>;settings:Settings;demo:boolean;asOf:string;onOpen:(symbol:string)=>void};

/** Một chỗ đọc cuối ngày: thị trường → việc với mã đang giữ → mua / chờ mua. */
export default function DailyConclusion({display,scope,book,run,participants,report,analyses,finals,focus,feeds,settings,demo,asOf,onOpen}:Props){
 const snapshot=run?.snapshot;
 const decisions=useMemo(()=>new Map(run?.records.map(record=>[record.symbol,record])),[run]);
 const exposure=report?.marketObservation?.asOf===asOf?report.marketObservation.level:null;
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
  {c&&run&&<ActionPlan benchmark={feeds.VNINDEX} records={run.records} book={report?.investment?.parent===run.id?report.investment:undefined} {...{analyses:finals??analyses,participants,asOf,onOpen}}/>}
  <UnlockSection analyses={analyses} feeds={feeds} minValue={focus.minValue} onOpen={onOpen}/>
  {!c?<p>Chưa có quyết định cuối: đợi quét xong toàn bộ.</p>:<>
  <h3>Cơ hội T+ <Tag>{asOf}</Tag></h3>
  {!c.buy.length&&<p>{noTicketSummary(c)}</p>}
  <Compact key={run?.id} name="cơ hội T+" identify={r=>r.symbol+' '+r.setup+' '+r.status+' '+r.why}
   groups={[{label:'Có thể mua',tone:'mint',items:c.buy},{label:'Canh phiên sau',tone:'sky',items:c.pending},
    {label:'Bị khoá',tone:'red',items:c.locked},{label:'Thiếu dữ liệu',tone:'gold',items:c.data}]}>
   {page=><table><thead><tr><th>Mã</th><th>Trạng thái</th><th>Vùng mua</th><th>SL</th><th>TP1</th><th className="ql-text">Lý do</th></tr></thead>
    <tbody>{page.map(r=><tr key={r.symbol}><td><button className="ov-link" onClick={()=>onOpen(r.symbol)}>{r.symbol}</button><SizingHint record={decisions.get(r.symbol)} settings={settings} exposure={exposure}/></td>
    <td><Tag tone={c.buy.includes(r)?'mint':c.data.includes(r)?'gold':c.locked.includes(r)?'red':'sky'}>{r.status}</Tag>
    <small>{r.source} · {r.setup}</small>
    {!demo&&<DividendBadge dates={report?.asOf===asOf?report.dividendNotices?.[r.symbol]:undefined}/>}</td><td>{r.zone?.map(price).join(' – ')??'—'}</td>
    <td>{price(r.stop)}</td><td>{price(r.target)}</td><td className="ql-text"><Note text={r.why}/></td></tr>)}</tbody></table>}
  </Compact>
  <small>Phiên {asOf} · revision {run?.id}</small>
  </>}
  {!demo&&<FlowSection display={display} scope={scope} feeds={feeds} snapshot={snapshot} benchmark={feeds.VNINDEX} report={report} participants={participants} asOf={asOf} marks={marks} onOpen={onOpen}/>}
  {c&&run&&<CloseFunnel key={run.id} run={run} onOpen={onOpen}/>}
  <HoldSection key={report?.horizonRun?.id} parent={c?run?.id:undefined} report={report} demo={demo} onOpen={onOpen}/>
  {!demo&&<JournalPanel {...book} feeds={feeds}/>}
  {!demo&&<SourceBoard saved={book.saved} {...{feeds,settings}}/>}
 </details>;
}
