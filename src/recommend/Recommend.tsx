import {InvestmentRead,band} from '../decision/InvestmentRead';
import type {InvestmentProfile} from '../decision/action-plan';
import {DividendBadge} from '../overview/DividendBadge';
import {CandidateConditions} from '../overview/CandidateConditions';
import {pickPlan,scannerPlan} from '../overview/candidate-plan';
import type {DecisionRecord} from '../decision/record';
import {Browse,Track} from './Browse';
import {Tag} from '../decision/Compact';
import {HorizonPanel} from '../decision/HorizonPanel';
import {PolicyExperimentPanel} from '../decision/PolicyExperimentPanel';
import {DecisionRunPanel} from '../decision/DecisionRunPanel';
import {lazy,Suspense} from 'react';
const GoalBoard=lazy(()=>import('./GoalBoard'));
const TrendMatrix=lazy(()=>import('./TrendMatrix'));
import {metricValue} from '../hold/engine.mjs';
import {InfoKind} from './InfoKind';
import {EffortReadout} from '../workspace/EffortReadout';
import type {PvRead} from '../price-volume';
import {FastPanel} from './FastPanel';
import {DividendBoard} from '../hold/DividendBoard.jsx';
import {PositionBoard} from '../hold/PositionBoard.jsx';
import {ForwardBook,useForwardBook} from '../signal-events/ForwardBook';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Analysis, Feed, Settings } from '../model';
import { price as priceFmt, fmt } from '../model';
import type {useReport} from './use-report';
import type { HoldEvidence, Pick, RecommendReport } from './engine';
import { syncFundamentalBoard } from '../hold/fundamental-batch.mjs';
import { tradingIndustryMembership } from '../workspace/industries';
import { readRecord } from '../hold/storage.mjs';
import {SessionReview,Positions,MarkHeld,usePositions} from './SessionReview';
import {sectorSpread} from './sector-spread';
import {sectorRotation} from './sector-rotation';
import {SectorRotationView} from './SectorRotationView';
import {OpportunityBoard} from './OpportunityBoard';
import {useAttentionWorkspace} from './use-attention';
import {RelativeLeaders} from './RelativeLeaders';
import type {ScanPeerGroups} from '../workspace/scan-peer-groups';
import {DivergenceRadar} from '../DivergenceMonitor';
import type {ScanRelativePeriod,ScanRelativeReport} from '../workspace/scan-relative';
import type {ParticipantHistoryClient} from '../institutional/client';
import {participantCalendar,participantHistory} from '../institutional/participant-history';
import {ParticipantSummary} from '../institutional/ParticipantSummary';
import {BuyAudit} from './BuyAudit';
import type {BuyAuditInput} from './buy-audit';
import {StructureEvidence, StructureSetups} from './StructureSetups';
import type {OpenSetup} from './StructureSetups';
import type {SectorContext} from '../workspace/sector-context';
import {SectorWaveBoard,SymbolSectorWave} from './SectorWaveRead';
import {RangeEntryDetails} from './RangeEntryDetails';
import {WyckoffWatch} from './WyckoffWatch';
import {buildWyckoffWatch} from './wyckoff-watch';
import './recommend.css';
import './recommend-ui.css';
import './sector-wave.css';
import './workspace.css';

type Tab = 'plan' | 'divergence' | 'wyckoff' | 'leaders' | 'sector' | 'tplus' | 'hold' | 'accumulate' | 'reversal' | 'strategy';
const TABS: { id: Tab; label: string }[] = [
  { id: 'plan', label: 'Kế hoạch phiên tới' },
  { id: 'leaders', label: 'Dẫn đầu 5/10/20' },
  { id: 'divergence', label: 'Phân kỳ' },
  { id: 'wyckoff', label: 'Wyckoff' },
  { id: 'sector', label: 'Dòng tiền ngành' },
  { id: 'tplus', label: 'Mua T+' },
  { id: 'hold', label: 'Hold dài hạn' },
  { id: 'accumulate', label: 'Vùng mua gom' },
  { id: 'reversal', label: 'Đảo chiều từ đáy' },
  { id: 'strategy', label: 'Theo chiến thuật' },
];

const zoneText = (z: [number, number] | null) => z ? `${priceFmt(z[0])} – ${priceFmt(z[1])}` : '—';
const confClass = (c: string) => c === 'Cao' ? 'c-high' : c === 'Khá' ? 'c-good' : c === 'Trung bình' ? 'c-mid' : 'c-low';

function ScoreBars({ p }: { p: Pick }) {
  return <div className="rc-bars">{p.factors.map(f => (
    <div className="rc-bar" key={f.label} title={f.detail}>
      <div className="rc-bar-head"><span><InfoKind of="score"/>{f.label}</span><b>{f.points.toFixed(0)}<em>/{f.max.toFixed(0)}</em></b></div>
      <div className="rc-bar-track"><span style={{ width: `${f.max > 0 ? Math.min(100, (f.points / f.max) * 100) : 0}%` }} /></div>
    </div>
  ))}</div>;
}

