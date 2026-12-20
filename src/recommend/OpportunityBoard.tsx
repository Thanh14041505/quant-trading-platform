import {InfoKind} from './InfoKind';
import {useEffect,useMemo,useState} from 'react';
import {DECISIONS} from '../execution';
import {price,fmt} from '../model';
import type {Analysis,Feed,Settings} from '../model';
import {DESK_SESSION_FOCUS_HASH,saveDeskSessionFocus} from '../desk/session-focus';
import {captureSessionPlan,loadSessionPlan,saveSessionPlan,sessionPlanId} from '../desk/session-plan';
import type {FrozenSessionPlan} from '../desk/session-plan';
import {settingsKey} from '../desk/settings-key';
import {ScanRelativeCell,ScanRelativeEvidence} from '../workspace/ScanRelativeEvidence';
import type {ScanRelativeReport} from '../workspace/scan-relative';
import type {RecommendReport,Pick} from './engine';
import {MarkHeld} from './SessionReview';
import {sessionEntry,SESSION_FOCUS_LIMIT} from './session-opportunities';
import type {SessionOpportunity,SessionPriority} from './session-opportunities';
import {SHORT_RADAR_LABELS} from './short-radar';
import type {useAttentionWorkspace} from './use-attention';
import {PatternBoard} from './PatternBoard';
import {EffortReadout} from '../workspace/EffortReadout';
import {StructureEvidence} from './StructureSetups';
import type {OpenSetup} from './StructureSetups';
import {recommendationTicket} from './engine';
import {ParticipantSummary} from '../institutional/ParticipantSummary';
import type {ParticipantHistory,ParticipantSubjectWindow} from '../institutional/participant-history';
import type {SectorContext} from '../workspace/sector-context';
import {SymbolSectorWave} from './SectorWaveRead';
import './session-plan.css';

const priorityLabels: Record<SessionPriority,string> = {
  BUY:'Đủ điều kiện T+',PROBE:'Thăm dò T+',WATCH:'Theo dõi',REVIEW:'Chưa vào danh sách',
};

function SessionCard({row,onOpen,onBacktest,participant,participantDay,sectorContext}: {row:SessionOpportunity;onOpen?:OpenSetup;onBacktest?:(s:string)=>void;
  participant?:ParticipantSubjectWindow;participantDay?:string|null;sectorContext:SectorContext}) {
  const {analysis:a,radar,execution}=row;
  const ticker=a.row.symbol;
  const plan = a.playbooks.find(p=>p.id===a.primaryId);
  const structure=execution?.structure;
  const selectedStructure=execution?.source==='STRUCTURE' ? structure : undefined;
  const ticket=recommendationTicket(a,execution);
  const entry = sessionEntry(ticket);
  const gates = execution?.gates ?? [];
  const executionReady = row.priority==='BUY'||row.priority==='PROBE';
  const lead = row.record?.nextCondition ?? selectedStructure?.reason ?? (executionReady ? `Kiểm tra giá thực trong vùng và xác nhận của ${plan?.name ?? 'ticket hiện có'}.`
    : gates[0]?.detail || (a.decision!=='WAIT_SETUP' ? a.reason : radar?.next || a.reason));
  const openChart = () => onOpen?.(ticker,selectedStructure);

  return <article className="session-plan-card">
    <header className="session-plan-card-head">
      <div><button type="button" className="rc-ticker" onClick={openChart}>{ticker}</button>
        <span> <InfoKind of="price"/>{price(a.row.price)} nghìn VNĐ</span></div>
      <b className={executionReady?'positive':''}>{priorityLabels[row.priority]}</b>
    </header>
    <p className="session-plan-muted">{selectedStructure?.formation.name ?? plan?.name ?? 'Chưa có playbook cho điểm vào'}{radar && ` · ${SHORT_RADAR_LABELS[radar.state]}`}</p>
    <ScanRelativeCell row={row.relative}/>
    <SymbolSectorWave context={sectorContext} symbol={ticker} asOf={a.feed.sessionDate}/>
    {participant && <ParticipantSummary read={participant} period={5} day={participantDay??null}/>}
    <p><InfoKind of="evidence"/>{lead}</p>
    <EffortReadout read={a.priceVolume?.session===a.feed.sessionDate?a.priceVolume:undefined} brief/>
    {selectedStructure ? <StructureEvidence row={selectedStructure}/> : entry && ticket ? <p className="session-plan-levels">
      <InfoKind of="levels"/>Vùng theo ticket <b>{price(entry.low)}–{price(entry.high)}</b> · TP1 {price(ticket.tp1)} · SL {price(ticket.sl)} · <InfoKind of="economics"/>R:R ròng {ticket.netRRNow==null?'—':fmt(ticket.netRRNow,2)+'x'}
    </p> : <p className="session-plan-muted">Chưa có khoảng giá mua khả thi theo ticket.</p>}
    <details>
      <summary>Bằng chứng và điều kiện</summary>
      <ScanRelativeEvidence row={row.relative}/>
      {structure && !selectedStructure && <StructureEvidence row={structure} details/>}
      {radar && <div className="session-plan-evidence">
        <p><b>{SHORT_RADAR_LABELS[radar.state]}</b> · {radar.reason}</p>
        <p>{radar.next}</p>
        {radar.trigger!=null && <p><InfoKind of="levels"/>Mốc cấu trúc {price(radar.trigger)} nghìn VNĐ{radar.invalidation!=null && ` · mốc mất cấu trúc ${price(radar.invalidation)}`}{radar.rvol!=null && ` · RVOL ${fmt(radar.rvol,2)}x`}</p>}
        {radar.warnings.map(note=><p className="session-plan-muted" key={note}>{note}</p>)}
      </div>}
      <div className="session-plan-evidence">
        <p>Scanner gốc · {DECISIONS[a.decision]} · {a.reason}</p>
        {gates.length>0 && <ul>{gates.map((gate,i)=><li key={gate.id+i}>{gate.detail}</li>)}</ul>}
      </div>
      <div className="session-plan-actions">
        {onOpen && <button type="button" className="button ghost" onClick={openChart}>Chart &amp; vùng giá {ticker}</button>}
        {onBacktest && <button type="button" className="button ghost" onClick={()=>onBacktest(ticker)}>Backtest mã {ticker}</button>}
      </div>
    </details>
  </article>;
}

