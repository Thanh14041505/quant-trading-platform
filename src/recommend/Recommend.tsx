import { useEffect, useMemo, useRef, useState } from 'react';
import type { Analysis, Feed, Settings } from '../model';
import { price as priceFmt, fmt } from '../model';
import { buildRecommendations } from './engine';
import type { HoldEvidence, Pick, RecommendReport } from './engine';
import { industryMembership } from '../hold/engine.mjs';
import { hydrateCompanies, loadIndustries, syncFundamentals } from '../hold/client.mjs';
import { holdEvidence } from './fundamentals.mjs';
import { readRecord, writeRecord } from '../hold/storage.mjs';
import { demoIndustryMembership } from '../market-map/demo-industry.mjs';
import {SessionReview,Positions,MarkHeld,usePositions} from './SessionReview';
import {sectorSpread} from './sector-spread';
import {sectorRotation} from './sector-rotation';
import {SectorRotationView} from './SectorRotationView';
import {OpportunityBoard} from './OpportunityBoard';
import {useAttentionWorkspace} from './use-attention';
import {CorporateMonitor,useCorporateAttention} from './CorporateMonitor';
import {RelativeLeaders} from './RelativeLeaders';
import {DivergenceRadar} from '../DivergenceMonitor';
import type {ScanRelativePeriod,ScanRelativeReport} from '../workspace/scan-relative';
import type {SectorParticipantRow} from './sector-participants';
import {BuyAudit} from './BuyAudit';
import type {BuyAuditInput} from './buy-audit';
import {StructureEvidence, StructureSetups} from './StructureSetups';
import type {OpenSetup} from './StructureSetups';
import './recommend.css';

type Tab = 'plan' | 'divergence' | 'leaders' | 'sector' | 'tplus' | 'hold' | 'accumulate' | 'reversal' | 'strategy';
const TABS: { id: Tab; label: string }[] = [
  { id: 'plan', label: 'Kế hoạch phiên tới' },
  { id: 'leaders', label: 'Dẫn đầu 5/10/20' },
  { id: 'divergence', label: 'Phân kỳ' },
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
      <div className="rc-bar-head"><span>{f.label}</span><b>{f.points.toFixed(0)}<em>/{f.max.toFixed(0)}</em></b></div>
      <div className="rc-bar-track"><span style={{ width: `${f.max > 0 ? Math.min(100, (f.points / f.max) * 100) : 0}%` }} /></div>
    </div>
  ))}</div>;
}

function PickCard({ p, onOpen }: { p: Pick; onOpen?: OpenSetup }) {
  const [open, setOpen] = useState(false);
  const showChart = () => onOpen?.(p.symbol,p.structureSelected ? p.structure : undefined);
  return <div className="rc-card">
    <div className="rc-card-top" onClick={() => setOpen(o => !o)}>
      <div className="rc-sym">
        <button className="rc-ticker" onClick={e => { e.stopPropagation(); showChart(); }}>{p.symbol}</button>
        <small>{p.strategy}</small><small>{p.sectorContext}</small>
      </div>
      <div className="rc-score">
        <div className={'rc-score-num ' + confClass(p.confidence)}>{p.score}<em>/100</em></div>
        <span className={'rc-conf ' + confClass(p.confidence)}>Khớp tiêu chí · {p.confidence}</span>
      </div>
    </div>
    <div className="rc-meta">
      <span>Giá <b>{priceFmt(p.price)}</b></span>
      <span>{p.category === 'hold' ? 'Vùng kỹ thuật' : 'Vùng mua'} <b>{zoneText(p.buyZone)}</b></span>
      {p.valueCeiling != null && <span>Giá tại median <b>{priceFmt(p.valueCeiling)}</b></span>}
      <span>{p.category === 'hold' ? 'Mốc xem lại' : 'Stop'} <b>{p.stop != null ? priceFmt(p.stop) : '—'}</b></span>
      {p.targets.length > 0 && <span>Mục tiêu <b>{p.targets.map(t => priceFmt(t)).join(' · ')}</b></span>}
      {p.rr != null && <span>{p.category === 'reversal' ? 'R:R gộp' : 'R:R ròng'} <b>{fmt(p.rr, 2)}</b></span>}
      <span className="rc-tf">{p.timeframe}</span>
    </div>
    {p.label && <p className="rc-thesis"><b>{p.label}</b></p>}
    <MarkHeld symbol={p.symbol}/>
    {p.thesis && <p className="rc-thesis">💡 {p.thesis}</p>}
    {open && <div className="rc-detail">
      <ScoreBars p={p} />
      {p.structure && <StructureEvidence row={p.structure} details/>}
      <div className="rc-lists">
        <div><h5>Lý do ủng hộ</h5><ul>{p.reasons.length ? p.reasons.map((r, i) => <li key={i}>{r}</li>) : <li>—</li>}</ul></div>
        <div><h5>Rủi ro / lưu ý</h5><ul className="risk">{p.risks.map((r, i) => <li key={i}>{r}</li>)}</ul></div>
      </div>
      {onOpen && <button className="button primary" onClick={showChart}>Mở chart & kế hoạch chi tiết</button>}
    </div>}
  </div>;
}