function PickCard({ profile, p, onOpen, sectorContext, asOf, volumeRead, decision, dividendDates }: { profile?:InvestmentProfile; p: Pick; dividendDates?:readonly string[]; decision?:DecisionRecord; volumeRead?:PvRead; onOpen?: OpenSetup; sectorContext: SectorContext; asOf:string }) {
  const [open, setOpen] = useState(false);
  const showChart = () => onOpen?.(p.symbol,p.structureSelected ? p.structure : undefined);
  const entry = p.rangeEntry;
  return <div className="rc-card" data-state={entry?.state}>
    {entry && p.category!=='hold' && <p className={'rc-entry-status' + (entry.state === 'IN_RANGE' ? ' in-range' : '')}>{p.label}</p>}
    <div className="rc-card-top" onClick={() => setOpen(o => !o)}>
      <div className="rc-sym">
        <button className="rc-ticker" onClick={e => { e.stopPropagation(); showChart(); }}>{p.symbol}</button>
        <small>{p.strategy}</small>
        <small>RS {p.rsRating==null?'thiếu':p.rsRating.toFixed(1)+' · phủ '+Math.round((p.rankCoverage??0)*100)+'%'}{p.rsLeadsPrice?' · dẫn giá':''}</small>
      </div>
      <div className="rc-score">
        <InfoKind of="score"/>
        <div className={'rc-score-num ' + confClass(p.confidence)}>{p.score}<em>/100</em></div>
        <Track value={p.score}/>
        <span className={'rc-conf ' + confClass(p.confidence)}>Mức đạt tiêu chí · {p.confidence}</span>
      </div>
    </div>
    <div className="qr-industry"><Tag>{p.sector?.name||'Chưa rõ ngành'}</Tag>
      {p.sector?.grade&&<b>Nhóm {p.sector.grade}</b>}
      {p.sector?.changePp!=null&&<span className={p.sector.changePp<0?'neg':'pos'}>Δ {fmt(p.sector.changePp,2)} đpt</span>}
    </div>
    <div className="rc-meta">
      <span><InfoKind of="price"/>Giá <b>{priceFmt(p.price)}</b></span>
      {entry&&<>
        <span><InfoKind of="levels"/>Vùng quan sát {p.category==='hold'&&!p.stage2?'MA20 tuần/tháng ':''}<b>{p.category==='hold'?band(entry.reference):entry.reference?zoneText(entry.reference):'—'}</b></span>
        <span className="qr-risk">Vô hiệu <b>{p.stop!=null?priceFmt(p.stop):'—'}</b></span>
        <span>Cản gần <b>{entry.resistance?priceFmt(entry.resistance.price):'—'}</b></span>
      </>}
      {!entry && <span><InfoKind of="levels"/>{p.category === 'hold' ? 'Vùng kỹ thuật' : 'Vùng theo ticket'} <b>{zoneText(p.buyZone)}</b></span>}
      {p.valueCeiling != null && <span><InfoKind of="valuation"/>Trần định giá <b>{priceFmt(p.valueCeiling)}</b></span>}
      {!entry && <span><InfoKind of="levels"/>{p.category === 'hold' ? 'Mốc xem lại' : 'Stop'} <b>{p.stop != null ? priceFmt(p.stop) : '—'}</b></span>}
      {!!p.targets.length && <span title={p.targetSource}><InfoKind of="levels"/>{p.target1Projected ? 'TP1 dự phóng' : 'TP1'} <b>{priceFmt(p.targets[0])}</b></span>}
      {p.targets[1] != null && <span><InfoKind of="levels"/>{p.target2Kind === 'projected' ? 'TP2 dự phóng' : p.target2Kind === 'conditional' ? 'TP2 sau khi vượt cản' : 'TP2'} <b>{priceFmt(p.targets[1])}</b></span>}
      {!entry && p.rr != null && <span><InfoKind of="economics"/>R:R ròng tại giá phiên <b>{fmt(p.rr, 2)}×</b></span>}
      <span className="rc-tf"><InfoKind of="horizon"/>{p.timeframe}</span>
    </div>
    {p.category==='hold'&&entry?<p className="rc-thesis">
      {p.strategy==='Hold theo xu hướng W/M'||p.stage2?'Kỹ thuật · ':''}
      {entry.entry?'Vùng đủ biên sau phí '+band(entry.entry):'Chưa có vùng đủ biên sau phí'} · {p.incomePlan?.eligible&&profile?.long?.tier!=='GOM'?'Đạt bộ lọc thu nhập riêng':p.label}
      {entry.constraint&&' · '+entry.constraint}
    </p>:<CandidateConditions plan={p.category==='tplus'&&decision?scannerPlan(decision):pickPlan(p)}/>}
    {profile&&p.category==='hold'&&<InvestmentRead profile={profile}/>}
    {p.incomePlan&&<p className="rc-thesis">{p.incomePlan.detail}</p>}
    {p.category==='tplus'&&<DividendBadge dates={dividendDates}/>}
    <MarkHeld symbol={p.symbol}/>
    <button className="qr-expand" aria-expanded={open} onClick={()=>setOpen(!open)}>
      {open?'Thu gọn':'Xem luận điểm, dòng tiền và rủi ro'} <span>{open?'−':'+'}</span>
    </button>
    {open && <div className="rc-detail">
    {!entry&&p.category==='tplus'&&p.entryRR!=null&&p.buyZone&&<div className="rc-entry-details">
      <p className="rc-at-entry"><InfoKind of="levels"/>Tại giá vào tối đa <b>{priceFmt(p.buyZone[1])}</b> · <InfoKind of="economics"/>R:R ròng tới TP1 <b>{fmt(p.entryRR,2)}×</b></p>
      {p.stopBasis&&<p><InfoKind of="levels"/>SL · {p.stopBasis}</p>}
    </div>}
    {entry && <RangeEntryDetails read={entry} stop={p.stop} projectedTarget={p.projectedTarget}/>}
    <small>Ngành {p.sector?.grade??'C'} · {p.sector?.name} · {p.sector?.changePp==null?'chưa đủ dữ liệu ngành':'Δ '+p.sector.changePp.toFixed(2)+' đpt'}</small>
    {p.stage2&&<p>Stage 2 · {p.stage2.state} · {p.stage2.reasons.join(' ')}</p>}
    {p.tranches&&<details><summary>Giải ngân theo tuần · 40 / 30 / 30</summary>
     <p>{p.tranches[0].invalidation}. Cần đối chiếu đã mua T1 trong sổ thực tế trước khi xét T2 hoặc T3.</p>
     {p.tranches.map(t=><p key={t.id}>{t.id} · {t.pct}% · {t.trigger} {t.zone?.map(v=>priceFmt(v)).join(' – ')} · {t.ready?'đủ điều kiện kỹ thuật':'chờ'}</p>)}
    </details>}
    {p.flowReal&&<small>Proxy giá–khối lượng: {p.flowReal.state} · Ngoại 10 phiên {p.flowReal.actorFacts?.[1].foreign.net!=null?fmt(p.flowReal.actorFacts[1].foreign.net!/1e9,2)+' tỷ đ':'chưa đủ dữ liệu'} ({p.flowReal.actorFacts?.[1].foreign.covered??0}/10) · Tự doanh {p.flowReal.actorFacts?.[1].proprietary.net!=null?fmt(p.flowReal.actorFacts[1].proprietary.net!/1e9,2)+' tỷ đ':'chưa đủ dữ liệu'} ({p.flowReal.actorFacts?.[1].proprietary.covered??0}/10){p.flowReal.warning?' · GTGD có tỷ trọng thỏa thuận cao':''}{p.flowReal.actorFacts?.[1].foreign.reason||p.flowReal.actorFacts?.[1].proprietary.reason?' · độ phủ / thời điểm nguồn chưa đầy đủ':''}</small>}
    <SymbolSectorWave context={sectorContext} symbol={p.symbol} asOf={asOf} detail={open}/>
    {p.thesis && <p className="rc-thesis"><InfoKind of="evidence"/>{p.thesis}</p>}
    {volumeRead&&<div className="rc-effort"><InfoKind of="indicator"/><EffortReadout read={volumeRead} brief/></div>}

      <ScoreBars p={p} />
      {p.structure && <StructureEvidence row={p.structure} details/>}
      <div className="rc-lists">
        <div><h5><InfoKind of="evidence"/>Lý do ủng hộ</h5><ul>{p.reasons.length ? p.reasons.map((r, i) => <li key={i}>{r}</li>) : <li>—</li>}</ul></div>
        <div><h5><InfoKind of="levels"/>Rủi ro / lưu ý</h5><ul className="risk">{p.risks.map((r, i) => <li key={i}>{r}</li>)}</ul></div>
      </div>
      {onOpen && <button className="button primary" onClick={showChart}>Mở chart & kế hoạch chi tiết</button>}
    </div>}
  </div>;
}

