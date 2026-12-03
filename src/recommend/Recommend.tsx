import { useEffect, useMemo, useState } from 'react';
import type { Analysis, Feed, Settings } from '../model';
import { price as priceFmt, fmt } from '../model';
import { buildRecommendations } from './engine';
import type { Pick, RecommendReport } from './engine';
import { industryMembership } from '../hold/engine.mjs';
import { readRecord } from '../hold/storage.mjs';
import { demoIndustryMembership } from '../market-map/demo-industry.mjs';
import './recommend.css';

type Tab = 'sector' | 'tplus' | 'hold' | 'accumulate' | 'reversal' | 'strategy';
const TABS: { id: Tab; label: string }[] = [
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

function PickCard({ p, onOpen }: { p: Pick; onOpen?: (s: string) => void }) {
  const [open, setOpen] = useState(false);
  return <div className="rc-card">
    <div className="rc-card-top" onClick={() => setOpen(o => !o)}>
      <div className="rc-sym">
        <button className="rc-ticker" onClick={e => { e.stopPropagation(); onOpen?.(p.symbol); }}>{p.symbol}</button>
        <small>{p.strategy}</small>
      </div>
      <div className="rc-score">
        <div className={'rc-score-num ' + confClass(p.confidence)}>{p.score}<em>/100</em></div>
        <span className={'rc-conf ' + confClass(p.confidence)}>{p.confidence}</span>
      </div>
    </div>
    <div className="rc-meta">
      <span>Giá <b>{priceFmt(p.price)}</b></span>
      <span>Vùng mua <b>{zoneText(p.buyZone)}</b></span>
      <span>Stop <b>{p.stop != null ? priceFmt(p.stop) : '—'}</b></span>
      {p.targets.length > 0 && <span>Mục tiêu <b>{p.targets.map(t => priceFmt(t)).join(' · ')}</b></span>}
      {p.rr != null && <span>R:R ròng <b>{fmt(p.rr, 2)}</b></span>}
      <span className="rc-tf">{p.timeframe}</span>
    </div>
    {p.thesis && <p className="rc-thesis">💡 {p.thesis}</p>}
    {open && <div className="rc-detail">
      <ScoreBars p={p} />
      <div className="rc-lists">
        <div><h5>Lý do ủng hộ</h5><ul>{p.reasons.length ? p.reasons.map((r, i) => <li key={i}>{r}</li>) : <li>—</li>}</ul></div>
        <div><h5>Rủi ro / lưu ý</h5><ul className="risk">{p.risks.map((r, i) => <li key={i}>{r}</li>)}</ul></div>
      </div>
      {onOpen && <button className="button primary" onClick={() => onOpen(p.symbol)}>Mở chart & kế hoạch chi tiết</button>}
    </div>}
  </div>;
}

function PickList({ picks, empty, onOpen }: { picks: Pick[]; empty: string; onOpen?: (s: string) => void }) {
  if (!picks.length) return <p className="rc-empty">{empty}</p>;
  return <div className="rc-list">{picks.map(p => <PickCard key={p.symbol} p={p} onOpen={onOpen} />)}</div>;
}

export function Recommend({ analyses, feeds, settings, mode, onOpen, active = true }: {
  analyses: Analysis[]; feeds: Record<string, Feed>; settings: Settings; mode: 'live' | 'demo';
  onOpen?: (s: string) => void; active?: boolean;
}) {
  const [tab, setTab] = useState<Tab>('tplus');
  const [catalog, setCatalog] = useState<any[]>([]);
  useEffect(() => { let alive = true; readRecord('industry-catalog').then((r: any) => { if (alive && r?.rows) setCatalog(r.rows); }).catch(() => {}); return () => { alive = false; }; }, []);

  const industryMap = useMemo(() => {
    const live = industryMembership(catalog, '2');
    const map = mode === 'demo' ? { ...live.map, ...demoIndustryMembership('2') } : live.map;
    return map as Record<string, { id: string; name: string }>;
  }, [catalog, mode]);

  // Tính nặng → chỉ chạy khi màn đang mở và có dữ liệu.
  const report = useMemo<RecommendReport | null>(() => {
    if (!active || !analyses.length) return null;
    try { return buildRecommendations(analyses, feeds, settings, industryMap, mode); }
    catch (e) { console.error(e); return null; }
  }, [active, analyses, feeds, settings, industryMap, mode]);

  if (!analyses.length) return <section className="panel rc-screen"><p className="rc-empty">Chưa có dữ liệu phân tích. Hãy bấm <b>Quét</b> hoặc <b>Thử Demo</b> ở màn T+ Scanner để nạp dữ liệu, rồi quay lại đây.</p></section>;
  if (!report) return <section className="panel rc-screen"><p className="rc-empty">Đang tổng hợp khuyến nghị…</p></section>;

  const s = report.summary;
  return <section className="rc-screen">
    {/* ---- Tóm tắt: Hôm nay nên làm gì ---- */}
    <div className={'rc-summary' + (s.strongBear ? ' bear' : '')}>
      <div className="rc-summary-head">
        <span className="eyebrow">HÔM NAY NÊN LÀM GÌ</span>
        <span className={'rc-regime ' + (s.strongBear ? 'neg' : '')}>{report.regime.replaceAll('_', ' ')} · {report.asOf}</span>
      </div>
      <p className="rc-headline">{s.headline}</p>
      {s.strongBear && <p className="rc-warn">⚠ Thị trường STRONG BEAR: danh sách vẫn hiển thị để theo dõi, nhưng ưu tiên nhóm <b>Vùng mua gom</b> / <b>Hold</b> có kỷ luật thay vì lướt T+.</p>}
      <div className="rc-summary-grid">
        <div><span>Tỷ trọng gợi ý</span><p>{s.exposure}</p></div>
        <div><span>Top ngành dòng tiền</span><p>{s.topSectors.length ? s.topSectors.join(' · ') : 'Chưa đủ dữ liệu ngành (đồng bộ phân ngành hoặc dùng Demo).'}</p></div>
        <div><span>Top mã mỗi nhóm</span><p>T+: {s.topTplus.join(', ') || '—'}<br />Hold: {s.topHold.join(', ') || '—'}<br />Gom: {s.topAccumulate.join(', ') || '—'}<br />Đảo chiều: {s.topReversal.join(', ') || '—'}</p></div>
      </div>
      <p className="rc-disclaimer">Công cụ hỗ trợ ra quyết định dựa trên dữ liệu kỹ thuật & dòng tiền; <b>không phải khuyến nghị đầu tư</b>. Luôn tự kiểm chứng và quản trị rủi ro. Giá hiển thị: nghìn VNĐ. {report.excluded > 0 && `Đã loại ${report.excluded} mã do thiếu thanh khoản/dữ liệu.`}</p>
    </div>

    {/* ---- Tabs ---- */}
    <div className="rc-tabs">{TABS.map(t => <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>{t.label}
      <span>{t.id === 'sector' ? report.sectorFlow.filter(x => x.inflow).length : t.id === 'strategy' ? report.byStrategy.length : report[t.id].length}</span>
    </button>)}</div>

    {tab === 'sector' && (report.sectorFlow.length
      ? <div className="rc-sectors">{report.sectorFlow.map(sec => <div className={'rc-sector' + (sec.inflow ? ' in' : '')} key={sec.name}>
        <div className="rc-sector-head"><b>{sec.name}</b>{sec.rank && <span className="rc-rank">#{sec.rank}</span>}</div>
        <div className="rc-sector-metrics">
          <span>RS <b className={(sec.rs ?? 0) >= 0 ? 'pos' : 'neg'}>{sec.rs != null ? fmt(sec.rs, 1) : '—'}</b></span>
          <span>Đà RS <b className={(sec.momentum ?? 0) >= 0 ? 'pos' : 'neg'}>{sec.momentum != null ? fmt(sec.momentum, 1) : '—'}</b></span>
          <span>Dòng tiền <b className={(sec.flow ?? 0) >= 0 ? 'pos' : 'neg'}>{sec.flow != null ? fmt(sec.flow, 2) : '—'}</b></span>
          <span>Độ rộng {'>'}MA20 <b>{sec.breadth != null ? fmt(sec.breadth, 0) + '%' : '—'}</b></span>
        </div>
        <div className="rc-sector-leaders">Leaders: {sec.leaders.map(l => <button key={l} className="rc-chip" onClick={() => onOpen?.(l)}>{l}</button>)}</div>
        <small className="rc-sector-note">{sec.rotationState ?? ''} · {sec.note}</small>
      </div>)}</div>
      : <p className="rc-empty">Chưa có dữ liệu phân ngành. Vào <b>T+ Market Map → Đồng bộ phân ngành</b> (chế độ live) hoặc bật <b>Demo</b> để xem dòng tiền ngành.</p>)}

    {tab === 'tplus' && <PickList picks={report.tplus} onOpen={onOpen} empty={s.strongBear ? 'Thị trường yếu: không có mã T+ đạt ngưỡng. Ưu tiên Vùng mua gom / Hold.' : 'Chưa có mã nào đạt ngưỡng điểm T+. Thử quét lại hoặc nới bộ lọc.'} />}
    {tab === 'hold' && <PickList picks={report.hold} onOpen={onOpen} empty="Chưa có mã nào đạt tiêu chí trend template cho hold dài hạn." />}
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
  </section>;
}

export default Recommend;