function HoldCard({pick,review,onOpen,sectorContext,asOf,analysis}: {pick:Pick;analysis?:Analysis;review?:string;onOpen?:(s:string)=>void;sectorContext:SectorContext;asOf:string}) {
  return <article className="session-plan-card">
    <header className="session-plan-card-head"><button type="button" className="rc-ticker" onClick={()=>onOpen?.(pick.symbol)}>{pick.symbol}</button><b><InfoKind of="score"/>{pick.score}/100</b></header>
    <p>{pick.strategy} · {pick.label ?? pick.thesis}</p>
    <SymbolSectorWave context={sectorContext} symbol={pick.symbol} asOf={asOf}/>
    <p className="session-plan-levels"><InfoKind of="levels"/>Vùng test {pick.buyZone ? pick.buyZone.map(price).join('–') : '—'} · mốc xem lại {price(pick.stop)} · R:R {fmt(pick.rr,2)}×</p>
    {review && <p className="session-plan-muted">{review}</p>}
    <EffortReadout read={analysis?.priceVolume?.session===asOf?analysis.priceVolume:undefined} brief/>
    <MarkHeld symbol={pick.symbol}/>
  </article>;
}

export function OpportunityBoard({active,analyses,feeds,settings,scope,report,relative,mode,attention,onOpen,onBacktest,onScanner,onHold,onSector,onLeaders,onTplus,onWyckoff,participantHistory,sectorContext}: {
  active:boolean;
  analyses: Analysis[];
  feeds: Record<string,Feed>;
  settings:Settings;
  scope:readonly string[];
  report:RecommendReport;
  relative:ScanRelativeReport;
  mode:'live'|'demo';
  attention:ReturnType<typeof useAttentionWorkspace>;
  participantHistory:ParticipantHistory|null;
  sectorContext:SectorContext;
  onOpen?:OpenSetup;
  onBacktest?:(s:string)=>void;
  onScanner?:()=>void;
  onHold:(kind:'technical'|'combined')=>void;
  onSector:()=>void;
  onLeaders:()=>void;
  onTplus:()=>void;
  onWyckoff?:()=>void;
}) {
  const [query,setQuery] = useState('');
  const [holdKind,setHoldKind] = useState<'technical'|'combined'>('technical');
  const [saveError,setSaveError] = useState('');
  const [saving,setSaving] = useState(false);
  const [archive,setArchive] = useState<{id:string;plan:FrozenSessionPlan|null}|null>(null);
  const [selection,setSelection] = useState<{id:string;omitted:string[]}|null>(null);
  const {queue,context}=attention;
  const symbol = query.trim().toUpperCase();
  const lookup = symbol ? [...queue.bySymbol.values()].filter(row=>row.analysis.row.symbol.includes(symbol)).slice(0,5) : [];
  const held = (holdKind==='technical'?report.technicalHold:report.hold).filter(p=>p.rangeEntry?.state==='IN_RANGE').slice(0,3);
  const day = report.asOf;
  const identity = useMemo(()=>mode==='live' && /^\d{4}-\d{2}-\d{2}$/.test(day)
    ? sessionPlanId({day,mode,scope,settings}) : '',[day,mode,scope,settings]);
  useEffect(()=>{
    if (!identity) return;
    let current=true;
    setSaveError('');
    loadSessionPlan(identity).then(plan=>{if(current)setArchive({id:identity,plan:plan??null});})
      .catch(e=>{if(current){setArchive({id:identity,plan:null});setSaveError(e instanceof Error ? e.message : String(e));}});
    return ()=>{current=false;};
  },[identity]);
  const frozen = archive?.id===identity ? archive.plan : null;
  const focusedSymbols = queue.focus.map(row=>row.analysis.row.symbol);
  const omitted = selection?.id===identity ? selection.omitted : [];
  const selectedSymbols = focusedSymbols.filter(s=>!omitted.includes(s));
  const settingsId = settingsKey(settings);
  const scanIsCurrent = analyses.every(a=>a.analysisSettingsKey===settingsId &&
    a.feed.fetchedAt===feeds[a.row.symbol]?.fetchedAt && a.feed.sessionDate===feeds[a.row.symbol]?.sessionDate);
  const ready = !report.provisional && scanIsCurrent && queue.ranked.every(row=>row.analysis.feed.sessionDate===day);

  function markSelected(symbol:string,checked:boolean) {
    setSelection({id:identity,omitted:checked ? omitted.filter(s=>s!==symbol) : [...omitted,symbol]});
  }

  async function trackFocus() {
    if (!identity || saving || (!frozen && !ready)) return;
    setSaving(true);
    setSaveError('');
    try {
      const saved = frozen ?? (await saveSessionPlan(captureSessionPlan({day,mode,scope,settings,
        ordered:queue.ranked,selectedSymbols,relative,benchmark:feeds.VNINDEX,now:Date.now(),attention:context,
      }))).plan;
      setArchive({id:identity,plan:saved});
      saveDeskSessionFocus({session:saved.day,planId:saved.id,symbols:saved.rows.filter(row=>row.selected).map(row=>row.symbol)});
      window.location.hash = DESK_SESSION_FOCUS_HASH;
    } catch(e) {setSaveError(e instanceof Error ? e.message : String(e));}
    finally {setSaving(false);}
  }

  return <section className="panel session-plan" aria-label="Kế hoạch phiên tới">
    <header className="session-plan-head">
      <div><h2>Kế hoạch phiên tới</h2>
        <p>Mẫu so sánh {relative.count}/{relative.requested} mã · {relative.asOf ?? 'chưa có phiên đủ dữ liệu'} · giá D đã chốt.</p></div>
      <div className="session-plan-actions">
        <button type="button" className="button ghost" onClick={onLeaders}>Xem top 10 sức mạnh</button>
        {onScanner && <button type="button" className="button ghost" onClick={onScanner}>So toàn bộ mã trong Scanner</button>}
        <button type="button" className="button ghost" onClick={onSector}>Dòng tiền ngành</button>
        {onWyckoff&&<button type="button" className="button ghost" onClick={onWyckoff}>Theo dõi nền Wyckoff</button>}
      </div>
    </header>
    <div className="session-plan-metrics" aria-label="Trạng thái T+ trong mẫu">
      <span><b>{queue.buy}</b> đủ điều kiện T+</span>
      <span><b>{queue.probe}</b> thăm dò</span>
      <span><b>{queue.watch}</b> đáng theo dõi</span>
      <span><b>{queue.extended}</b> đã kéo xa theo nhịp tăng</span>
    </div>
    {report.summary.strongBear && <p className="session-plan-risk">VNINDEX giảm mạnh · bộ điều kiện T+ vẫn áp dụng giới hạn mở mua mới.</p>}
    <div className="session-plan-group">
      <div className="session-plan-section-title">
        <div><h3>T+ · {queue.focus.length}/{SESSION_FOCUS_LIMIT} mã ưu tiên</h3>
          <p>Ưu tiên ticket còn hiệu lực và cấu trúc. Trong cùng nhóm, xét cầu đa phiên, vị trí giá, nhịp tăng và sức mạnh tương đối.</p></div>
        {mode==='live' && <div className="session-plan-actions">
          <a className="button ghost" href={DESK_SESSION_FOCUS_HASH}>Xem lịch sử bàn giao</a>
          <button type="button" className="button primary" disabled={saving||archive?.id!==identity||(!frozen&&!ready)} onClick={()=>void trackFocus()}>
            {saving?'Đang bàn giao…':frozen?'Mở kế hoạch đã bàn giao':selectedSymbols.length?`Bàn giao ${selectedSymbols.length} mã`:'Lưu kế hoạch trống'}
          </button>
        </div>}
      </div>
      {saveError && <p role="alert">{saveError}</p>}
      {mode==='live' && frozen && <p role="status">Đã bàn giao phiên {frozen.day} · {frozen.rows.filter(row=>row.selected).map(row=>row.symbol).join(', ') || 'danh sách trống'}. Kết quả tính hiện tại hiển thị bên dưới.</p>}
      {mode==='live' && !frozen && !ready && <p>Chờ nến chốt và kết quả cùng phiên, cùng cấu hình để bàn giao.</p>}
      {queue.focus.length>0 ? <div className="session-plan-grid">{queue.focus.map(row=>{
        const ticker=row.analysis.row.symbol;
        return <div key={ticker} className="session-plan-choice">
          {mode==='live' && !frozen && <label><input type="checkbox" checked={!omitted.includes(ticker)} disabled={!ready||saving}
            onChange={e=>markSelected(ticker,e.target.checked)}/> Bàn giao {ticker}</label>}
          <SessionCard row={row} onOpen={onOpen} onBacktest={onBacktest} participant={participantHistory?.bySymbol[ticker]?.windows[5]} participantDay={participantHistory?.asOf} sectorContext={sectorContext}/>
        </div>;
      })}</div> :
        <p className="session-plan-muted">Chưa có mã đủ bằng chứng cho danh sách ưu tiên. Có thể xem trạng thái riêng của từng mã bên dưới.</p>}
    </div>
    <div className="session-plan-actions"><button type="button" className="button ghost" onClick={onTplus}>
      Xem điều kiện mua và kịch bản cấu trúc
    </button>{mode==='live' && <a className="button ghost" href="#institutional">Mở ma trận khối ngoại &amp; tự doanh</a>}</div>
    {active&&<PatternBoard analyses={analyses} report={report} onOpen={onOpen}/>}
    <div className="session-plan-group">
      <div className="session-plan-section-title">
        <div><h3>Hold · {held.length} mã để nghiên cứu</h3><p>Ưu tiên theo kết quả Hold hiện có của app.</p></div>
        <label>Phương pháp <select value={holdKind} onChange={e=>setHoldKind(e.target.value as 'technical'|'combined')}>
          <option value="technical">Chỉ PTKT</option><option value="combined">PTKT + cơ bản</option>
        </select></label>
        <button type="button" className="button ghost" onClick={()=>onHold(holdKind)}>Mở toàn bộ Hold</button>
      </div>
      {held.length ? <div className="session-plan-grid">{held.map(pick=><HoldCard analysis={queue.bySymbol.get(pick.symbol)?.analysis} key={pick.symbol} pick={pick} review={holdKind==='combined'?report.holdReview.get(pick.symbol):undefined} onOpen={onOpen} sectorContext={sectorContext} asOf={day}/>)}</div> :
        <p className="session-plan-muted">Chưa có mã đạt phương pháp Hold này trong lượt quét.</p>}
    </div>
    <details className="session-plan-group">
      <summary>Tra trạng thái mã trong lượt quét</summary>
      <label>Tìm theo mã <input value={query} placeholder="Ví dụ PCB" onChange={e=>setQuery(e.target.value)}/></label>
      {symbol && (lookup.length ? <div className="session-plan-grid">{lookup.map(row=><SessionCard key={row.analysis.row.symbol} row={row} onOpen={onOpen} onBacktest={onBacktest}
        participant={participantHistory?.bySymbol[row.analysis.row.symbol]?.windows[5]} participantDay={participantHistory?.asOf} sectorContext={sectorContext}/>)}</div> :
        <p role="status">Chưa có phân tích cho mã này trong lượt quét.</p>)}
    </details>
    <details className="session-plan-group">
      <summary>Cách đọc sức mạnh và nhịp tăng</summary>
      <p>Mỗi mã được so với các mã khác trong danh sách quét. Kỳ 5/10 dùng mẫu 11 nến đã chốt. Kỳ 20 cần mẫu riêng đủ 21 nến cùng lịch. Rổ chia vốn đều tại đầu từng kỳ.</p>
      <p>Nhịp tăng đọc nền giá, mức đóng cửa, khối lượng và khoảng cách đến mốc vượt. Kết quả dùng để chọn việc cần kiểm tra, còn trạng thái mua được lấy từ ticket T+ của app. Tín hiệu quan sát này chưa có xác suất thắng đã hiệu chỉnh.</p>
    </details>
  </section>;
}
