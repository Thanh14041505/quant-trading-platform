import {sameStrategy} from '../desk/settings-key';
import {forwardWindow,windowLabels} from './forward-window';
import {CohortPanel} from './CohortPanel';
import {WorkspaceSlot} from '../workspace/WorkspaceSlot';
import {DESK_ATTENTION_HASH,readUi,writeUi} from '../workspace/ui-state';
import {HistoricalRanking} from '../ranking/HistoricalRanking';
import {PortfolioLab} from '../portfolio/PortfolioLab';
import {Replay} from '../replay/Replay';
import {EventCalendar} from './EventCalendar';
import {opportunityRows} from './opportunities';
import {alertSuggestions,mergeAlerts,alertActive} from './alerts';
import type {DeskAlert} from './alerts';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import type {Analysis,Feed,Settings} from '../model';
import {fmt,price,parseWatchlist} from '../model';
import {fetchFeeds} from '../data';
import {SMART_PRESETS} from '../smart-filters';
import {DESK_VERSION,forwardOutcome,health,portfolioRisk,rankAudit,settingsKey,transitions,vnToday,shouldPoll,watchZone} from './engine';
import type {LedgerRun,PositionPlan} from './engine';
import {DESK_SESSION_FOCUS_EVENT,DESK_SESSION_FOCUS_HASH,DESK_SESSION_FOCUS_KEY,loadDeskSessionFocus} from './session-focus';
import {listSessionPlans,subscribeSessionPlans} from './session-plan';
import type {FrozenSessionPlan} from './session-plan';
import {DeskSessionPlanReview,frozenWatchLabel,frozenWatchNext} from './DeskSessionPlanReview';
import {AttentionStudyPanel} from './AttentionStudyPanel';
const label=(id:string)=>SMART_PRESETS.find(p=>p.id===id)?.name??id;
const WATCHLIST_KEY='tplus.desk.watch';
const WATCHLIST_EVENT='tplus-watchlist-change';
const EMPTY_QUOTES:Record<string,Feed>={};
const EMPTY_QUOTE_ERRORS:Record<string,string>={};
const focusRoute=()=>typeof window!=='undefined'&&window.location.hash===DESK_SESSION_FOCUS_HASH;
const attentionRoute=()=>typeof window!=='undefined'&&window.location.hash===DESK_ATTENTION_HASH;
function loadWatchlist(){try{return window.localStorage.getItem(WATCHLIST_KEY)??'';}catch{return '';}}
function exportJson(value:unknown,name:string){const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
export function Desk({analyses,feeds,settings,mode,runs,ledgerStatus,onRestore,apiKey,onOpen,working=false}:{analyses:Analysis[];feeds:Record<string,Feed>;settings:Settings;mode:string;runs:LedgerRun[];ledgerStatus:string;onRestore:(file:File)=>Promise<void>;apiKey:string;onOpen:(s:string)=>void;working?:boolean}){
 const [tab,setTab]=useState(()=>focusRoute()?'watch':attentionRoute()?'attention':readUi('deskTab','cohort' as string,(v):v is string=>typeof v==='string'&&['cohort','next','journal','rank','risk','watch','opportunities','portfolio','replay','events','alerts','attention'].includes(v))),[horizon,setHorizon]=useState(10),[phase,setPhase]=useState('CLOSED'),[strategy,setStrategy]=useState('all'),[regime,setRegime]=useState('all'),[journalVersion,setJournalVersion]=useState(DESK_VERSION),[page,setPage]=useState(0);
 useEffect(()=>writeUi('deskTab',tab),[tab]);
 const [alerts,setAlerts]=useState<DeskAlert[]>(()=>{try{return JSON.parse(localStorage.getItem('tplus.desk.alerts')??'[]');}catch{return [];}}),[opportunityGroup,setOpportunityGroup]=useState('all');
 const opportunities=useMemo(()=>opportunityRows(analyses),[analyses]);
 const events=useMemo(()=>transitions(runs,mode),[runs,mode]);
 const audit=useMemo(()=>rankAudit(runs,feeds,horizon,mode,settingsKey(settings),journalVersion),[runs,feeds,horizon,mode,settings,journalVersion]);
 const observations=useMemo(()=>runs.filter(r=>r.version===journalVersion&&r.mode===mode&&r.phase===phase&&sameStrategy(r.settingsKey,settingsKey(settings))&&(regime==='all'||r.regime===regime)).slice().reverse().flatMap(run=>run.rows.filter(row=>strategy==='all'||row.matches.includes(strategy)||row.triggers.includes(strategy)).map(row=>({run,row}))),[runs,mode,phase,strategy,regime,settings,journalVersion]);
 const journalSummary=useMemo(()=>{const outcomes=observations.map(({run,row})=>forwardOutcome(run,row,feeds[row.symbol],feeds.VNINDEX,horizon)).filter((x):x is NonNullable<typeof x>=>!!x);return {n:outcomes.length,mean:outcomes.length?outcomes.reduce((a,x)=>a+x.returnPct,0)/outcomes.length:null,mfe:outcomes.length?outcomes.reduce((a,x)=>a+x.mfe,0)/outcomes.length:null,mae:outcomes.length?outcomes.reduce((a,x)=>a+x.mae,0)/outcomes.length:null};},[observations,feeds,horizon]);
 const [watch,setWatch]=useState(loadWatchlist),[sessionFocus,setSessionFocus]=useState(loadDeskSessionFocus);
 const [savedSessionPlans,setSavedSessionPlans]=useState<FrozenSessionPlan[]>([]);
 const [historyStatus,setHistoryStatus]=useState('Đang đọc kế hoạch đã lưu…');
 const [archiveWatchId,setArchiveWatchId]=useState<string|null>(null);
 const modeSessionPlans=useMemo(()=>savedSessionPlans.filter(plan=>plan.mode===mode),[savedSessionPlans,mode]);
 useEffect(()=>{
  let active=true, revision=0;
  const sync=async()=>{
   const current=++revision;
   try{
    const plans=await listSessionPlans();
    if(active&&current===revision){setSavedSessionPlans(plans);setHistoryStatus('');}
   }catch{
    if(active&&current===revision)setHistoryStatus('Chưa đọc được lịch sử kế hoạch từ trình duyệt.');
   }
  };
  const unsubscribe=subscribeSessionPlans(()=>void sync());
  void sync();
  return()=>{active=false;unsubscribe();};
 },[]);
 useEffect(()=>{setArchiveWatchId(null);},[mode]);
 const [watchScope,setWatchScope]=useState<'focus'|'watchlist'>(()=>focusRoute()?'focus':'watchlist');
 const [autoScope,setAutoScope]=useState<{key:string;apiKey:string}|null>(null),[quoteStatus,setQuoteStatus]=useState(''),[quoteBusy,setQuoteBusy]=useState(false);
 const [snapshot,setSnapshot]=useState<{key:string;series:Record<string,Feed>;errors:Record<string,string>}|null>(null);
 const quotePlan=mode==='live'&&watchScope==='focus'
  ? modeSessionPlans.find(plan=>plan.id===(archiveWatchId??sessionFocus?.planId)) : undefined;
 const selectedFocus=mode==='live'&&watchScope==='focus'?(quotePlan
  ? {session:quotePlan.day,planId:quotePlan.id,symbols:quotePlan.rows.filter(row=>row.selected).map(row=>row.symbol)} : sessionFocus):null;
 const watchInput=selectedFocus?selectedFocus.symbols.join(', '):watch;
 const watchSelection=useMemo(()=>{
  if(!watchInput.trim())return {symbols:[],error:''};
  try{
   const symbols=parseWatchlist(watchInput);
   if(symbols.length>20)throw Error('Chọn tối đa 20 mã để theo dõi.');
   return {symbols,error:''};
  }catch(e){return {symbols:[],error:e instanceof Error?e.message:String(e)};}
 },[watchInput]);
 const watchKey=JSON.stringify([mode,quotePlan?.id??selectedFocus?.session??null,watchSelection.symbols]);
 const focusSession=selectedFocus?.session;
 const auto=autoScope?.key===watchKey&&autoScope.apiKey===apiKey;
 const quotes=snapshot?.key===watchKey?snapshot.series:EMPTY_QUOTES;
 const quoteErrors=snapshot?.key===watchKey?snapshot.errors:EMPTY_QUOTE_ERRORS;
 useEffect(()=>{
  const watchChanged=()=>setWatch(loadWatchlist());
  const focusChanged=()=>{setSessionFocus(loadDeskSessionFocus());setArchiveWatchId(null);};
  const storageChanged=(event:StorageEvent)=>{
   if(event.key===WATCHLIST_KEY||event.key===null)watchChanged();
   if(event.key===DESK_SESSION_FOCUS_KEY||event.key===null)focusChanged();
  };
  const routeChanged=()=>{
   if(focusRoute()){focusChanged();setWatchScope('focus');setTab('watch');}
   else if(attentionRoute())setTab('attention');
   else if(window.location.hash==='#desk')setWatchScope('watchlist');
  };
  window.addEventListener(WATCHLIST_EVENT,watchChanged);
  window.addEventListener(DESK_SESSION_FOCUS_EVENT,focusChanged);
  window.addEventListener('storage',storageChanged);
  window.addEventListener('hashchange',routeChanged);
  return()=>{
   window.removeEventListener(WATCHLIST_EVENT,watchChanged);
   window.removeEventListener(DESK_SESSION_FOCUS_EVENT,focusChanged);
   window.removeEventListener('storage',storageChanged);
   window.removeEventListener('hashchange',routeChanged);
  };
 },[]);
 const selectTab=(next:string)=>{
  setTab(next);
  if(next==='attention')window.history.replaceState(window.history.state,'',DESK_ATTENTION_HASH);
  else if((next!=='watch'&&focusRoute())||attentionRoute())window.history.replaceState(window.history.state,'','#desk');
 };
 const selectWatchScope=(next:typeof watchScope)=>{
  setArchiveWatchId(null);
  setWatchScope(next);
  window.history.replaceState(window.history.state,'',next==='focus'?DESK_SESSION_FOCUS_HASH:'#desk');
 };
 const watchSavedPlan=(plan:FrozenSessionPlan)=>{
  setArchiveWatchId(plan.id);
  setWatchScope('focus');
  window.history.replaceState(window.history.state,'',DESK_SESSION_FOCUS_HASH);
 };
 const previousQuotes=useRef<{key:string;series:Record<string,Feed>}|null>(null);
 const watchController=useRef<AbortController|null>(null);
 const [plans,setPlans]=useState<PositionPlan[]>(()=>{try{return JSON.parse(localStorage.getItem('tplus.desk.plans')??'[]');}catch{return [];}}),[capital,setCapital]=useState(()=>{try{const n=Number(localStorage.getItem('tplus.desk.capital'));return n>0?n:settings.capital;}catch{return settings.capital;}}),[planStatus,setPlanStatus]=useState('');
 const risk=useMemo(()=>{try{return {value:portfolioRisk(plans,capital,settings),error:''};}catch(e){return {value:null,error:String(e)};}},[plans,capital,settings]);
 const [symbol,setSymbol]=useState(''),[entry,setEntry]=useState(''),[stop,setStop]=useState(''),[shares,setShares]=useState('100'),[sector,setSector]=useState('');
 useEffect(()=>{
  setAutoScope(null);setSnapshot(null);setQuoteBusy(false);setQuoteStatus('');previousQuotes.current=null;
  return()=>{const c=watchController.current;watchController.current=null;c?.abort();};
 },[watchKey,apiKey]);
 useEffect(()=>{
  try{localStorage.setItem(WATCHLIST_KEY,watch);window.dispatchEvent(new Event(WATCHLIST_EVENT));}
  catch{setQuoteStatus('Không lưu được danh sách theo dõi.');}
 },[watch]);
 const refresh=useCallback(async()=>{
  if(watchController.current||mode==='demo'||!watchSelection.symbols.length)return;
  const c=new AbortController();watchController.current=c;setQuoteBusy(true);setQuoteStatus('Đang tải snapshot ngày mới nhất…');
  try{
   const r=await fetchFeeds(watchSelection.symbols,400,apiKey,c.signal,(done,total)=>{
    if(watchController.current===c)setQuoteStatus(`${done}/${total} chuỗi giá · gồm VNINDEX`);
   });
   if(watchController.current!==c)return;
   c.signal.throwIfAborted();
   setSnapshot({key:watchKey,series:r.series,errors:r.errors});
   setQuoteStatus(`Cập nhật lúc ${new Date().toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})} · nguồn D1, chưa xác minh độ trễ realtime.`);
  }catch(e){if(watchController.current===c)setQuoteStatus(c.signal.aborted?'Đã dừng.':String(e));}
  finally{if(watchController.current===c){watchController.current=null;setQuoteBusy(false);}}
 },[mode,watchSelection.symbols,apiKey,watchKey]);
 useEffect(()=>{if(!auto||mode==='demo')return;const tick=()=>{if(shouldPoll(Date.now(),true))void refresh();};tick();const timer=setInterval(tick,300_000);return()=>clearInterval(timer);},[auto,mode,refresh]);
 useEffect(()=>{if(capital>0)try{localStorage.setItem('tplus.desk.capital',String(capital));}catch{setPlanStatus('Không lưu được vốn khả dụng.');}},[capital]);
 useEffect(()=>{
  if(mode==='demo'||quotes===EMPTY_QUOTES||focusSession)return;
  const previous=previousQuotes.current;
  const incoming=alertSuggestions(analyses,quotes,Date.now(),previous?.key===watchKey?previous.series:EMPTY_QUOTES);
  previousQuotes.current={key:watchKey,series:quotes};
  if(!incoming.length)return;
  setAlerts(old=>{const next=mergeAlerts(old,incoming);try{localStorage.setItem('tplus.desk.alerts',JSON.stringify(next));}catch{setQuoteStatus('Cảnh báo chưa lưu được; kiểm tra dung lượng trình duyệt.');}return next;});
 },[quotes,analyses,mode,watchKey,focusSession]);
 const addPlan=()=>{try{const p={symbol:symbol.trim().toUpperCase(),entry:Number(entry),stop:Number(stop),shares:Number(shares),sector:sector.trim()};if(!/^[A-Z][A-Z0-9]{1,7}$/.test(p.symbol))throw Error('Mã không hợp lệ.');const next=[...plans,p];portfolioRisk(next,capital,settings);localStorage.setItem('tplus.desk.plans',JSON.stringify(next));setPlans(next);setPlanStatus('Đã lưu kế hoạch; chưa đặt lệnh.');}catch(e){setPlanStatus(String(e));}};
 return <div className="desk"><section className="panel desk-panel"><span className="eyebrow">SCAN CUỐI NGÀY → CHUẨN BỊ → THEO DÕI</span><h2>Theo dõi lựa chọn của Scanner</h2><p>Tự lưu mã từng được ưu tiên, có thể mua và thăm dò sau khi scan xong, rồi so sức mạnh qua nhiều phiên. Không cần nhập giao dịch. Nhật ký giữ lần quan sát đầu tiên theo ngày/phase/cấu hình; Demo tách riêng.</p><p role="status">{ledgerStatus}</p><details><summary>Phục hồi bản sao nhật ký</summary><p>Nhập JSON đã xuất từ Bàn giao dịch. Chỉ thêm lượt còn thiếu, không ghi đè bản đã có; file không chứa giá lịch sử.</p><input type="file" accept=".json" aria-label="Phục hồi nhật ký" onChange={e=>{const file=e.target.files?.[0];if(file)void onRestore(file);e.target.value='';}}/></details><div className="tabs">{[['cohort','Theo dõi tự động'],['journal','Nhật ký tín hiệu'],['rank','Kiểm định thứ hạng'],['attention','Hậu kiểm radar mới'],['watch','Theo dõi trong phiên'],['alerts','Cảnh báo']].map(([id,title])=><button key={id} className={tab===id?'active':''} onClick={()=>selectTab(id)}>{title}</button>)}</div><details className="desk-extra-tools"><summary>Công cụ nghiên cứu / bổ sung</summary><div className="tabs">{[['next','Phiên tới'],['opportunities','Cơ hội & điều kiện'],['risk','Vốn & rủi ro'],['portfolio','Backtest danh mục'],['replay','Replay giá'],['events','Lịch sự kiện']].map(([id,title])=><button key={id} className={tab===id?'active':''} onClick={()=>selectTab(id)}>{title}</button>)}</div></details></section>
 <WorkspaceSlot name="desk-cohort" active={tab==='cohort'}><CohortPanel runs={runs} feeds={feeds} mode={mode} working={working} onOpen={onOpen} onWatch={symbol=>{try{const old=watch.trim()?parseWatchlist(watch):[],next=[...new Set([...old,symbol])];if(next.length>20){setQuoteStatus('Theo dõi trong phiên đã đủ20 mã; nhóm theo dõi tự động vẫn giữ mã này.');return;}setWatch(next.join(', '));setQuoteStatus('Đã thêm '+symbol+' vào theo dõi trong phiên.');}catch(e){setQuoteStatus(String(e));}}}/></WorkspaceSlot>
 <WorkspaceSlot name="desk-rank" active={tab==='rank'}><HistoricalRanking feeds={feeds} settings={settings}/></WorkspaceSlot>
 <WorkspaceSlot name="desk-portfolio" active={tab==='portfolio'}><PortfolioLab feeds={feeds} settings={settings} mode={mode}/></WorkspaceSlot>
 <WorkspaceSlot name="desk-replay" active={tab==='replay'}><Replay feeds={feeds} settings={settings}/></WorkspaceSlot>
 {tab==='events'&&<EventCalendar/>}
 {tab==='attention'&&<AttentionStudyPanel feeds={feeds} mode={mode}/>}
 {tab==='alerts'&&<section className="panel desk-panel"><h3>Cảnh báo trong app · chỉ khi điều kiện đổi</h3><p>Lần cập nhật giá đầu tiên làm mốc so sánh, không phát cảnh báo chạm vùng từ một ảnh chụp đơn lẻ. Các snapshot tiếp theo phải cùng phiên và mới hơn; dùng cùng hàm kiểm tra vùng ticket. Chuyển trạng thái Scanner lấy từ nhật ký của cùng engine.</p><h4>Chuyển trạng thái từ nhật ký</h4>{events.filter(e=>e.expiresAt>Date.now()).slice(0,50).map(e=><article key={e.id} className="desk-event"><b>{e.symbol} · {e.kind}</b><p>{e.before.action} → {e.after.action}. {e.reason}</p><small>Giá {price(e.before.price)} → {price(e.after.missing?null:e.after.price)}; hiệu lực tới cuối ngày ghi nhận.</small></article>)}<h4>Cảnh báo giá từ danh sách theo dõi</h4><p>Cảnh báo chỉ ghi khi cập nhật danh sách theo dõi, có giá ngày hôm nay và không cũ hơn lượt scan tạo ticket. Chạm vùng chưa xác nhận mua. Hết ngày hoặc ticket thay đổi thì không còn active; đóng app không có push tự chạy.</p><button className="button ghost" onClick={()=>{const next=alerts.map(a=>({...a,ack:true}));try{localStorage.setItem('tplus.desk.alerts',JSON.stringify(next));setAlerts(next);}catch{setQuoteStatus('Không lưu được trạng thái đã đọc.');}}}>Đánh dấu đã đọc</button>{alerts.slice(0,100).map(a=><article key={a.id} className="desk-event"><button className="ticker" onClick={()=>onOpen(a.symbol)}>{a.symbol}</button><span>{a.kind} · {alertActive(a,analyses)?'ĐANG HIỆU LỰC':a.ack?'ĐÃ ĐỌC':'HẾT HIỆU LỰC'}</span><p>{a.message}</p><small>Phiên {a.session} · tải {new Date(a.dataAt).toLocaleString('vi-VN')} · ghi nhận {new Date(a.observedAt).toLocaleString('vi-VN')}</small></article>)}{!alerts.length&&<p>Chưa có cảnh báo. Thêm mã và cập nhật tại Theo dõi trong phiên.</p>}</section>}
 {tab==='opportunities'&&<section className="panel desk-panel"><h3>Cơ hội có điều kiện · không cần mọi mã có BUY</h3><p>Đối chiếu các playbook không bị hard veto. Ưu tiên ticket có vùng mua thật sự còn đạt chi phí/R:R trước, rồi mới điểm checklist. “Chờ” được tách thành chờ giá, chờ trigger và chưa đủ dư địa; không xem tất cả là từ chối mua.</p><div className="tabs">{[['all','Tất cả'],['READY','Có thể mua / thăm dò'],['TRIGGER','Chờ xác nhận'],['PRICE','Chờ giá'],['ECONOMICS','Chưa đủ biên'],['DISABLED','Thăm dò đang tắt'],['NO_PLAN','Chưa có kế hoạch']].map(([id,label])=><button key={id} data-tone={id==='READY'?'positive':id==='ECONOMICS'?'risk':'watch'} className={opportunityGroup===id?'active':''} onClick={()=>setOpportunityGroup(id)}>{label} ({id==='all'?opportunities.length:opportunities.filter(x=>x.group===id).length})</button>)}</div><div className="table-scroll"><table><thead><tr><th>Mã / quy tắc</th><th>Vùng mua khả thi</th><th>Giá so cap</th><th>Điều còn thiếu / phủ định</th></tr></thead><tbody>{opportunities.filter(x=>opportunityGroup==='all'||x.group===opportunityGroup).slice(0,100).map(o=><tr key={o.symbol}><td><button className="ticker" onClick={()=>onOpen(o.symbol)}>{o.symbol}</button><small>{o.playbook?.name??'Chưa có'} · {o.group}</small></td><td>{o.cap!=null&&o.low!=null&&o.cap>=o.low?`${price(o.low)}–${price(o.cap)}`:'Chưa có vùng đạt điều kiện kinh tế'}</td><td>{fmt(o.distancePct,2)}%<small>Dương = giá cao hơn cap; âm chưa có nghĩa mua ngay.</small></td><td>{o.reason}<small>{o.playbook?.trigger}</small><small>Phủ định: {o.playbook?.ticket?`Mất SL ${price(o.playbook.ticket.sl)} hoặc vượt TP/giá tối đa`:'Chờ hình thành cấu trúc có SL và cản hợp lệ'}</small></td></tr>)}</tbody></table></div></section>}
 {tab==='next'&&<section className="panel desk-panel"><h3>Kế hoạch phiên tới đã chuyển về T+ Scanner</h3>{!analyses.length&&<p>Quét Scanner trước để có kết luận và danh sách phiên tới.</p>}<p>Xem kết luận mở mua mới, danh sách chờ giá/chờ xác nhận, Market Health và biến động toàn danh sách tại workspace Scanner. Bàn giao dịch giữ nhật ký, vốn, theo dõi và mô phỏng.</p><button className="button primary" onClick={()=>{location.hash='scanner-summary';}}>Mở Kết luận & phiên tới</button></section>}
 {(tab==='journal'||tab==='rank')&&<section className="panel desk-panel"><p>Từ1.36 (DESK-8), score là Sức mạnh STRENGTH-1. Các phiên bản cũ giữ điểm checklist cũ; không gộp hai thang để kiểm định. Điểm thiếu không vào nhóm xếp hạng. Ngưỡng điểm chưa được xác nhận có lợi thế dự báo.</p><div className="desk-controls"><label>Phiên bản engine<select value={journalVersion} onChange={e=>{setJournalVersion(e.target.value);setPage(0);}}>{[...new Set([DESK_VERSION,...runs.map(r=>r.version)])].map(v=><option key={v} value={v}>{v==='DESK-1'?'1.27':v===DESK_VERSION?'1.38 · lựa chọn tự động':v==='DESK-8'?'1.36–1.37 · STRENGTH-1':v==='DESK-7'?'1.35 · checklist cũ':v==='DESK-6'?'1.33–1.34':v==='DESK-5'?'1.32':v==='DESK-4'?'1.31':v==='DESK-3'?'1.29–1.30':'DESK-2'===v?'1.28':v}</option>)}</select></label><label>Đánh giá sau<select value={horizon} onChange={e=>setHorizon(Number(e.target.value))}>{[5,10,20,40].map(n=><option key={n} value={n}>{n} phiên</option>)}</select></label>{tab==='journal'&&<><label>Nến lúc quan sát<select value={phase} onChange={e=>{setPhase(e.target.value);setPage(0);}}><option value="CLOSED">Đã chốt theo bộ lọc16:00</option><option value="EARLY">Quan sát sớm / có nến chưa chốt</option></select></label><label>Bộ lọc D<select value={strategy} onChange={e=>{setStrategy(e.target.value);setPage(0);}}><option value="all">Tất cả</option>{SMART_PRESETS.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Regime lúc ghi<select value={regime} onChange={e=>{setRegime(e.target.value);setPage(0);}}><option value="all">Tất cả</option>{[...new Set(runs.map(r=>r.regime))].map(r=><option key={r}>{r}</option>)}</select></label></>}<button className="button ghost" onClick={()=>exportJson({schema:1,runs},'tplus-signal-ledger.json')}>Sao lưu nhật ký JSON</button></div><p>Chỉ hiển thị cùng cấu hình hiện tại · {mode==='demo'?'DEMO':'dữ liệu thật'}. Entry giả định tại open phiên sau ngày thực sự ghi nhận, exit close sau {horizon} phiên; phí mua/bán, thuế và slippage theo cấu hình đã đóng băng. MFE/MAE là biên giá thô so giá entry sau slippage. Đây là nghiên cứu sự kiện, không mô phỏng SL, khả năng bán hay vốn chung.</p>{tab==='journal'?<><div className="desk-metrics"><div><b>{journalSummary.n}/{observations.length}</b><span>Sự kiện đủ kỳ đánh giá</span></div><div><b>{fmt(journalSummary.mean,2)}%</b><span>Lợi suất sau phí TB</span></div><div><b>{fmt(journalSummary.mfe,2)} / {fmt(journalSummary.mae,2)}%</b><span>MFE / MAE TB · các sự kiện có thể trùng mã, chồng kỳ</span></div></div><p>Không tạo lịch sử tín hiệu trước khi bạn cài bản này. Quan sát sớm có giá/ticket Scanner chưa chốt; bộ lọc D vẫn dùng nến đã chốt và hiển thị ngày tín hiệu riêng. Kết quả tương lai tính từ giá hiện được nguồn trả về, có thể chịu điều chỉnh hồi tố.</p><div className="table-scroll"><table><thead><tr>{['Ghi nhận / giá','Mã / điểm / regime','Trạng thái lúc ghi','Điều kiện D / ngày tín hiệu','Sau kỳ / MFE / MAE / vượt VNINDEX'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{observations.slice(page*40,page*40+40).map(({run,row})=>{const out=forwardOutcome(run,row,feeds[row.symbol],feeds.VNINDEX,horizon);return <tr key={run.id+row.symbol}><td>{new Date(run.observedAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}<small>Giá phiên {row.session} · {row.source}</small></td><td><button className="ticker" onClick={()=>onOpen(row.symbol)}>{row.symbol}</button><small>{row.scoreAvailable===false?'N/A':row.score} điểm · hạng {row.scoreAvailable===false?'—':row.rank} · {run.regime}</small></td><td>{row.action}<small>{row.reason}</small></td><td>{row.matches.map(label).join('; ')||'Chưa khớp'}<small>Trigger: {row.triggers.map(label).join('; ')||'chưa có'} · {row.signalSession??'N/A'}</small></td><td>{out?<>{fmt(out.returnPct,2)}%<small>MFE {fmt(out.mfe,2)} · MAE {fmt(out.mae,2)} · vượt chỉ số {fmt(out.excess,2)} đpt</small><small>{out.entryDate} → {out.exitDate}</small></>:windowLabels[forwardWindow(feeds[row.symbol],feeds.VNINDEX,run.mode,row.session,run.observedDate,horizon).state]}</td></tr>;})}</tbody></table></div><div className="desk-controls"><button disabled={page===0} onClick={()=>setPage(page-1)}>Trước</button><span>{observations.length} quan sát · trang {page+1}</span><button disabled={(page+1)*40>=observations.length} onClick={()=>setPage(page+1)}>Sau</button></div></>:<><h3>Điểm cao có chọn mã tốt hơn?</h3><p>Chia5 nhóm theo hạng Scanner đã đóng băng; nhóm1 là20% cao nhất. Chỉ nhận cohort đầy đủ ≥10 mã, cùng ngày ghi, qua lọc cơ bản lịch sử và nến đã chốt; cần đủ kết quả của toàn cohort. Trung bình mỗi cohort trước rồi trung bình theo ngày; các cửa sổ có thể chồng lấn, không phải mẫu độc lập.</p><div className="table-scroll"><table><thead><tr><th>Nhóm</th><th>Cohort / mã-sự kiện</th><th>Lợi suất sau phí TB</th><th>Vượt VNINDEX TB</th><th>MAE TB / không lãi sau phí</th></tr></thead><tbody>{audit.map(b=><tr key={b.bucket}><td>{b.bucket}{b.bucket===1?' · điểm cao nhất':''}</td><td>{b.cohorts} / {b.stocks}</td><td>{fmt(b.mean,2)}%</td><td>{fmt(b.meanExcess,2)} đpt</td><td>{fmt(b.meanMAE,2)}% / {fmt(b.failurePct,1)}%</td></tr>)}</tbody></table></div><p>Chưa đủ cohort → chưa kết luận. Không tối ưu điểm Scanner theo chính tập đánh giá này; chưa có universe lịch sử gồm mã hủy niêm yết.</p></>}</section>}
 {tab==='risk'&&<section className="panel desk-panel"><h3>Kế hoạch dùng chung một khoản vốn</h3><p>Bảng phân bổ trước giao dịch, chưa phải tài khoản hay backtest portfolio. Giá nhập là VNĐ/cp. Chỉ thêm vị thế long có0 &lt; SL &lt; entry. Nhãn ngành tự nhập; khối lượng theo lô100.</p><div className="desk-controls"><label>Vốn khả dụng (VNĐ)<input type="number" min="1" value={capital} onChange={e=>setCapital(Number(e.target.value))}/></label><button className="button ghost" onClick={()=>exportJson({capital,plans,settings,asOf:Date.now()},'tplus-capital-plan.json')}>Xuất kế hoạch</button><button className="button ghost" onClick={()=>{if(!window.confirm('Xóa toàn bộ kế hoạch vốn đã nhập?'))return;try{localStorage.removeItem('tplus.desk.plans');setPlans([]);setPlanStatus('Đã xóa kế hoạch.');}catch(e){setPlanStatus(String(e));}}}>Xóa kế hoạch đã nhập</button></div><div className="desk-controls">{[['Mã',symbol,setSymbol],['Ngành',sector,setSector],['Entry',entry,setEntry],['SL',stop,setStop],['Số cổ phiếu',shares,setShares]].map(([title,value,set])=><label key={title as string}>{title as string}<input value={value as string} onChange={e=>(set as (v:string)=>void)(e.target.value)}/></label>)}<button className="button primary" onClick={addPlan}>Thêm kế hoạch</button></div><p role="status">{planStatus||risk.error}</p>{risk.value&&<><div className="desk-metrics"><div><b className={risk.value.overBudget?'negative':''}>{fmt(risk.value.cash,0)}đ</b><span>Vốn còn lại sau phí mua</span></div><div><b>{fmt(risk.value.riskPct,2)}%</b><span>Rủi ro dự kiến tại các SL · {fmt(risk.value.risk,0)}đ</span></div></div>{risk.value.overBudget&&<p className="negative">Kế hoạch vượt vốn; giảm khối lượng trước khi thực hiện.</p>}<div className="table-scroll"><table><thead><tr><th>Mã / ngành</th><th>Entry / SL / cp</th><th>Vốn / tỷ trọng</th><th>Rủi ro tại SL</th><th>Thao tác</th></tr></thead><tbody>{risk.value.positions.map((p,i)=><tr key={p.symbol}><td>{p.symbol}<small>{p.sector||'Chưa phân ngành'}</small></td><td>{price(p.entry)} / {price(p.stop)} / {p.shares}</td><td>{fmt(p.cost,0)}đ / {fmt(p.weight,1)}%</td><td>{fmt(p.risk,0)}đ</td><td><button onClick={()=>{try{const next=plans.filter((_,j)=>j!==i);localStorage.setItem('tplus.desk.plans',JSON.stringify(next));setPlans(next);}catch(e){setPlanStatus(String(e));}}}>Xóa</button></td></tr>)}</tbody></table></div><p>Tập trung ngành: {risk.value.sectors.map(s=>`${s.sector} ${fmt(s.weight,1)}%`).join(' · ')||'chưa có kế hoạch'}.</p><p>Rủi ro = tổng (chi phí mua − thu ròng nếu bán đúng SL), có phí, thuế và slippage cấu hình. Đây không phải mức lỗ tối đa: gap/sàn/không khớp có thể làm lỗ lớn hơn. Chưa mô phỏng tương quan, tiền/chứng khoán chờ về hoặc giao dịch thực.</p></>}</section>}
 {tab==='watch'&&<>
 <DeskSessionPlanReview plans={modeSessionPlans} handoff={sessionFocus} quotePlanId={quotePlan?.id??null} historyStatus={historyStatus} mode={mode} feeds={feeds} apiKey={apiKey} runs={runs} onOpen={onOpen} onWatch={watchSavedPlan}/>
 <section className="panel desk-panel">
  <h3>Theo dõi trong phiên</h3>
  <div className="desk-controls" role="group" aria-label="Phạm vi theo dõi">
   <button type="button" className="button ghost" aria-pressed={!!selectedFocus} disabled={!sessionFocus||mode==='demo'} onClick={()=>selectWatchScope('focus')}>Danh sách phiên · tối đa 5</button>
   <button type="button" className="button ghost" aria-pressed={!selectedFocus} onClick={()=>selectWatchScope('watchlist')}>Watchlist cá nhân · tối đa 20</button>
  </div>
  {selectedFocus
   ?<p>Phiên chọn <b>{selectedFocus.session}</b> · {watchSelection.symbols.length} mã{quotePlan?' · dùng ticket đã lưu':''}.</p>
   :<p>{watchSelection.symbols.length}/20 mã trong watchlist cá nhân.{mode==='demo'?' Demo chỉ xem giao diện.':''}</p>}
  <p>Cập nhật snapshot D1 mỗi 5 phút khi đã bật tự cập nhật và trong khung giờ ngày thường 9:00–15:05, nghỉ trưa 11:30–13:00. Lịch phiên dựa trên ngày thường. Giá nguồn D1 có thể trễ so với bảng giá.</p>
  <div className="desk-controls">
   {!selectedFocus&&<label>Danh sách theo dõi<input value={watch} onChange={e=>setWatch(e.target.value)} placeholder="ORS, VSC, …"/></label>}
   <button type="button" className="button primary" disabled={quoteBusy||mode==='demo'||!watchSelection.symbols.length} onClick={()=>void refresh()}>Cập nhật giá</button>
   <label><input type="checkbox" disabled={mode==='demo'||!watchSelection.symbols.length} checked={auto} onChange={e=>setAutoScope(e.target.checked?{key:watchKey,apiKey}:null)}/> Tự cập nhật 5 phút</label>
   {quoteBusy&&<button type="button" onClick={()=>watchController.current?.abort()}>Dừng</button>}
  </div>
  <p role="status">{watchSelection.error||quoteStatus}</p>
  <p>{quotePlan?'Mốc so sánh lấy từ ticket đã lưu; cảnh báo tự động dùng cho watchlist cá nhân.':selectedFocus?.planId?'Thiếu bản kế hoạch gốc; chỉ hiển thị giá của các mã còn lưu.':selectedFocus?'Danh sách v1.75 chỉ lưu ngày và mã; chỉ hiển thị giá.':'Mốc so sánh lấy từ ticket của lượt quét.'} Giá chạm vùng cần đối chiếu xác nhận. Chuyển danh sách sẽ đặt lại tự cập nhật.</p>
  {!!watchSelection.symbols.length&&<div className="table-scroll"><table>
   <thead><tr><th>Mã / nguồn / phiên</th><th>Giá mới nhất</th><th>Quan sát với kế hoạch</th><th>Điều cần làm</th></tr></thead>
   <tbody>{watchSelection.symbols.map(s=>{
    const feed=quotes[s], last=feed?.candles.at(-1), analysis=analyses.find(row=>row.row.symbol===s);
    const frozenRow=quotePlan?.rows.find(row=>row.selected&&row.symbol===s);
    const watchLabel=feed?(quotePlan?frozenWatchLabel(quotePlan,frozenRow,feed,quotes.VNINDEX):selectedFocus?'Bản lưu chỉ có mã · thiếu mốc đối chiếu':last?watchZone(last.close,analysis?.ticket??null):'Thiếu giá'):null;
    return <tr key={s}>
     <td><button className="ticker" onClick={()=>onOpen(s)}>{s}</button>{feed&&<small>{feed.source} · {feed.sessionDate} · tải {new Date(feed.fetchedAt).toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</small>}{feed&&feed.sessionDate!==vnToday()&&<small className="amber-text">Chưa có giá ngày hôm nay</small>}</td>
     <td>{last?price(last.close):'—'}</td>
     <td>{watchLabel??(frozenRow&&!frozenRow.ticket?'Chưa có ticket trong kế hoạch gốc':quoteErrors[s]?'Nguồn giá báo lỗi':'Chờ cập nhật giá')}</td>
     <td>{frozenRow?frozenWatchNext(frozenRow):selectedFocus?'Đối chiếu nguồn giá của mã.':last?'Đối chiếu bảng giá và tín hiệu của ticket.':'Cập nhật giá để đối chiếu kế hoạch.'}</td>
    </tr>;
   })}</tbody>
  </table></div>}
  {Object.entries(quoteErrors).map(([s,e])=><p key={s} className="negative">{s}: {e}</p>)}
 </section></>}
 </div>;
}