function PickList({ picks, empty, onOpen }: { picks: Pick[]; empty: string; onOpen?: OpenSetup }) {
  if (!picks.length) return <p className="rc-empty">{empty}</p>;
  return <div className="rc-list">{picks.map(p => <PickCard key={p.symbol} p={p} onOpen={onOpen} />)}</div>;
}

interface HoldSource {
  ratios?: Partial<Record<'pe'|'pb'|'roe',{value:number;date:string}>>;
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
      <p className="buy-audit-context">Giá quét phiên {report.asOf}. P/E hoặc P/B dùng theo ngành và cần trùng phiên giá. ROE dùng kỳ báo cáo còn hiệu lực, tối đa 200 ngày.</p>
      <table>
        <thead><tr><th>Mã</th><th>P/E</th><th>P/B</th><th>ROE</th><th>Kết quả kết hợp</th></tr></thead>
        <tbody>{rows.map(({symbol}) => {
          const bundle = companies[symbol], evidence = financials[symbol];
          const value = (key: 'pe'|'pb'|'roe') => {
            const metric = bundle?.ratios?.[key];
            if (!metric) return <>Thiếu dữ liệu</>;
            const roe = key==='roe';
            return <>{roe ? fmt(metric.value*100,1)+'%' : fmt(metric.value,2)+'x'}<small>{metric.date}
              {!roe && applied[symbol] && (applied[symbol]===key ? ' · dùng để xét' : ' · tham khảo')}
              {roe && ' · ngưỡng ≥ 15%'}</small></>;
          };
          return <tr key={symbol}><th scope="row">{symbol}<small>Giá Finfo {bundle?.quote?.date ?? 'chưa có'}</small></th>
            <td>{value('pe')}</td><td>{value('pb')}</td><td>{value('roe')}</td>
            <td>{report.holdReview.get(symbol) || missing[symbol] || 'Chưa đồng bộ cơ bản'}
              {evidence && <small>{evidence.metric.toUpperCase()} {fmt(evidence.multiple,2)}x · {evidence.basis} {fmt(evidence.reference,2)}x</small>}
            </td></tr>;
        })}</tbody>
      </table>
    </div>
  </details>;
}

