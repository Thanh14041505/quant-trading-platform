import type {RefObject} from 'react';
import {validLongLevels, type Playbook} from '../execution';
import {fmt, type Analysis, type Settings, type Ticket} from '../model';
import {VN_TZ, vnDateFromUnix as day} from '../quant/dates';
import {playbookIsLead} from '../strategy-profile';

interface Props {
  a?: Analysis;
  settings: Settings;
  symbol: string;
  sectionRef?: RefObject<HTMLElement | null>;
  id?: string;
  loading?: boolean;
  missing?: string;
  fitNames?: readonly string[];
  fitPlans?: readonly Pick<Playbook,'id'|'name'>[];
  basisLabel?: string;
}

const vnd = new Intl.NumberFormat('vi-VN', {maximumFractionDigits: 0});
const vietnamTime = new Intl.DateTimeFormat('vi-VN', {dateStyle:'short', timeStyle:'short', timeZone:VN_TZ});
const amount = (value: number) => vnd.format(value);
const ratio = (value: number | null) => value == null ? 'N/A' : `${fmt(value, 2)}×`;
const priceBand = (ticket: Ticket, cap: number) => `${amount(Math.ceil(ticket.pricing?.zone?.low??ticket.low))}–${amount(Math.floor(cap))} VNĐ`;

function nextCondition(a: Analysis, primary: Playbook | undefined, ticket: Ticket | null, cap: number | null) {
  const band = ticket && cap != null && cap >= ticket.low ? priceBand(ticket, cap) : null;
  switch (a.decision) {
    case 'BUY_NOW':
    case 'PROBE':
      return band ? `Kiểm tra giá đặt lệnh còn trong ${band}. ${a.decision === 'PROBE' ? 'Áp dụng ngân sách thăm dò của ticket.' : 'Kiểm tra lại điều kiện kích hoạt nếu giá thay đổi.'}` : null;
    case 'WAIT_PRICE':
      return band ? `Chờ giá về ${band}, rồi kiểm tra nến giữ vùng vào và xác nhận theo playbook. ${primary?.trigger ?? ''}`.trim() : null;
    case 'WAIT_BREAKOUT':
    case 'WAIT_CONFIRMATION':
      return primary?.trigger && !a.reason.includes(primary.trigger) && !primary.triggerOk ? primary.trigger : null;
    case 'LOW_REWARD':
    case 'LOW_RR':
      return band ? `Theo dõi khi giá về ${band} và kiểm tra lại điều kiện kích hoạt.` : 'Chờ cấu trúc vào mới với SL và TP1 đủ biên sau chi phí.';
    case 'EXTENDED':
      return a.reason.includes('chờ nền/retest mới') ? null : 'Chờ nền mới hoặc nhịp retest tạo được kế hoạch mới.';
    case 'NO_PLAN':
      return ticket ? 'Kiểm tra giới hạn vốn và rủi ro cho một lô 100 cổ phiếu.' : 'Chờ setup tạo được vùng vào, điểm hủy và TP1 hợp lệ.';
    case 'BLOCKED':
      if (!a.hasBenchmark) return 'Tải lại VNINDEX cùng phiên với mã để đánh giá bối cảnh và xét lại kế hoạch.';
      if (a.ticket?.state === 'INVALIDATED') return 'Chờ cấu trúc mới sau khi vùng vào cũ mất hiệu lực.';
      if (band && cap != null && a.row.price > cap) return `Chỉ xét lại khi điều kiện chặn đã hết và giá quay về ${band}.`;
      return null;
    default:
      return null;
  }
}