function PickList({ investment, picks, empty, onOpen, sectorContext, asOf, volumeReads, decisions, dividendNotices }: { investment?:RecommendReport['investment']; picks: Pick[]; dividendNotices?:RecommendReport['dividendNotices']; decisions:ReadonlyMap<string,DecisionRecord>; volumeReads:ReadonlyMap<string,PvRead|undefined>; empty: string; onOpen?: OpenSetup; sectorContext:SectorContext; asOf:string }) {
  if (!picks.length) return <p className="rc-empty">{empty}</p>;
  return <Browse rows={picks} label="mã hoặc ngành" identify={p=>p.symbol+" "+(p.sector?.name??"")}>{items=><div className="rc-list">{items.map(p => <PickCard profile={investment?.profiles.get(p.symbol)} key={p.symbol} p={p} decision={decisions.get(p.symbol)} dividendDates={dividendNotices?.[p.symbol]} volumeRead={volumeReads.get(p.symbol)} onOpen={onOpen} sectorContext={sectorContext} asOf={asOf}/>)}</div>}</Browse>;
}

function RoomList(props:Parameters<typeof PickList>[0]){
  const enough=props.picks.filter(p=>p.rangeEntry?.state==='IN_RANGE');
  const watch=props.picks.filter(p=>p.rangeEntry?.state!=='IN_RANGE');
  return <>
    <h3>Đủ biên tại giá phiên · {enough.length} mã</h3>
    <PickList {...props} picks={enough} empty={watch.length?'Chưa đủ biên tại giá phiên. Xem giá cần chờ bên dưới.':props.empty}/>
    {!!watch.length&&<details open={!enough.length}><summary>Chờ về vùng hoặc chưa đủ biên · {watch.length} mã</summary>
      <PickList {...props} picks={watch}/>
    </details>}
  </>;
}

interface HoldSource {
  ratios?: Partial<Record<'pe'|'pb'|'roe'|'roa',{value:number;date:string}>>;
  quote?: {date:string};
}

function HoldComparison({report, companies, financials, applied, missing}: {
  report: RecommendReport;
  companies: Record<string,HoldSource>;
  financials: Record<string,HoldEvidence>;
  applied: Record<string,'pe'|'pb'>;
  missing: Record<string,string>;
}) {
  const rows = report.decisions.filter(row => row.tech);
  if (!rows.length) return null;
  return <details className="panel buy-audit">
    <summary>Đối chiếu cơ bản của {rows.length} mã đạt PTKT</summary>
    <div className="table-scroll buy-audit-body">
      <p className="buy-audit-context">Giá quét phiên {report.asOf}. P/E hoặc P/B dùng theo ngành và cần trùng phiên giá. ROE và ROA chờ ngày công bố, khi thiếu áp dụng 60 ngày sau kỳ. Hiệu lực tối đa 200 ngày từ cuối kỳ.</p>
      <table>
        <thead><tr><th>Mã</th><th>P/E</th><th>P/B</th><th>ROE</th><th>ROA</th><th>Kết quả kết hợp</th></tr></thead>
        <tbody>{rows.map(({symbol}) => {
          const bundle = companies[symbol], evidence = financials[symbol];
          const value = (key: 'pe'|'pb'|'roe'|'roa') => {
            const metric = bundle?.ratios?.[key];
            if (!metric) return <>Thiếu dữ liệu</>;
            const roe = key==='roe'||key==='roa';
            if (roe && metricValue(bundle,key,report.asOf)==null) return <>Chưa dùng được<small>{metric.date}</small></>;
            return <>{roe ? fmt(metric.value*100,1)+'%' : fmt(metric.value,2)+'x'}<small>{metric.date}
              {!roe && applied[symbol] && (applied[symbol]===key ? ' · dùng để xét' : ' · tham khảo')}
              </small></>;
          };
          return <tr key={symbol}><th scope="row">{symbol}<small>Giá Finfo {bundle?.quote?.date ?? 'chưa có'}</small></th>
            <td>{value('pe')}</td><td>{value('pb')}</td><td>{value('roe')}</td><td>{value('roa')}</td>
            <td>{report.holdReview.get(symbol) || missing[symbol] || 'Chưa đồng bộ cơ bản'}
              {evidence && <small>{evidence.metric.toUpperCase()} {fmt(evidence.multiple,2)}x · {evidence.basis} {fmt(evidence.reference,2)}x</small>}
            </td></tr>;
        })}</tbody>
      </table>
    </div>
  </details>;
}