export function Recommend({ analyses, feeds, settings, mode, apiKey = '', onOpen, onBacktest, onRelativeScanner,
  active = true, scanning = false, auditInput, auditAvailable, scanStrength }: {
  analyses: Analysis[]; feeds: Record<string, Feed>; settings: Settings; mode: 'live' | 'demo';
  apiKey?: string; onOpen?: OpenSetup; active?: boolean; scanning?: boolean;
  auditInput: BuyAuditInput; auditAvailable: boolean;
  scanStrength: ScanRelativeReport; onBacktest?: (s:string)=>void; onRelativeScanner?:(period?:ScanRelativePeriod)=>void;
}) {
  const holdings=usePositions(mode);
  const [hydrated,setHydrated]=useState('');
  const [institution,setInstitution]=useState<SectorParticipantRow[]>([]);
  useEffect(()=>{let alive=true;if(active&&mode==='live')readRecord('institutional-cafef-v1').then(r=>{if(alive)setInstitution(r?.rows||[]);});return()=>{alive=false;};},[active,mode]);
  const [tab, setTab] = useState<Tab>('plan');
  const [holdView,setHoldView] = useState<'technical'|'combined'>('technical');
  const [catalog, setCatalog] = useState<any[]>([]);
  const [companies, setCompanies] = useState<Record<string, any>>({});
  const [status, setStatus] = useState(''), [syncing, setSyncing] = useState(false);
  const request = useRef<AbortController | null>(null);
  const scope = analyses.map(a => a.row.symbol).sort().join(',');
  useEffect(() => {
    if (scanning || mode !== 'live' || !scope) return;
    let alive = true;
    setHydrated(''); setCompanies({}); setStatus('');
    Promise.all([readRecord('industry-catalog'), hydrateCompanies(scope.split(','))]).then(([catalog, data]) => {
      if (alive) { setCatalog(catalog?.rows ?? []); setCompanies(data); setHydrated(scope); }
    });
    return () => { alive = false; request.current?.abort(); };
  }, [scanning, mode, scope]);

  async function sync(onlyIndustries = false) {
    if (request.current || (!onlyIndustries&&!scope)) return;
    const controller = new AbortController(), options = {signal:controller.signal, apiKey};
    request.current = controller; setSyncing(true); setStatus('Đang tải phân ngành…');
    try {
      if (onlyIndustries || !catalog.length) {
        try { const data = await loadIndustries(options); await writeRecord('industry-catalog', data); setCatalog(data.rows); setStatus('Đã tải phân ngành.'); }
        catch (error) { if (onlyIndustries || options.signal.aborted) throw error; }
      }
      if (onlyIndustries) return;
      const data = await syncFundamentals(scope.split(','), companies, options, (n:number,total:number) => {
        if (!options.signal.aborted) { setStatus(`Đã xử lý ${n}/${total} mã`); }
      });
      if (!options.signal.aborted) setCompanies(data);
    } catch (error) { setStatus(options.signal.aborted ? 'Đã dừng đồng bộ.' : String(error)); }
    finally { request.current = null; setSyncing(false); }
  }

  const industryMap = useMemo(() => {
    const live = industryMembership(catalog, '2');
    const map = mode === 'demo' ? { ...live.map, ...demoIndustryMembership('2') } : live.map;
    return map as Record<string, { id: string; name: string }>;
  }, [catalog, mode]);

  const {financials, missing, applied} = useMemo(() => {
    const missing: Record<string,string> = {};
    const applied: Record<string,'pe'|'pb'> = {};
    const financials = !scanning && mode === 'live'
      ? holdEvidence(companies,industryMembership(catalog,'3').map,feeds,feeds.VNINDEX?.sessionDate,missing,applied) : {};
    return {financials,missing,applied};
  },[scanning,mode,companies,catalog,feeds]);
  // Tính nặng → chỉ chạy khi màn đang mở và có dữ liệu.
  const report = useMemo<RecommendReport | null>(() => {
    if ((!active && mode==='demo') || scanning || !analyses.length) return null;
    try { return buildRecommendations(analyses, feeds, settings, industryMap, mode, financials); }
    catch (e) { console.error(e); return null; }
  }, [active, scanning, analyses, feeds, settings, industryMap, mode, financials]);
  const corporate=useCorporateAttention({feeds,scope:auditInput.scope,industry:industryMap,day:report?.asOf??null,mode,apiKey});
  const attention=useAttentionWorkspace({analyses,feeds,scope:auditInput.scope,settings,report,relative:scanStrength,
    industry:industryMap,mode,apiKey,disclosures:corporate.insights});

  const tplusAudit=useMemo(()=>({...auditInput,recommendation:report?.tplusExecution}),[auditInput,report?.tplusExecution]);
  const rotation = useMemo(() => scanning ? null : sectorRotation(feeds,industryMap,auditInput.scope),[scanning,feeds,industryMap,auditInput.scope]);
  const risingSectors = rotation?.sectors.filter(sector => sector.count>=3 && sector.share.changePp>0) ?? [];
  const spread=useMemo(()=>active&&tab==='sector'?sectorSpread(feeds,industryMap,analyses.map(a=>a.row.symbol)):{},[active,tab,feeds,industryMap,analyses]);
  const flowDay = rotation?.asOf ?? report?.asOf;
  const flows=useMemo(()=>{
    const net:Record<string,{f:number;p:number;nf:number;np:number}>={};
    if(!active||mode==='demo'||tab!=='sector')return net;
    const scope=new Set(analyses.map(a=>a.row.symbol));
    for(const r of institution){
      const sector=industryMap[r.symbol]?.name;
      if(!scope.has(r.symbol)||!sector||r.date!==flowDay)continue;
      const g=net[sector]??={f:0,p:0,nf:0,np:0};
      if(r.f!=null){g.f+=r.f;g.nf++;}if(r.p!=null){g.p+=r.p;g.np++;}
    }
    return net;
  },[active,tab,mode,institution,industryMap,analyses,flowDay]);
  const tabs=<div className="rc-tabs">{TABS.map(t=><button key={t.id} aria-pressed={tab===t.id} className={tab===t.id?'active':''} onClick={()=>setTab(t.id)}>{t.label}
    {report&&t.id!=='plan'&&t.id!=='leaders'&&t.id!=='divergence'&&<span>{t.id==='sector'?risingSectors.length:t.id==='hold'?
      new Set([...report.technicalHold,...report.hold].map(p=>p.symbol)).size:t.id==='strategy'?report.byStrategy.length:report[t.id].length}</span>}
  </button>)}</div>;
  if (tab==='divergence') return <section className="rc-screen">
    {tabs}
    <DivergenceRadar analyses={analyses} onOpen={onOpen}/>
  </section>;
  if (tab==='leaders') return <section className="rc-screen">
    {tabs}
    <RelativeLeaders feeds={feeds} scope={auditInput.scope} relative={scanStrength} industry={industryMap}
      mode={mode} minValueM={settings.minValue} onOpen={onOpen} onScanner={onRelativeScanner}
      onSyncIndustries={mode==='live'?()=>void sync(true):undefined} syncing={syncing} syncStatus={status}/>
  </section>;
  if (scanning) return <section className="panel rc-screen">{tabs}<p role="status">Đang quét và phân tích. Bảng tổng hợp sẽ cập nhật khi danh sách hoàn tất.</p></section>;
  if (!analyses.length && auditAvailable) return <section className="rc-screen">
    {tabs}
    {tab==='sector' && rotation && <SectorRotationView report={rotation} analyses={analyses} mode={mode} institution={institution} onOpen={onOpen}/>}
    <BuyAudit input={tplusAudit} expanded recommend />
  </section>;
  if (!analyses.length) return <section className="panel rc-screen">{tabs}<p className="rc-empty">Chưa có dữ liệu phân tích. Hãy bấm <b>Quét</b> hoặc <b>Thử Demo</b> ở màn T+ Scanner để nạp dữ liệu, rồi quay lại đây.</p></section>;
  if (!report) return <section className="panel rc-screen">{tabs}<p className="rc-empty">Chưa tạo được báo cáo. Kiểm tra trạng thái dữ liệu và quét lại.</p></section>;

  const s = report.summary;
  const structureRows = [...report.tplusExecution.values()].flatMap(read=>read.structure ? [read.structure] : []);
  const pendingStructure = structureRows.filter(row=>row.status!=='READY');
  const scannerWatch = report.watch.filter(p=>!p.structureSelected);
  return <Positions value={holdings}><section className="rc-screen">
    {/* ---- Tóm tắt: Hôm nay nên làm gì ---- */}
    <div className={'rc-summary' + (s.strongBear ? ' bear' : '')}>
      <div className="rc-summary-head">
        <span className="eyebrow">HÔM NAY NÊN LÀM GÌ</span>
        <span className={'rc-regime ' + (s.strongBear ? 'neg' : '')}>{mode === 'demo' && 'DEMO · '}{report.regime.replaceAll('_', ' ')} · {report.asOf}{report.provisional && ' · có nến ngày chưa chốt'}</span>
      </div>
      <p className="rc-headline">{s.headline}</p>
      {s.strongBear && <p className="rc-warn">⚠ Thị trường STRONG BEAR: danh sách vẫn hiển thị để theo dõi, nhưng ưu tiên nhóm <b>Vùng mua gom</b> / <b>Hold</b> có kỷ luật thay vì lướt T+.</p>}
      <div className="rc-summary-grid">
        <div><span>Tỷ trọng gợi ý</span><p>{s.exposure}</p></div>
        <div><span>Ngành tăng tỷ trọng trong mẫu</span><p>{risingSectors.length ? risingSectors.slice(0,3).map(sector=>sector.name).join(' · ') :
          rotation?.sectors.some(sector=>sector.count>=3) ? 'Chưa có ngành tăng trong nhóm đủ 3 mã.' : 'Cần dữ liệu cùng mẫu của ít nhất 3 mã/ngành.'}</p></div>
        <div><span>Top mã mỗi nhóm</span><p>T+: {s.topTplus.join(', ') || '—'}<br />Hold PTKT: {report.technicalHold.slice(0,3).map(p=>p.symbol).join(', ') || '—'}<br />Hold kết hợp: {s.topHold.join(', ') || '—'}<br />Gom: {s.topAccumulate.join(', ') || '—'}<br />Đảo chiều: {s.topReversal.join(', ') || '—'}</p></div>
      </div>
      <p className="rc-disclaimer">CMF ước lượng áp lực mua/bán từ giá và khối lượng. Điểm thể hiện mức đáp ứng tiêu chí. Luôn tự kiểm chứng và quản trị rủi ro. Giá hiển thị: nghìn VNĐ. {report.excluded > 0 && `Đã loại ${report.excluded} mã do thiếu thanh khoản/dữ liệu.`}</p>
      {!!report.excluded && <details><summary>Lý do loại mã khỏi danh sách</summary>{Object.entries(report.exclusionReasons).map(([why,n])=><p key={why}>{why} · {n} mã</p>)}</details>}
    </div>

    {/* ---- Tabs ---- */}
    {tabs}

    {tab==='plan' && <OpportunityBoard analyses={analyses} feeds={feeds} settings={settings} scope={auditInput.scope} report={report} relative={scanStrength} mode={mode}
      attention={attention} corporateMonitor={<CorporateMonitor monitor={corporate} feeds={feeds} day={report.asOf} mode={mode}/>}
      onOpen={onOpen} onBacktest={onBacktest} onScanner={onRelativeScanner}
      onHold={kind=>{setHoldView(kind);setTab('hold');}} onSector={()=>setTab('sector')} onLeaders={()=>setTab('leaders')} onTplus={()=>setTab('tplus')}/>}

    {tab === 'sector' && mode === 'live' && <div><button className="button ghost" disabled={syncing} onClick={() => sync(true)}>Đồng bộ phân ngành</button> <span role="status">{status}</span></div>}
    {tab === 'sector' && rotation && <SectorRotationView report={rotation} analyses={analyses} institution={institution} mode={mode} onOpen={onOpen}/>}
    {tab === 'sector' && <details className="panel sector-rotation-context" open={!rotation?.sectors.length || undefined}>
      <summary>CMF, sức mạnh tương đối và so hai phiên đầu–cuối</summary>
      {report.sectorFlow.length
      ? <div className="rc-sectors">{report.sectorFlow.map(sec => <div className={'rc-sector' + (sec.inflow ? ' in' : '')} key={sec.name}>
        <div className="rc-sector-head"><b>{sec.name}</b>{sec.rank && <span className="rc-rank">#{sec.rank}</span>}</div>
        <div className="rc-sector-metrics">
          <span>RS <b className={(sec.rs ?? 0) >= 0 ? 'pos' : 'neg'}>{sec.rs != null ? fmt(sec.rs, 1) : '—'}</b></span>
          <span>Đà RS <b className={(sec.momentum ?? 0) >= 0 ? 'pos' : 'neg'}>{sec.momentum != null ? fmt(sec.momentum, 1) : '—'}</b></span>
          <span>CMF ngành <b className={(sec.flow ?? 0) >= 0 ? 'pos' : 'neg'}>{sec.flow != null ? fmt(sec.flow, 2) : '—'}</b></span>
          <span>Độ rộng {'>'}MA20 <b>{sec.breadth != null ? fmt(sec.breadth, 0) + '%' : '—'}</b></span>
        </div>
        {spread[sec.name] && <div className="rc-sector-metrics"><span>GTGD khớp lệnh <b>{fmt(spread[sec.name].share,1)}% mẫu</b> · Δ5 {fmt(spread[sec.name].delta,1)} điểm %</span>
        <span>Mã CMF dương <b>{spread[sec.name].prev} → {spread[sec.name].pos}/{spread[sec.name].n}</b></span>
        <span>Hai mã lớn nhất <b>{fmt(spread[sec.name].concentration,1)}% GTGD ngành</b> · {spread[sec.name].leaders.map(leader=><button key={leader.symbol} className="rc-chip" onClick={()=>onOpen?.(leader.symbol)}>{leader.symbol} {fmt(leader.share,1)}%</button>)}</span><small>So từng phiên {spread[sec.name].old} → {spread[sec.name].day} · {spread[sec.name].totalN} mã toàn mẫu</small></div>}
        {!spread[sec.name] && <small>Thiếu mẫu cùng phiên có GTGD khớp lệnh để so 5 phiên.</small>}
        {mode==='live'&&<p>CafeF {flowDay} · ngoại {flows[sec.name]?.nf?fmt(flows[sec.name].f/1e9,2)+' tỷ':'—'} ({flows[sec.name]?.nf||0} mã) · tự doanh {flows[sec.name]?.np?fmt(flows[sec.name].p/1e9,2)+' tỷ':'—'} ({flows[sec.name]?.np||0} mã)</p>}
        <div className="rc-sector-leaders">RS và CMF dương: {sec.leaders.length === 0 && '—'}{sec.leaders.map(l => <button key={l} className="rc-chip" onClick={() => onOpen?.(l)}>{l}</button>)}</div>
        <div className="rc-sector-leaders">Nền nén có CMF dương: {sec.baseSymbols.length === 0 && '—'}{sec.baseSymbols.map(l => <button key={l} className="rc-chip" onClick={() => onOpen?.(l)}>{l}</button>)}</div>
        <small>{sec.members} mã đủ dữ liệu · {fmt(sec.coverage,0)}% ngành trong danh sách quét</small>
        <small className="rc-sector-note">{sec.rotationState ?? ''} · {sec.note}</small>
      </div>)}</div>
      : <p className="rc-empty">Chưa có ngành đủ độ phủ. Cần phân ngành và tối thiểu 3 mã với lịch giá chung, bao phủ ít nhất 70% mẫu ngành.</p>}
    </details>}

    {tab === 'tplus' && <>
      <BuyAudit input={tplusAudit} onOpen={onOpen} expanded={!report.tplus.length?true:undefined} recommend />
      <PickList picks={report.tplus} onOpen={onOpen} empty="Chưa có ticket đủ điều kiện mua hoặc thăm dò tại giá phiên này." />
      <StructureSetups rows={pendingStructure} onOpen={onOpen}/>
      <details><summary>Chờ tín hiệu Scanner hoặc vùng giá · {scannerWatch.length} mã</summary>
        <PickList picks={scannerWatch} onOpen={onOpen} empty="Chưa có ứng viên kỹ thuật đạt ngưỡng theo dõi." />
      </details>
    </>}
    {tab === 'hold' && <>
      <div className="rc-tabs" aria-label="Cơ sở đánh giá Hold">
        <button aria-pressed={holdView==='technical'} className={holdView==='technical'?'active':''} onClick={()=>setHoldView('technical')}>Chỉ PTKT <span>{report.technicalHold.length}</span></button>
        <button aria-pressed={holdView==='combined'} className={holdView==='combined'?'active':''} onClick={()=>setHoldView('combined')}>PTKT + cơ bản <span>{report.hold.length}</span></button>
      </div>
      {holdView==='technical' ? <>
        <p>Hai khung tuần và tháng đã đóng cùng giữ MA20. Xếp hạng theo xu hướng W/M, RS60, CMF20 và mẫu hình tuần. Mỗi mã có vùng test và điều kiện xem lại xu hướng.</p>
        <PickList picks={report.technicalHold} onOpen={onOpen} empty="Chưa có mã giữ MA20 trên cả hai khung và đạt 55 điểm kỹ thuật. Cần tối thiểu 20 tháng giá." />
      </> : <>
        <p>{mode === 'demo' ? 'Demo chỉ có giá và khối lượng. Chuyển sang dữ liệu thật để đánh giá cơ bản.' :
          `Đủ dữ liệu kiểm tra chất lượng và định giá: ${report.covered}/${report.eligibleCount} mã đủ điều kiện về giá.`}</p>
        {mode === 'live' && <div><button className="button ghost" onClick={syncing ? () => request.current?.abort() : () => sync()}>
          {syncing ? 'Dừng đồng bộ' : 'Đồng bộ cơ bản danh sách đang quét'}</button> <span role="status">{status}</span></div>}
        {mode==='live' && <HoldComparison report={report} companies={companies} financials={financials} applied={applied} missing={missing} />}
        <PickList picks={report.hold} onOpen={onOpen} empty="Chưa có mã đồng thời đạt Hold PTKT, chất lượng và định giá bằng hoặc dưới median." />
        <details><summary>Gần vùng định giá · {report.holdWatch.length} mã</summary>
          <PickList picks={report.holdWatch} onOpen={onOpen} empty="Chưa có mã đạt chất lượng và PTKT với multiple cao hơn median tối đa 6%." />
        </details>
        {mode==='live' && !!report.missingFinancials.length && <details><summary>Chưa đủ cơ bản hoặc lệch ngày giá · {report.missingFinancials.length} mã</summary><ul>{report.missingFinancials.map(symbol=><li key={symbol}>{symbol} · {missing[symbol] || 'Chưa đồng bộ cơ bản'}</li>)}</ul></details>}
      </>}
    </>}
    {tab === 'accumulate' && <PickList picks={report.accumulate} onOpen={onOpen} empty="Chưa có mã nào ở vùng gom tốt theo tiêu chí nền/khô cung/hỗ trợ." />}
    {tab === 'reversal' && <>
      <p className="rc-warn">⚠ Nhóm <b>rủi ro cao</b>: mã ở vùng giá thấp đang có dấu hiệu lực giảm yếu dần / mẫu hình đảo chiều. Trong xu hướng giảm, đây là <b>ỨNG VIÊN bắt đáy cần xác nhận</b>, KHÔNG phải tín hiệu mua chắc chắn — vào từng phần, tuân thủ cắt lỗ.</p>
      <PickList picks={report.reversal} onOpen={onOpen} empty="Chưa có mã nào đạt tiêu chí đảo chiều từ đáy (vị thế thấp + lực giảm yếu dần + mẫu hình tăng)." />
    </>}

    {tab === 'strategy' && (report.byStrategy.length
      ? <div className="rc-strategies">{report.byStrategy.map(g => <div className="rc-strat" key={g.strategy}>
        <h4>{g.strategy} <span>{g.picks.length} mã</span></h4>
        <PickList picks={g.picks} onOpen={onOpen} empty="—" />
      </div>)}</div>
      : <p className="rc-empty">Chưa có mã nào được gán chiến thuật (cần có kết quả ở các nhóm trên).</p>)}
    <details className="panel session-plan-journal"><summary>Nhật ký, vị thế đang giữ và hậu kiểm</summary>
      <SessionReview report={report} feeds={feeds} settings={settings} mode={mode} hydrated={hydrated===scope&&!syncing} onOpen={onOpen}/>
    </details>
  </section></Positions>;
}

export default Recommend;