export function readTicket(a?: Analysis) {
  const t = a?.ticket;
  const sourceId = a?.row.tradePlan?.ticketSource ?? a?.primaryId ?? null;
  const primary = a?.playbooks.find(p => p.id === sourceId);
  const ticket = t && (!t.pricing||t.pricing.zone) && a?.decision !== 'EXTENDED' && t.state !== 'INVALIDATED' && t.state !== 'TARGET_PASSED'
    && Number.isFinite(t.maxBuyPrice) && validLongLevels(t.low, t.high, t.sl, t.tp1, t.tp2) ? t : null;
  const cap = ticket ? Math.min(ticket.high, ticket.maxBuyPrice) : null;
  const capBelowEntry = ticket != null && cap != null && cap < ticket.low;
  const overCap = a != null && cap != null && !capBelowEntry && a.row.price > cap;
  const expired = a?.decision === 'EXTENDED' || t?.state === 'INVALIDATED' || t?.state === 'TARGET_PASSED';
  const ready = !!ticket && (a?.decision === 'BUY_NOW' || a?.decision === 'PROBE');
  const tone = expired || a?.decision === 'BLOCKED' ? 'down' : ready ? 'up' : 'amber';
  const basis = a?.priceBasis;
  const provisional = basis?.provisional ?? a?.moneyFlow.excludedIntraday ?? false;
  const lastClosed = a?.feed.candles.at(provisional ? -2 : -1);
  const lastClosedSession = basis ? basis.lastClosedSession : lastClosed ? day(lastClosed.time) : null;
  return {ticket, cap, capBelowEntry, overCap, expired, ready, tone, sourceId, primary, action:a?.action,
    provisional, priceSession:a?.feed.sessionDate ?? null, lastClosedSession,
    needsRefresh:basis?.needsRefresh ?? false, benchmarkSession:basis?.benchmarkSession ?? null,
    benchmarkNeedsRefresh:basis?.benchmarkNeedsRefresh ?? false};
}