export function Recommend({ history=[], analyses, feeds, settings, mode, apiKey = '', onOpen, onBacktest, onRelativeScanner,
  research, active = true, scanning = false, auditInput, auditAvailable, scanStrength, peerGroups, participants, sectorContext }: {
  analyses: Analysis[]; feeds: Record<string, Feed>; settings: Settings; mode: 'live' | 'demo';
  history?:import('../decision/record').DecisionRun[];
  research:ReturnType<typeof useReport>;
  apiKey?: string; onOpen?: OpenSetup; active?: boolean; scanning?: boolean;
  auditInput: BuyAuditInput; auditAvailable: boolean;
  participants: ParticipantHistoryClient;
  sectorContext: SectorContext;
  scanStrength: ScanRelativeReport; peerGroups?: ScanPeerGroups; onBacktest?: (s:string)=>void; onRelativeScanner?:(period?:ScanRelativePeriod)=>void;
}) {
  const holdings=usePositions(mode);
  const [matrixOpen,openMatrix]=useState(false);
  const {report,scope,companies,setCompanies,financials,applied,missing,hydrated,industryMap}=research;
  const [tab, setTab] = useState<Tab>('plan');
  const [holdView,setHoldView] = useState<'technical'|'combined'|'cash'>('technical');
  const {catalog}=sectorContext;
  const [status, setStatus] = useState(''), [syncing, setSyncing] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(()=>{
    setStatus('');
    return ()=>request.current?.abort();
  },[scanning,mode,scope]);

  async function sync() {
    if (request.current || !scope) return;
    const controller = new AbortController(), options = {signal:controller.signal, apiKey};
    request.current = controller; setSyncing(true); setStatus('Đang đồng bộ dữ liệu cơ bản…');
    try {
      if (!catalog.length) await sectorContext.syncIndustries();
      if (options.signal.aborted) return;
      const membership=catalog.length ? industryMap : tradingIndustryMembership((await readRecord('industry-catalog'))?.rows??[]).map;
      const data = await syncFundamentalBoard(scope.split(','), companies, {...options,feeds,membership}, (n,total,completed) => {
        if (!options.signal.aborted) { setCompanies(completed); setStatus(`Đã xử lý ${n}/${total} mã`); }
      });
      if (!options.signal.aborted) setCompanies(data);
    } catch (error) { setStatus(options.signal.aborted ? 'Đã dừng đồng bộ.' : String(error)); }
    finally { request.current = null; setSyncing(false); }
  }

  const book=useForwardBook({report:mode==='live'?report:null,analyses,feeds,settings,active});
  const attention=useAttentionWorkspace({analyses,feeds,scope:auditInput.scope,settings,report,relative:scanStrength,
    industry:industryMap,mode,apiKey});

  const tplusAudit=useMemo(()=>({...auditInput,recommendation:report?.tplusExecution}),[auditInput,report?.tplusExecution]);
  const rotation = useMemo(() => scanning ? null : sectorRotation(feeds,industryMap,auditInput.scope),[scanning,feeds,industryMap,auditInput.scope]);
  const confirmedWaves=sectorContext.wave.rows.filter(sector=>sector.phase==='CONFIRMED');
  const spread=useMemo(()=>active&&tab==='sector'?sectorSpread(feeds,industryMap,analyses.map(a=>a.row.symbol)):{},[active,tab,feeds,industryMap,analyses]);
  const calendar = useMemo(()=>participantCalendar(participants.benchmark),[participants.benchmark]);
  const flowDay = tab==='sector' ? rotation?.asOf ?? report?.asOf : report?.asOf;
  const flowHistory=useMemo(()=>active&&mode==='live'&&(tab==='sector'||tab==='plan')&&flowDay
    ? participantHistory({rows:participants.rows,symbols:auditInput.scope,calendar,asOf:flowDay,industries:industryMap}) : null,
    [active,mode,tab,flowDay,participants.rows,auditInput.scope,calendar,industryMap]);
  const wyckoffRows=useMemo(()=>report ? buildWyckoffWatch(analyses,report,mode,settings.minRR) : [],
    [analyses,report,mode,settings.minRR]);
  const tabCounts:Partial<Record<Tab,number>>=report ? {
    wyckoff:wyckoffRows.filter(row=>row.focus).length,
    sector:confirmedWaves.length,
    tplus:report.tplus.length,
    hold:new Set([...report.technicalHold,...report.hold,...report.holdWatch].map(p=>p.symbol)).size,
    accumulate:report.accumulate.length,
    reversal:report.reversal.length,
    strategy:report.byStrategy.length,
  } : {};
  const tabs=<div className="rc-tabs qr-nav" role="group" aria-label="Chuyên mục khuyến nghị">{TABS.map((t,index)=><button key={t.id} aria-pressed={tab===t.id} className={tab===t.id?'active':''} onClick={e=>{const host=e.currentTarget.closest("[data-workspace]");setTab(t.id);if(host&&host.getBoundingClientRect().top<0)requestAnimationFrame(()=>host.querySelector(".qr-nav")?.scrollIntoView({block:"start"}));}}><i aria-hidden="true">{String(index+1).padStart(2,"0")}</i>{t.label}
    {tabCounts[t.id]!=null&&<span>{tabCounts[t.id]}</span>}
    {t.id==='hold'&&<small> · gồm mã chờ</small>}
    {t.id==='tplus'&&!!report?.fast?.rows.length&&<small> · {report.fast.rows.length} mã có mẫu</small>}
  </button>)}</div>;
  const sectors=tab==='sector'&&<>
    {mode==='live' && <div><button type="button" className="button ghost" disabled={sectorContext.loadingIndustries} onClick={()=>void sectorContext.syncIndustries()}>
      {sectorContext.loadingIndustries?'Đang tải phân ngành…':'Đồng bộ phân ngành'}</button> <span role="status">{sectorContext.industryError}</span></div>}
    <p>Chi tiết bổ sung về sóng ngành và tỷ trọng giao dịch 5 phiên. Kết luận ngành dùng RS20 và CMF20 ở trên khi có đủ dữ liệu.</p>
    <SectorWaveBoard context={sectorContext} onOpen={onOpen}/>
    <a className="button ghost" href="#money-flow">Xem độ bền dòng tiền từng mã</a>
    {!!report?.rotationLeaders?.length&&<section className="panel qr-share"><h3>Ngành tăng thị phần giao dịch và sức mạnh tương đối</h3>
      {report.rotationLeaders.map(r=><p key={r.id}><b>{r.name}</b><Tag tone="mint">{r.grade}</Tag><Track value={r.changePp} max={Math.max(...(report.rotationLeaders??[]).map(x=>Math.abs(x.changePp??0)))}/><strong>{r.changePp==null?'—':fmt(r.changePp,2)+' đpt'}</strong><span>{r.symbols.length?r.symbols.map(code=><button key={code} className="rc-chip" onClick={()=>onOpen?.(code)}>{code}</button>):'Thiếu RS'}</span></p>)}
    </section>}
    {rotation && <SectorRotationView report={rotation} analyses={analyses} mode={mode} participants={participants} calendar={calendar} onOpen={onOpen} sectorContext={sectorContext}/>}
  </>;
  if (tab==='divergence') return <section className="rc-screen">
    {tabs}
    <DivergenceRadar analyses={analyses} onOpen={onOpen}/>
  </section>;
  if (tab==='leaders') return <section className="rc-screen">
    {tabs}
    <RelativeLeaders feeds={feeds} scope={auditInput.scope} relative={scanStrength} industry={industryMap} peerGroups={peerGroups}
      mode={mode} minValueM={settings.minValue} onOpen={onOpen} onScanner={onRelativeScanner}
      sectorContext={sectorContext}
      onSyncIndustries={mode==='live'?()=>void sectorContext.syncIndustries():undefined}
      syncing={sectorContext.loadingIndustries} syncStatus={sectorContext.industryError}/>
  </section>;
  if (scanning) return <section className="panel rc-screen">{tabs}<p role="status">Đang quét và phân tích. Bảng tổng hợp sẽ cập nhật khi danh sách hoàn tất.</p></section>;
  if (!analyses.length && auditAvailable) return <section className="rc-screen">
    {tabs}
    {sectors}
    <BuyAudit input={tplusAudit} expanded recommend sectorContext={sectorContext}/>
  </section>;
  if (!analyses.length&&tab==='sector') return <section className="rc-screen">{tabs}{sectors}</section>;
  if (!analyses.length) return <section className="panel rc-screen">{tabs}<p className="rc-empty">Chưa có dữ liệu phân tích. Hãy bấm <b>Quét</b> hoặc <b>Thử Demo</b> ở màn T+ Scanner để nạp dữ liệu, rồi quay lại đây.</p></section>;
  if (!report) return <section className="panel rc-screen">{tabs}<p className="rc-empty">Chưa tạo được báo cáo. Kiểm tra trạng thái dữ liệu và quét lại.</p></section>;

  const s = report.summary;
  const structureRows = [...report.tplusExecution.values()].flatMap(read=>read.structure ? [read.structure] : []);
  const pendingStructure = structureRows.filter(row=>row.status!=='READY');
  const scannerWatch = report.watch.filter(p=>!p.structureSelected);
  const volumeReads=new Map(analyses.map(a=>[a.row.symbol,a.priceVolume?.session===report.asOf?a.priceVolume:undefined]));
  const pickContext={investment:report.investment,sectorContext,asOf:report.asOf,volumeReads,dividendNotices:report.dividendNotices,decisions:new Map(report.decisionRun?.records.map(row=>[row.symbol,row]))};
  return <Positions value={holdings}><section className="rc-screen">
    {/* ---- Tóm tắt: Hôm nay nên làm gì ---- */}
    <div className={'rc-summary' + (s.strongBear ? ' bear' : '')}>
      <div className="rc-summary-head">
        <span className="eyebrow">HÔM NAY NÊN LÀM GÌ</span>
        <span className={'rc-regime ' + (s.strongBear ? 'neg' : '')}>{mode === 'demo' && 'DEMO · '}{report.regime.replaceAll('_', ' ')} · {report.asOf}{report.provisional && ' · có nến ngày chưa chốt'}</span>
      </div>
      <p className="rc-headline">{s.headline}</p>
      <a href="#opportunities">Cơ hội mọi pha · rà soát mã ngoài danh sách được cấp vé ↗</a>
      {s.strongBear && <p className="rc-warn">⚠ Thị trường STRONG BEAR: danh sách vẫn hiển thị để theo dõi, nhưng ưu tiên nhóm <b>Vùng mua gom</b> / <b>Hold</b> có kỷ luật thay vì lướt T+.</p>}
      <details className="ql-summary"><summary>Phân tích thị trường và độ phủ</summary><div className="rc-summary-grid">
        <div><span>Tỷ trọng gợi ý</span><p>{s.exposure}</p></div>
        <div><span>Sóng ngành và nhóm vốn hóa{sectorContext.wave.asOf && <> · <time dateTime={sectorContext.wave.asOf}>{sectorContext.wave.asOf.split('-').reverse().join('/')}</time></>}</span><p>{confirmedWaves.length ? confirmedWaves.slice(0,3).map(sector=>sector.name).join(' · ') :
          sectorContext.wave.rows.some(row=>row.phase!=='INSUFFICIENT') ? 'Chưa có nhóm đạt mức sóng lan tỏa.' : 'Chưa đủ dữ liệu để đọc sóng ngành.'}</p></div>
        <div><span>Top mã mỗi nhóm</span><p>T+: {s.topTplus.join(', ') || '—'}<br />T+ 2,5 phiên thử nghiệm: {report.fast?.buys.slice(0,3).map(p=>p.symbol).join(', ')||'—'}<br />Hold PTKT: {report.technicalHold.filter(p=>p.rangeEntry?.state==='IN_RANGE').slice(0,3).map(p=>p.symbol).join(', ') || '—'}<br />Hold kết hợp: {s.topHold.join(', ') || '—'}<br />Nền đủ biên, chờ xác nhận: {s.topAccumulate.join(', ') || '—'}<br />Đảo chiều: {s.topReversal.join(', ') || '—'}</p></div>
      </div>
      {report.regimeObservation&&<p>Xu hướng VNINDEX (nến đã chốt): {report.regimeObservation.regime} · {report.regimeObservation.score??'—'}/100 · {report.regimeObservation.reason}</p>}
      {report.marketObservation&&<p>{settings.alphaExposure?'Mức đang dùng để co từng ticket':'Quan sát, không thay quyền giao dịch'}: {report.marketObservation.score.toFixed(1)}/100 · mức {report.marketObservation.level}% · phủ {report.marketObservation.coverage} mã. {report.marketObservation.reasons.join(' ')}</p>}
      <p className="rc-disclaimer">Điểm phản ánh mức đạt tiêu chí. Vùng mua gom dùng bộ trọng số gốc. Chưa đủ bằng chứng xác nhận hiệu quả ngoài mẫu. <a href="#backtest?tab=study">Kiểm định trên giá thật</a>. CMF ước lượng áp lực mua/bán từ giá và khối lượng. Điểm thể hiện mức đáp ứng tiêu chí. Luôn tự kiểm chứng và quản trị rủi ro. Giá hiển thị: nghìn VNĐ. {report.excluded > 0 && `Đã loại ${report.excluded} mã do thiếu thanh khoản/dữ liệu.`}</p>
      {!!report.excluded && <details><summary>Lý do loại mã khỏi danh sách</summary>{Object.entries(report.exclusionReasons).map(([why,n])=><p key={why}>{why} · {n} mã</p>)}</details>}
      </details>
    </div>
    {/* ---- Tabs ---- */}
    {tabs}

    {active&&tab==='plan'&&report.decisionRun&&<Suspense fallback={<p>Đang mở mục tiêu…</p>}><GoalBoard key={report.decisionRun.id} run={report.decisionRun} report={report} history={history} industry={industryMap} feeds={feeds} benchmark={feeds.VNINDEX} onOpen={onOpen}/></Suspense>}
    {tab==='plan' && report.fast&&<section className="panel fast-panel">
      <div className="fast-title"><h3>T+ 2,5 phiên thử nghiệm · {report.fast.buys.length} mã canh mua</h3>
      <button className="button subtle" onClick={()=>setTab('tplus')}>Xem tín hiệu và tra lại 21 phiên</button></div>
      {report.fast.rows.filter(r=>!['BLOCK','LATE','THIN'].includes(r.state)).slice(0,4).map(r=><button key={r.symbol} className="rc-chip" onClick={()=>onOpen?.(r.symbol)}>
        {r.symbol} · {r.setup.name} · {r.state==='BUY'?'Canh mua':'Theo dõi'}</button>)}
    </section>}
    {tab==='plan' && <OpportunityBoard active={active} analyses={analyses} feeds={feeds} settings={settings} scope={auditInput.scope} report={report} relative={scanStrength} mode={mode}
      attention={attention} participantHistory={flowHistory}
      sectorContext={sectorContext}
      onOpen={onOpen} onBacktest={onBacktest} onScanner={onRelativeScanner}
      onHold={kind=>{setHoldView(kind);setTab('hold');}} onSector={()=>setTab('sector')} onLeaders={()=>setTab('leaders')} onTplus={()=>setTab('tplus')}
      onWyckoff={()=>setTab('wyckoff')}/>}

    {tab==='wyckoff' && <WyckoffWatch rows={wyckoffRows} scanned={analyses.length} onOpen={onOpen}/>}

    {tab === 'sector' && <details className="panel sector-rotation-context" open>
      <summary>Kết luận Market Map · RS20 và CMF20 trong rổ quét</summary>
      {report.sectorFlow.length
      ? <Browse label="ngành hoặc mã dẫn dắt" rows={report.sectorFlow} identify={sec=>[sec.name,...sec.leaders,...sec.baseSymbols].join(" ")}>{items=><div className="rc-sectors">{items.map(sec => <div className={'rc-sector' + (sec.inflow ? ' in' : '')} key={sec.name}>
        <div className="rc-sector-head"><b>{sec.name}</b>{sec.rank && <span className="rc-rank">#{sec.rank}</span>}</div>
        <div className="rc-sector-metrics">
          <span>RS <b className={(sec.rs ?? 0) >= 0 ? 'pos' : 'neg'}>{sec.rs != null ? fmt(sec.rs, 1) : '—'}</b></span>
          <span>Đà RS <b className={(sec.momentum ?? 0) >= 0 ? 'pos' : 'neg'}>{sec.momentum != null ? fmt(sec.momentum, 1) : '—'}</b></span>
          <span>CMF ngành <b className={(sec.flow ?? 0) >= 0 ? 'pos' : 'neg'}>{sec.flow != null ? fmt(sec.flow, 2) : '—'}</b></span>
          <span>Độ rộng {'>'}MA20 <b>{sec.breadth != null ? fmt(sec.breadth, 0) + '%' : '—'}</b></span>
        </div>
        <Track value={sec.breadth}/>
        <div className="qr-phase"><Tag tone={sec.inflow?'mint':sec.rotationState==='WEAKENING'?'gold':'sky'}>{sec.rotationState||'Thiếu dữ liệu'}</Tag> {sec.note}</div>
        <details><summary>Thị phần và giao dịch tổ chức</summary>
        {spread[sec.name] && <div className="rc-sector-metrics"><span>GTGD khớp lệnh <b>{fmt(spread[sec.name].share,1)}% mẫu</b> · Δ5 {fmt(spread[sec.name].delta,1)} điểm %</span>
        <span>Mã CMF dương <b>{spread[sec.name].prev} → {spread[sec.name].pos}/{spread[sec.name].n}</b></span>
        <span>Hai mã lớn nhất <b>{fmt(spread[sec.name].concentration,1)}% GTGD ngành</b> · {spread[sec.name].leaders.map(leader=><button key={leader.symbol} className="rc-chip" onClick={()=>onOpen?.(leader.symbol)}>{leader.symbol} {fmt(leader.share,1)}%</button>)}</span><small>So từng phiên {spread[sec.name].old} → {spread[sec.name].day} · {spread[sec.name].totalN} mã toàn mẫu</small></div>}
        {!spread[sec.name] && <small>Thiếu mẫu cùng phiên có GTGD khớp lệnh để so 5 phiên.</small>}
        {flowHistory?.sectors.filter(sector=>sector.name===sec.name).map(sector=>
          <ParticipantSummary key={sector.id} read={sector.windows[5]} period={5} day={flowHistory.asOf}/>)}
        </details>
        <div className="rc-sector-leaders">RS và CMF dương: {sec.leaders.length === 0 && '—'}{sec.leaders.map(l => <button key={l} className="rc-chip" onClick={() => onOpen?.(l)}>{l}</button>)}</div>
        <div className="rc-sector-leaders">Nền nén có CMF dương: {sec.baseSymbols.length === 0 && '—'}{sec.baseSymbols.map(l => <button key={l} className="rc-chip" onClick={() => onOpen?.(l)}>{l}</button>)}</div>
        <small>{sec.members} mã đủ dữ liệu · {fmt(sec.coverage,0)}% ngành trong danh sách quét</small>
      </div>)}</div>}</Browse>
      : <p className="rc-empty">Chưa có ngành đủ độ phủ. Cần phân ngành và tối thiểu 3 mã với lịch giá chung, bao phủ ít nhất 70% mẫu ngành.</p>}
    </details>}

    {sectors}
    {tab === 'tplus' && <>
      {report.fast?<FastPanel key={report.asOf} report={report.fast} settings={settings} feeds={feeds} onOpen={onOpen}/>:
        <p>T+ 2,5 phiên cần giá thật đã điều chỉnh và VNINDEX cùng phiên đã chốt, không quá 3 ngày.</p>}
      <h3>T+ thông thường · vài phiên đến hai tuần</h3>
      <BuyAudit input={tplusAudit} onOpen={onOpen} expanded={!report.tplus.length?true:undefined} recommend sectorContext={sectorContext}/>
      <PickList picks={report.tplus} onOpen={onOpen} empty="Chưa có ticket đủ điều kiện mua hoặc thăm dò tại giá phiên này." {...pickContext}/>
      <StructureSetups rows={pendingStructure} onOpen={onOpen} sectorContext={sectorContext}/>
      <details><summary>Chờ tín hiệu Scanner hoặc vùng giá · {scannerWatch.length} mã</summary>
        <PickList picks={scannerWatch} onOpen={onOpen} empty="Chưa có ứng viên kỹ thuật đạt ngưỡng theo dõi." {...pickContext}/>
      </details>
    </>}
    {tab === 'hold' && <>
      <div className="rc-tabs" aria-label="Cơ sở đánh giá Hold">
        <button aria-pressed={holdView==='technical'} className={holdView==='technical'?'active':''} onClick={()=>setHoldView('technical')}>Chỉ PTKT <span>{report.technicalHold.length}</span></button>
        <button aria-pressed={holdView==='cash'} className={holdView==='cash'?'active':''} onClick={()=>setHoldView('cash')}>Cấu trúc giá + cổ tức <span>{report.cashScreen?.rows.filter(r=>!r.reasons.length).length??'—'}</span></button>
        <button aria-pressed={holdView==='combined'} className={holdView==='combined'?'active':''} onClick={()=>setHoldView('combined')}>PTKT + cơ bản <span>{report.hold.length}</span></button>
      </div>
      {holdView==='cash' ? mode!=='live'?<p>Quét giá thật để xét cấu trúc và cổ tức.</p>:report.provisional?<p>Quét lại sau khi chốt phiên để xét cổ tức.</p>:
        <DividendBoard settings={settings} structure screen={report.cashScreen} symbols={scope.split(',')} companies={companies} feeds={feeds}
          financials={financials} missing={missing} apiKey={apiKey} onOpen={(s:string)=>onOpen?.(s)} disabled={syncing} membership={industryMap}/>
      :holdView==='technical' ? <>
        <p>Hai khung tuần và tháng đã đóng cùng giữ MA20. Xếp hạng theo xu hướng W/M, RS60, CMF20 và mẫu hình tuần. Mỗi mã có vùng test và điều kiện xem lại xu hướng.</p>
        <RoomList picks={report.technicalHold} onOpen={onOpen} empty="Chưa có mã giữ MA20 trên cả hai khung và đạt 55 điểm kỹ thuật. Cần tối thiểu 20 tháng giá." {...pickContext}/>
      </> : <>
        <p>{mode === 'demo' ? 'Demo chỉ có giá và khối lượng. Chuyển sang dữ liệu thật để đánh giá cơ bản.' :
          `Đã đối chiếu định giá theo ngành: ${report.covered}/${report.eligibleCount} mã đủ điều kiện về giá.`}</p>
        {mode === 'live' && <div><button className="button ghost" onClick={syncing ? () => request.current?.abort() : () => sync()}>
          {syncing ? 'Dừng đồng bộ' : 'Đồng bộ cơ bản danh sách đang quét'}</button> <span role="status">{status}</span></div>}
        {mode==='live'&&<p>Ưu tiên gom cổ tức khi giá trong vùng MA20 tuần/tháng và định giá, vị thế ≤ 60% biên 252 phiên,
          đáy 20 phiên không thấp hơn 20 phiên trước và chưa gãy nền. Cần cổ tức tiền mặt đều 3 năm, tỷ suất 12 tháng từ 4% đến dưới 10%.
          Quét cổ tức để cập nhật cả Tổng quan. Kiểm tra dòng tiền chi trả và quyền bất thường trước khi tích sản.</p>}
        {mode==='live'&&<DividendBoard settings={settings} symbols={scope.split(',')} companies={companies} feeds={feeds}
          financials={financials} missing={missing} apiKey={apiKey} onOpen={(s:string)=>onOpen?.(s)} disabled={syncing} membership={industryMap}/>}
        {mode==='live' && !!Object.keys(companies).length && <PositionBoard symbols={scope.split(',')} feeds={feeds} financials={financials} missing={missing}/>}
        {mode==='live' && <HoldComparison report={report} companies={companies} financials={financials} applied={applied} missing={missing} />}
        <RoomList picks={report.hold} onOpen={onOpen} empty="Chưa có mã đồng thời đạt Hold PTKT, chất lượng và định giá bằng hoặc dưới tham chiếu." {...pickContext}/>
        <details><summary>Gần vùng định giá · {report.holdWatch.length} mã</summary>
          <PickList picks={report.holdWatch} onOpen={onOpen} empty="Chưa có mã đạt chất lượng và PTKT với multiple cao hơn tham chiếu tối đa 6%." {...pickContext}/>
        </details>
        {mode==='live' && !!report.missingFinancials.length && <details><summary>Chưa đủ cơ bản hoặc lệch ngày giá · {report.missingFinancials.length} mã</summary><ul>{report.missingFinancials.map(symbol=><li key={symbol}>{symbol} · {missing[symbol] || 'Chưa đồng bộ cơ bản'}</li>)}</ul></details>}
      </>}
    </>}
    {tab === 'accumulate' && <RoomList picks={report.accumulate} onOpen={onOpen} empty="Chưa có mã nào ở gần nền đủ tiêu chí cấu trúc và thanh khoản." {...pickContext}/>}
    {tab === 'reversal' && <>
      <p className="rc-warn">⚠ Nhóm <b>rủi ro cao</b>: mã ở vùng giá thấp đang có dấu hiệu lực giảm yếu dần / mẫu hình đảo chiều. Trong xu hướng giảm, đây là <b>ỨNG VIÊN bắt đáy cần xác nhận</b>, KHÔNG phải tín hiệu mua chắc chắn — vào từng phần, tuân thủ cắt lỗ.</p>
      <PickList picks={report.reversal} onOpen={onOpen} empty="Chưa có mã nào đạt tiêu chí đảo chiều từ đáy (vị thế thấp + lực giảm yếu dần + mẫu hình tăng)." {...pickContext}/>
    </>}

    {tab === 'strategy' && (report.byStrategy.length
      ? <div className="rc-strategies">{report.byStrategy.map(g => <div className="rc-strat" key={g.strategy}>
        <h4>{g.strategy} <span>{g.picks.length} mã</span></h4>
        <PickList picks={g.picks} onOpen={onOpen} empty="—" {...pickContext}/>
      </div>)}</div>
      : <p className="rc-empty">Chưa có mã nào được gán chiến thuật (cần có kết quả ở các nhóm trên).</p>)}
    <details className="panel" onToggle={e=>openMatrix(e.currentTarget.open)}>
     <summary>Ma trận xu hướng ngày, tuần và tháng</summary>
     {matrixOpen&&<Suspense fallback={<p>Đang mở ma trận…</p>}><TrendMatrix analyses={analyses} report={report}/></Suspense>}
    </details>
    {/* Gom phần nghiên cứu vào một khối để bảng cơ hội nằm cao hơn. Ẩn ở tab khác khi không có nội dung. */}
    {(tab==='plan'||mode==='live')&&<details className="panel rc-research">
     <summary>Nghiên cứu và nhật ký quyết định</summary>
    {mode==='live'&&<ForwardBook book={book} feeds={feeds}/>}
    {tab==='plan' && <DecisionRunPanel run={report.decisionRun} onOpen={onOpen} onResearch={onBacktest}/>}
    {tab==='plan'&&<HorizonPanel run={report.horizonRun} mode={mode} onOpen={onOpen} status={research.horizonStatus}/>}
    {tab==='plan'&&report.decisionRun&&<PolicyExperimentPanel revision={report.decisionRun.id} input={{feeds,scope:auditInput.scope,settings,clock:report.decisionRun.observedAt,membership:industryMap,participants:participants.rows,mode}}/>}
    </details>}
    <details className="panel session-plan-journal"><summary>Nhật ký, vị thế đang giữ và hậu kiểm</summary>
      <SessionReview report={report} feeds={feeds} settings={settings} mode={mode} hydrated={hydrated===scope&&!syncing} onOpen={onOpen}/>
    </details>
  </section></Positions>;
}

export default Recommend;