export function ResearchTicket({a, settings, symbol, sectionRef, id='map-research-ticket', loading, missing, fitNames, fitPlans, basisLabel='Lấy giá lúc'}: Props) {
  const {ticket,cap,capBelowEntry,overCap,expired,ready,tone,primary,sourceId,action,provisional,
    lastClosedSession,priceSession,needsRefresh,benchmarkSession,benchmarkNeedsRefresh} = readTicket(a);
  const referenceOnly = a?.decision === 'BLOCKED' || a?.decision === 'NO_PLAN' || a?.decision === 'COUNTERTREND_OFF' || capBelowEntry;
  const next = a && nextCondition(a, primary, ticket, cap);
  const entryConflict = capBelowEntry && (a?.decision === 'WAIT_CONFIRMATION' || a?.decision === 'WAIT_BREAKOUT');
  const names = fitPlans?.map(p => p.name) ?? fitNames ?? (a?.methodFit?.candidate ? [a.methodFit.name, ...a.methodFit.tied] : []);
  const matchesFit = (p:Pick<Playbook,'id'|'name'>) => fitPlans ? fitPlans.some(f => f.id === p.id && f.name === p.name) : names.includes(p.name);
  const different = primary && names.length > 0 && !matchesFit(primary);
  const shownPlaybooks = a ? [...a.playbooks, ...(a.methodVariants ?? [])].filter(matchesFit) : [];
  const referenceFit = shownPlaybooks.length > 0 && shownPlaybooks.every(p => !playbookIsLead(p, {strategyLeads:a?.strategyProfile}));
  const historicalAnchor = ticket?.planSession ?? primary?.signalSession;
  const fetchTime = a && Number.isFinite(a.feed.fetchedAt) ? vietnamTime.format(a.feed.fetchedAt) : null;
  const triggerShown = primary?.trigger && !a?.reason.includes(primary.trigger) && !next?.includes(primary.trigger);
  const tp2Note = ticket?.tp2 == null ? 'Chưa có TP2 trong ticket' : [
    ticket.tp2Projected ? 'Mục tiêu dự phóng' : ticket.tp2Zone?.labels.join(' + '),
    ticket.tp2Conditional && 'Xét sau khi vượt và retest cản trung gian',
  ].filter(Boolean).join(' · ');

  return <section className="panel research-ticket" id={id} ref={sectionRef} tabIndex={-1} aria-labelledby={`${id}-heading`}>
    <header className="research-ticket-header">
      <div>
        <h2 id={`${id}-heading`}>Kế hoạch T+ · {symbol}</h2>
        {a && <div className="research-ticket-basis">
          <small>{provisional?'Giá D1 trong phiên · tạm tính':'Giá đóng D1'} {amount(a.row.price)} VNĐ · phiên {priceSession} · {a.feed.source}</small>
          <small>{lastClosedSession?`Nến D đã chốt đến ${lastClosedSession}`:'Chưa có nến D đã chốt'}{benchmarkSession?` · VNINDEX phiên ${benchmarkSession}`:''}{fetchTime?` · ${basisLabel} ${fetchTime}`:''}</small>
        </div>}
      </div>
      <span className={`badge ${tone}`}>
        {action ?? (loading ? 'ĐANG TÍNH' : 'THIẾU DỮ LIỆU')}
      </span>
    </header>
    {a ? <>
      {(needsRefresh || benchmarkNeedsRefresh) && <p className="research-ticket-cap-warning">{needsRefresh && benchmarkNeedsRefresh?'Cần cập nhật giá mã và VNINDEX sau phiên.':needsRefresh?'Cần cập nhật giá mã sau phiên.':'Cần cập nhật VNINDEX sau phiên.'}</p>}
      {sourceId && <p><b>Playbook của Scanner</b> · {primary?.name ?? sourceId}{historicalAnchor && ` · neo ${historicalAnchor}`}</p>}
      {different && <p className="muted">Đồ thị đang nghiêng về {names.join(' / ')}. {referenceFit ? 'Cấu hình Scanner dùng các setup này làm tham khảo.' : `Scanner chọn ${primary.name} theo khả năng thực thi và điểm checklist trong các họ chủ đạo.`}</p>}
      {(a.decision !== 'WAIT_PRICE' || !next) && <p>{a.reason}</p>}
      {triggerShown && <p><b>Điều kiện kích hoạt</b> · {primary.trigger}</p>}
      {ticket && cap != null ? <>
        {referenceOnly && <p className="muted">Các mốc bên dưới chỉ dùng để theo dõi.</p>}
        {overCap && <p className="research-ticket-cap-warning"><b>Giá D1 vượt giá mua tối đa</b> · {amount(a.row.price)} &gt; {amount(Math.floor(cap))} VNĐ. {a.decision === 'WAIT_CONFIRMATION' && `Cần giá quay về ${priceBand(ticket, cap)} cùng điều kiện xác nhận của setup.`}</p>}
        <p className="research-ticket-unit">Mốc giá · VNĐ</p>
        <dl className="research-ticket-levels">
          <div><dt>Vùng entry</dt><dd>{amount(ticket.pricing?.zone?.low??ticket.low)}–{amount(ticket.pricing?.zone?.high??ticket.high)}</dd><small>{ticket.entrySource}</small></div>
          <div><dt>Giá mua tối đa</dt><dd className={overCap || capBelowEntry ? 'amber-text' : undefined}>{amount(Math.floor(cap))}</dd>{capBelowEntry && <small>Thấp hơn đáy vùng entry</small>}</div>
          <div><dt>SL</dt><dd className="negative">{amount(ticket.sl)}</dd><small>{ticket.stopSource}</small></div>
          <div><dt>TP1</dt><dd>{amount(ticket.tp1)}</dd><small>{ticket.targetSource}</small></div>
          <div><dt>TP2</dt><dd>{ticket.tp2 == null ? '—' : amount(ticket.tp2)}</dd>{tp2Note && <small>{tp2Note}</small>}</div>
          <div><dt>R:R ròng tại giá D1</dt><dd>{ratio(ticket.netRRNow)}</dd><small>Cần ≥ {ratio(ticket.requiredRR ?? settings.minRR)} · {ratio(ticket.netRR)} tại mép trên entry</small></div>
        </dl>
      </> : <p className="research-ticket-unit">{expired ? 'Kế hoạch cũ đã hết hiệu lực.' : 'Chưa có ticket mua hợp lệ.'}</p>}
      {(next || entryConflict) && <div className="research-ticket-next">
        <h3>{ready ? 'Trước khi đặt lệnh' : 'Theo dõi tiếp'}</h3>
        {next && <p>{next}</p>}
        {entryConflict && <p>Ngay cả khi có xác nhận, vùng entry này chưa có mức giá đạt điều kiện sau phí. Chờ cấu trúc vào mới có đủ dư địa tới TP1.</p>}
      </div>}
      {ticket && <div className="research-ticket-expiry"><h3>Khi nào hủy kế hoạch</h3>
        <p>Hủy khi giá chạm hoặc xuyên SL {amount(ticket.sl)} VNĐ. Khi giá tới TP1, chờ kế hoạch mới.</p>
        {ticket.validForBars != null && <p>Mốc neo phiên {ticket.planSession} · đã qua {ticket.ageBars ?? 0}/{ticket.validForBars} phiên{ticket.validUntilSession ? ` · phiên cuối ${ticket.validUntilSession}` : ''}. Hết thời hạn cần sự kiện mới.</p>}
      </div>}
    </> : <p role="status">{loading ? `Đang dựng ticket từ dữ liệu đã tải cho ${symbol}.` : `${missing ?? 'Chưa có phân tích T+ cho mã này.'} Tải lại giá của mã và VNINDEX để kiểm tra điều kiện lập ticket.`}</p>}
  </section>;
}
