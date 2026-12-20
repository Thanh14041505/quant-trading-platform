import {sameStrategy} from './settings-key';
import {useEffect, useMemo, useRef, useState} from 'react';
import {fetchFeeds} from '../data';
import {fmt, price} from '../model';
import {DECISIONS} from '../execution';
import {closedDaily} from '../money-flow/pack';
import {sessionIndex, vnDateFromUnix} from '../quant/dates';
import {SHORT_RADAR_LABELS} from '../recommend/short-radar';
import {ScanRelativeCell, ScanRelativeEvidence} from '../workspace/ScanRelativeEvidence';
import type {Feed} from '../model';
import type {LedgerRun} from './engine';
import type {DeskSessionFocus} from './session-focus';
import type {FrozenSessionPlan, FrozenSessionPlanRow} from './session-plan';
import {reviewSessionPlan} from './session-plan-review';
import {compareSessionPlanCohorts, SESSION_LIQUIDITY_BANDS} from './session-plan-cohorts';
import type {SessionCohortSide, SessionPlanCohort} from './session-plan-cohorts';

const LOCAL_TIME = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
});
const priorityLabels = {BUY: 'Có thể mua', PROBE: 'Thăm dò', WATCH: 'Theo dõi'};
const watchLabels = {PREPARING: 'Radar đang hình thành', HEATING: 'Radar tăng nhiệt', WAIT_TICKET: 'Ticket chờ giá hoặc xác nhận'};
const knownOpenStates = new Set(['OPEN_IN_ZONE', 'OPEN_ABOVE_CAP', 'OPEN_BELOW_ZONE']);
const entryLabels: Record<string, string> = {
  NO_TICKET: 'Thiếu ticket gốc', INVALID_ORIGIN: 'Kế hoạch gốc không đủ điều kiện đo',
  WAIT_SESSION: 'Chưa có phiên kế đã đóng', LATE_CAPTURE: 'Ghi sau mở cửa hoặc xem lại lịch sử',
  EXPIRED: 'Hết hạn', MISSING_PRICES: 'Thiếu giá', BASIS_CHANGED: 'Đổi nguồn hoặc giá gốc đã điều chỉnh',
  HALTED: 'Nến không có thanh khoản', OPEN_ABOVE_CAP: 'Mở trên trần', OPEN_BELOW_ZONE: 'Mở dưới vùng',
  NOT_TRIGGERED: 'Chưa kích hoạt', OPEN_IN_ZONE: 'Mở trong vùng',
};

function percent(value: number | null) {
  return value === null ? '—' : `${fmt(value, 2)}%`;
}

function priceCoverage(count: number, total: number) {
  return total ? `${count}/${total} · ${fmt(count / total * 100, 0)}%` : '0/0 · —';
}

export function frozenWatchLabel(plan: FrozenSessionPlan, row: FrozenSessionPlanRow | undefined, feed: Feed, benchmark?: Feed) {
  if (!row?.ticket) return 'Chưa có ticket trong kế hoạch gốc';
  const ticket = row.ticket;
  const current = feed.candles.at(-1)?.close;
  if (feed.source !== row.source) return 'Nguồn giá khác bản gốc';
  if (feed.sessionDate <= plan.day) return 'Chờ giá sau phiên kế hoạch';
  if (ticket.validUntilSession && feed.sessionDate > ticket.validUntilSession) return 'Ticket đã hết hạn';
  if (ticket.validFromSession && feed.sessionDate < ticket.validFromSession) return 'Chưa đến ngày hiệu lực';
  if (ticket.remainingBars === 0) return 'Ticket đã hết hạn';
  if (ticket.remainingBars != null) {
    const calendar = benchmark?.candles ?? [];
    const start = sessionIndex(calendar, plan.day), end = sessionIndex(calendar, feed.sessionDate);
    if (start < 0 || end < 0) return 'Thiếu lịch VNINDEX để kiểm tra hiệu lực';
    if (end - start > ticket.remainingBars) return 'Ticket đã hết hạn';
  }
  const baseline = feed.candles[sessionIndex(feed.candles, plan.day)]?.close;
  if (baseline == null || row.close == null) return 'Thiếu giá phiên gốc để đối chiếu';
  if (Math.abs(baseline / row.close - 1) > 1e-6) return 'Giá phiên gốc đã đổi cơ sở';
  if (current == null) return 'Chưa có giá để đối chiếu';
  if (current <= ticket.stop) return 'Giá tại hoặc dưới mốc vô hiệu';
  if (current >= ticket.target) return 'Giá tại hoặc trên mục tiêu';
  if (current > ticket.cap) return 'Giá vượt trần vào lệnh đã lưu';
  if (current < ticket.entryLow) return 'Giá dưới vùng vào đã lưu';
  return ticket.triggerOk ? 'Giá trong vùng đã lưu' : 'Giá trong vùng · trigger gốc còn chờ';
}

export function frozenWatchNext(row: FrozenSessionPlanRow) {
  if (row.priority === 'WATCH' && row.watchBranch !== 'WAIT_TICKET' && row.radar) return row.radar.next;
  return row.ticket?.trigger || row.trigger || row.reason;
}

function PlanEvidence({row}: {row: FrozenSessionPlanRow}) {
  const ticket = row.ticket;
  return <>
    <b>{priorityLabels[row.priority]}</b>
    {row.watchBranch && <small>{watchLabels[row.watchBranch]}</small>}
    {row.setup && <small>Chiến thuật {row.setup}</small>}
    <small>{row.reason}</small>
    {frozenWatchNext(row) !== row.reason && <small>Cần quan sát · {frozenWatchNext(row)}</small>}
    <small>{row.quoteSession} · {row.source} · đóng {price(row.close)}</small>
    {row.attention&&<small>Radar lúc bàn giao · {row.attention.technical.demand==='FRESH'?'cầu mới xuất hiện':row.attention.technical.reason}
      {' '}· tin {row.attention.news.covered}/{row.attention.news.needed} phiên.</small>}
    {row.attention?.eventSource&&/^https:\/\//i.test(row.attention.eventSource.url)&&<small>
      {row.attention.eventSource.label} · giữ nền ngày {row.attention.eventSource.standingSession} · <a
        href={row.attention.eventSource.url.split('#')[0]+(row.attention.eventSource.page?`#page=${row.attention.eventSource.page}`:'')}
        target="_blank" rel="noreferrer">Văn bản gốc</a>.
    </small>}
    <details className="desk-plan-row-evidence">
      <summary>Dữ kiện lúc lưu</summary>
      <small>Scanner · {DECISIONS[row.scannerDecision] ?? row.scannerDecision} · {row.scannerReason}</small>
      {row.gates.map((gate, index) => <small key={`${gate.id}-${index}`}>{gate.detail}</small>)}
      {row.radar && <small>{SHORT_RADAR_LABELS[row.radar.state]} · {row.radar.reason}
        {row.radar.trigger != null && ` · mốc ${price(row.radar.trigger)}`}
        {row.radar.rvol != null && ` · RVOL ${fmt(row.radar.rvol, 2)}x`}
      </small>}
      <ScanRelativeCell row={row.relative ?? undefined}/>
      <ScanRelativeEvidence row={row.relative ?? undefined}/>
      {row.liquidity != null && <small>GTGD 20 phiên {fmt(row.liquidity / 1e9, 2)} tỷ
        {row.liquidityBasis && ` · ${row.liquidityBasis === 'MATCHED' ? 'khớp lệnh' : 'ước tính từ giá và khối lượng'}`}</small>}
    </details>
    {ticket ? <small>
      {ticket.triggerOk == null ? 'Thiếu dữ liệu xác nhận' : ticket.triggerOk ? 'Đã xác nhận' : 'Chưa xác nhận'}
      {ticket.confirmationSession && ` · ${ticket.confirmationSession}`}
      {ticket.confirmationAt && ` · ${LOCAL_TIME.format(ticket.confirmationAt)}`}
    </small> : <small className="amber-text">Chưa có ticket để vào lệnh trong kế hoạch gốc.</small>}
  </>;
}

function PlanLevels({row}: {row: FrozenSessionPlanRow}) {
  const {ticket, rawTicket} = row;
  return ticket ? <>
    <b>{price(ticket.entryLow)}–{price(ticket.cap)}</b>
    <small>Biên vùng gốc {price(ticket.entryHigh)} · tối đa {price(ticket.maxBuyPrice)}</small>
    <small>SL {price(ticket.stop)} · TP1 {price(ticket.target)}{ticket.target2 != null && ` · TP2 ${price(ticket.target2)}`}</small>
    <small>{ticket.invalidation}</small>
    <small>{ticket.validFromSession && `Hiệu lực từ ${ticket.validFromSession} · `}
      {ticket.validUntilSession ? `đến ${ticket.validUntilSession}` : ticket.remainingBars == null ? 'Chưa có ngày hết hạn' : `còn ${ticket.remainingBars} phiên theo quy tắc`}
    </small>
  </> : rawTicket ? <>
    <small>Mốc kỹ thuật lúc lưu · vùng {price(rawTicket.entryLow)}–{price(rawTicket.entryHigh)}</small>
    <small>Trần {price(rawTicket.cap)} · SL {price(rawTicket.stop)} · TP1 {price(rawTicket.target)}</small>
  </> : <span>—</span>;
}

type ReadResult = ReturnType<typeof reviewSessionPlan>;
type ReviewedRow = {row: FrozenSessionPlanRow; result: ReadResult};

function PlanOutcomes({row, result}: {row: FrozenSessionPlanRow; result: ReadResult}) {
  const {entry, watch, trade} = result;
  return <>
    {row.priority === 'WATCH' && <>
      <b>{watch.label}</b>
      <small>{watch.known}/{watch.horizon} phiên có bằng chứng · {watch.elapsed}/{watch.horizon} phiên đã đóng</small>
      {watch.firstObservedTicket && <small>Thấy ticket lần đầu {watch.firstObservedTicket.day} · {watch.firstObservedTicket.actionable?'mua/thăm dò':'còn chờ xác nhận hoặc giá'}
        {watch.firstObservedTicket.sessions!=null&&` · sau ${watch.firstObservedTicket.sessions} phiên`}</small>}
      {watch.day && <small>Ghi nhận {watch.day}{watch.sessions != null && ` · sau ${watch.sessions} phiên`}{watch.source && ` · ${watch.source === 'FROZEN_PLAN' ? 'kế hoạch đã lưu' : 'nhật ký Scanner'}`}</small>}
    </>}
    {row.priority !== 'WATCH' ? <b>{entry.label}</b> : (entry.open != null || row.ticket) && <small>{entry.label}</small>}
    {entry.open != null && <small>Mở {entry.day} · {price(entry.open)}</small>}
    {entry.touchDays.length > 0 && <small>Biên D1 đã chạm vùng · {entry.touchDays.join(', ')}</small>}
    {entry.rawTouched === true && entry.touched !== true && <small>Biên D1 phiên kế giao vùng kỹ thuật gốc, phía ngoài vùng sau chặn trần.</small>}
    {row.priority !== 'WATCH' && <small>{trade.label}</small>}
    {(trade.netPct != null || trade.maePct != null) && <small>Lãi/lỗ sau phí {percent(trade.netPct)} · MAE {percent(trade.maePct)}{trade.maeIsLowerBound && ' · mức bất lợi quan sát được, có thể thấp hơn thực tế'}</small>}
    {trade.exitDay && <small>Thoát giả lập {trade.exitDay} · {price(trade.exitPrice)} · giữ {trade.heldSessions} phiên</small>}
  </>;
}

function ReviewRows({rows, onOpen}: {rows: ReviewedRow[]; onOpen: (symbol: string) => void}) {
  return <div className="table-scroll"><table>
    <thead><tr><th>Hạng gốc / mã</th><th>Lý do tại lúc lưu</th><th>Ticket gốc · nghìn đồng/cp</th><th>Diễn biến sau phiên</th></tr></thead>
    <tbody>{rows.map(({row, result}) => <tr key={row.symbol}>
      <td><button className="ticker" onClick={() => onOpen(row.symbol)}>{row.symbol}</button><small>Hạng {row.rank}</small></td>
      <td><PlanEvidence row={row}/></td>
      <td><PlanLevels row={row}/></td>
      <td><PlanOutcomes row={row} result={result}/></td>
    </tr>)}</tbody>
  </table></div>;
}


function Ratio({label, hits, known, total}: {label: string; hits: number; known: number; total: number}) {
  return <div>
    <b>{known ? percent(hits / known * 100) : 'Chưa xác định'}</b>
    <div>{label}</div>
    <small>{hits}/{known} kết quả đo được · độ phủ {priceCoverage(known, total)}</small>
  </div>;
}

function SelectedCoverage({rows, prospective}: {rows: ReviewedRow[]; prospective: boolean}) {
  const watched = rows.filter(({row}) => row.priority === 'WATCH');
  const buy = rows.filter(({row}) => row.priority !== 'WATCH');
  const watchKnown = prospective ? watched.filter(({result: {watch}}) => watch.known === watch.horizon &&
    (watch.state === 'CONVERTED' || watch.state === 'NO_CONVERSION')) : [];
  const noTicket = watched.filter(({row})=>!row.ticket);
  const formationKnown = watchKnown.filter(({row})=>!row.ticket);
  const openKnown = prospective ? buy.filter(({result}) => knownOpenStates.has(result.entry.state)) : [];
  const stateCounts = new Map<string, number>();
  for (const {result} of buy) {
    const key = result.entry.state;
    stateCounts.set(key, (stateCounts.get(key) ?? 0) + 1);
  }
  return <>
    <div className="desk-plan-coverage" aria-label="Độ phủ của shortlist">
      {noTicket.length>0 && <Ratio label="WATCH chưa có ticket → hình thành ticket trong 5 phiên" hits={formationKnown.filter(({result})=>result.watch.firstObservedTicket).length} known={formationKnown.length} total={noTicket.length}/>}
      <Ratio label="WATCH lên mua/thăm dò trong 5 phiên" hits={watchKnown.filter(({result}) => result.watch.state === 'CONVERTED').length} known={watchKnown.length} total={watched.length}/>
      <Ratio label="BUY/PROBE mở phiên kế trong vùng" hits={openKnown.filter(({result}) => result.entry.state === 'OPEN_IN_ZONE').length} known={openKnown.length} total={buy.length}/>
    </div>
    {stateCounts.size > 0 && <p>{Array.from(stateCounts, ([state, count]) => `${entryLabels[state] ?? state} ${count}`).join(' · ')}.</p>}
  </>;
}

function CohortSide({name, side}: {name: string; side: SessionCohortSide}) {
  return <tr>
    <th scope="row">{name}<small>{side.matched}/{side.total} có đối chứng · {side.unmatched} thiếu đối chứng</small>
      {side.duplicates > 0 && <small>Gộp {side.duplicates} quan sát trùng đợt</small>}
      {side.unidentifiedEpisodes > 0 && <small>{side.unidentifiedEpisodes} thiếu định danh đợt</small>}
    </th>
    <td>{percent(side.watch.ratePct)} · {side.watch.successes}/{side.watch.known}
      <small>Độ phủ {priceCoverage(side.watch.known, side.watch.sample)}</small>
      {side.watch.medianSessions != null && <small>Chờ trung vị {fmt(side.watch.medianSessions, 1)} phiên</small>}
    </td>
    <td>{percent(side.open.ratePct)} · {side.open.successes}/{side.open.known}<small>Độ phủ {priceCoverage(side.open.known, side.open.sample)}</small></td>
    <td>Lãi/lỗ {percent(side.performance.medianNetPct)} · MAE {percent(side.performance.medianMaePct)}
      <small>{side.performance.known}/{side.performance.sample} đo được lãi/lỗ · {side.performance.knownMae} đo được MAE{side.performance.lowerBoundMae ? ` · ${side.performance.lowerBoundMae} chỉ xác định được một phần MAE` : ''}</small>
    </td>
  </tr>;
}

function CohortReview({cohort, historical = false}: {cohort: SessionPlanCohort; historical?: boolean}) {
  return <>
    {historical && <p>{cohort.firstDay} → {cohort.lastDay} · {cohort.planIds.length} phiên lưu trước giờ mở có cùng rổ, cấu hình và phiên bản. Các đợt liên tiếp được gộp khi xác định được lịch và định danh setup.</p>}
    {cohort.status === 'missing-rest' && <p>Thiếu mã từ hạng 6 để đối chiếu.</p>}
    {cohort.status === 'no-comparable' && <p>Chưa có mã đối chứng cùng trạng thái, nhánh WATCH và dải thanh khoản.</p>}
    <div className="table-scroll"><table>
      <thead><tr><th>Hạng gốc</th><th>WATCH lên mua/thăm dò</th><th>BUY/PROBE mở trong vùng</th><th>Trung vị sau phí</th></tr></thead>
      <tbody><CohortSide name="Top 5" side={cohort.top}/><CohortSide name="Hạng 6+" side={cohort.rest}/></tbody>
    </table></div>
    {!historical && cohort.strata.some(group => !group.top || !group.rest) && <ul>
      {cohort.strata.filter(group => !group.top || !group.rest).map(group => <li key={`${group.priority}-${group.watchBranch}-${group.liquidityBand}`}>
        {priorityLabels[group.priority]}{group.watchBranch && ` · ${watchLabels[group.watchBranch]}`} · {SESSION_LIQUIDITY_BANDS[group.liquidityBand]} · top {group.top}, hạng 6+ {group.rest}.
      </li>)}
    </ul>}
  </>;
}

interface ReviewProps {
  plans: FrozenSessionPlan[];
  handoff: DeskSessionFocus | null;
  quotePlanId: string | null;
  historyStatus: string;
  mode: string;
  feeds: Record<string, Feed>;
  apiKey: string;
  runs: LedgerRun[];
  onOpen: (symbol: string) => void;
  onWatch: (plan: FrozenSessionPlan) => void;
}

type Download = {id: string; feeds: Record<string, Feed>; errors: Record<string, string>};

export function DeskSessionPlanReview({plans, handoff, quotePlanId, historyStatus, mode, feeds, apiKey, runs, onOpen, onWatch}: ReviewProps) {
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [download, setDownload] = useState<Download | null>(null);
  const [progress, setProgress] = useState('');
  const [busy, setBusy] = useState(false);
  const [showEpisodes, setShowEpisodes] = useState(false);
  const request = useRef<AbortController | null>(null);
  const handedPlan = plans.find(plan => plan.id === handoff?.planId);
  const plan = plans.find(plan => plan.id === pickedId) ?? handedPlan ?? plans[0];
  const planId = plan?.id;
  useEffect(() => { setPickedId(null); }, [handoff, mode]);
  useEffect(() => {
    setProgress('');
    setBusy(false);
    setShowEpisodes(false);
    return () => {
      request.current?.abort();
      request.current = null;
    };
  }, [planId, mode, apiKey]);
  const reviewFeeds = useMemo(() => {
    if (!download || download.id !== planId) return feeds;
    const next = {...feeds};
    for (const [symbol, fresh] of Object.entries(download.feeds)) {
      const current = next[symbol];
      if (!current || fresh.sessionDate >= current.sessionDate) next[symbol] = fresh;
    }
    return next;
  }, [download, feeds, planId]);
  const rows = useMemo(() => plan?.rows.map(row => ({row, result: reviewSessionPlan(plan, row, reviewFeeds, runs, plans)})) ?? [], [plan, reviewFeeds, runs, plans]);
  const calendar = useMemo(() => {
    const feed = reviewFeeds.VNINDEX;
    if (!feed || (mode === 'demo') !== /DEMO/i.test(feed.source)) return [];
    return closedDaily(feed.candles, feed.fetchedAt).map(bar => vnDateFromUnix(bar.time));
  }, [reviewFeeds, mode]);
  const cohort = useMemo(() => {
    if (!plan) return null;
    const bySymbol = new Map(rows.map(({row, result}) => [row.symbol, result]));
    return compareSessionPlanCohorts([plan], (_, row) => bySymbol.get(row.symbol)!, calendar).days[plan.id];
  }, [plan, rows, calendar]);
  const episodes = useMemo(() => {
    if (!plan || !showEpisodes) return null;
    const sameConfig = plans.filter(previous => previous.ruleVersion === plan.ruleVersion &&
      sameStrategy(previous.settingsKey,plan.settingsKey) && previous.scope.join(',') === plan.scope.join(','));
    return compareSessionPlanCohorts(sameConfig,
      (previous, row) => reviewSessionPlan(previous, row, reviewFeeds, runs, plans), calendar).groups[0] ?? null;
  }, [plan, plans, showEpisodes, reviewFeeds, runs, calendar]);
  const byDay = useMemo(() => {
    const days = new Map<string, FrozenSessionPlan[]>();
    for (const saved of plans) {
      const items = days.get(saved.day) ?? [];
      items.push(saved);
      days.set(saved.day, items);
    }
    return [...days.entries()];
  }, [plans]);
  const selected = rows.filter(({row}) => row.selected);
  const other = rows.filter(({row}) => !row.selected);
  const reloadPrices = async () => {
    if (!plan || !selected.length || mode !== 'live' || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setProgress('Đang tải giá D1…');
    try {
      const result = await fetchFeeds(selected.map(({row}) => row.symbol), 1000, apiKey, controller.signal, (done, total) => {
        if (request.current === controller) setProgress(`${done}/${total} chuỗi giá · gồm VNINDEX`);
      });
      if (request.current !== controller || controller.signal.aborted) return;
      setDownload({id: plan.id, feeds: result.series, errors: result.errors});
      setProgress(Object.keys(result.errors).length ? 'Đã tải một phần lịch sử.' : 'Đã tải lịch sử nguồn giá; xem độ phủ bên dưới.');
    } catch (error) {
      if (request.current === controller) setProgress(controller.signal.aborted ? 'Đã dừng tải giá.' : error instanceof Error ? error.message : String(error));
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  };

  return <section className="panel desk-panel desk-session-plan" aria-labelledby="desk-session-plan-title">
    <h3 id="desk-session-plan-title">Kế hoạch đã lưu</h3>
    <p>Mở lại quyết định tại lúc bàn giao. Hậu kiểm đếm phiên giao dịch đã đóng theo lịch VNINDEX và dùng giá D1 cùng phiên.</p>
    {mode === 'live' && handoff && !handoff.planId && <p className="amber-text">Bản bàn giao v1.75 ngày {handoff.session} chỉ lưu ngày và mã ({handoff.symbols.join(', ')}). Ticket, lý do và thứ hạng gốc không xác định.</p>}
    {mode === 'live' && handoff?.planId && !handedPlan && !historyStatus && <p className="amber-text">Không đọc được kế hoạch đã lưu của bản bàn giao ngày {handoff.session}. Có thể dùng danh sách mã để quan sát giá.</p>}
    {historyStatus && <p role="status">{historyStatus}</p>}
    {plan ? <>
      <div className="desk-controls">
        <label>Phiên và cấu hình đã lưu
          <select value={plan.id} onChange={event => setPickedId(event.target.value)}>
            {byDay.map(([day, items]) => <optgroup label={day} key={day}>
              {items.map(saved => <option key={saved.id} value={saved.id}>
                {day} · lưu {LOCAL_TIME.format(saved.recordedAt)} · rổ {saved.scope.length} mã · {saved.rows.filter(row => row.selected).length} mã bàn giao
              </option>)}
            </optgroup>)}
          </select>
        </label>
        <button type="button" className="button ghost" disabled={mode !== 'live' || !selected.length || busy} onClick={() => void reloadPrices()}>Tải giá D1 cho nhóm đã chọn</button>
        {busy && <button type="button" className="button ghost" onClick={() => request.current?.abort()}>Dừng tải</button>}
        {mode === 'live' && selected.length > 0 && <button type="button" className="button ghost" disabled={quotePlanId === plan.id} onClick={() => onWatch(plan)}>
          {quotePlanId === plan.id ? 'Đang theo dõi rổ kế hoạch này' : 'Theo dõi rổ kế hoạch này'}
        </button>}
      </div>
      {progress && <p role="status">{progress}</p>}
      {download?.id === plan.id && Object.entries(download.errors).map(([symbol, error]) => <p className="negative" key={symbol}>{symbol} · {error}</p>)}
      <p><b>Phiên {plan.day}</b> · ghi lúc {LOCAL_TIME.format(plan.recordedAt)} · {plan.mode === 'demo' ? 'Demo' : 'Dữ liệu thật'} · {plan.ruleVersion} · {selected.length} mã đã chọn trong {rows.length} mã có hạng.</p>
      {plan.phase === 'EARLY' && <p className="amber-text">Dữ liệu gốc chưa chốt. Dùng lượt quét sau phiên để lưu kế hoạch đủ điều kiện hậu kiểm.</p>}
      {plan.descriptive && <p className="amber-text">Bản xem lại lịch sử. Chỉ dùng để đọc lại bối cảnh và diễn biến giá.</p>}
      {!plan.descriptive && plan.phase === 'CLOSED' && (plan.captureTiming === 'AFTER_NEXT_OPEN' || cohort?.prospective === false) && <p className="amber-text">Kế hoạch được ghi sau giờ mở phiên kế. Tỷ lệ hậu kiểm chỉ dùng kế hoạch có trước giờ mở.</p>}
      <details className="desk-plan-meta">
        <summary>Rổ, cấu hình và chi phí gốc</summary>
        <p>{plan.scope.length} mã · {plan.scope.join(', ') || 'Rổ trống'}</p>
        {plan.relative && <p>Sức mạnh tương đối · phiên {plan.relative.asOf ?? 'chưa có'} · {plan.relative.count}/{plan.relative.requested} mã · lịch {plan.relative.calendarSource ?? 'chưa có'}</p>}
        <p>Chi phí giả lập đã lưu · mua {percent(plan.fees.buy * 100)} · bán {percent(plan.fees.sell * 100)} · gồm trượt giá, phí và thuế phía bán</p>
        <pre>{plan.settingsKey}</pre>
      </details>
      {selected.length > 0 && <SelectedCoverage rows={selected} prospective={cohort?.prospective === true}/>}
      {selected.length ? <ReviewRows rows={selected} onOpen={onOpen}/> : <p>Shortlist trống tại lúc bàn giao. Kế hoạch của phiên vẫn được giữ trong lịch sử.</p>}
      {other.length > 0 && <details className="desk-plan-meta">
        <summary>{other.length} mã có hạng ngoài danh sách đã chọn</summary>
        <ReviewRows rows={other} onOpen={onOpen}/>
      </details>}
      {cohort && <details className="desk-plan-meta">
        <summary>So top 5 và hạng 6+</summary>
        <p>So trên cùng phiên, theo trạng thái, nhánh WATCH và dải GTGD đã lưu. Tỷ lệ dùng những quan sát có đối chứng và đủ dữ liệu. D1 chạm vùng chỉ là giao nhau về giá. Lãi/lỗ giả lập dùng giá mở thỏa điều kiện, sau phí và theo quy tắc bán của hậu kiểm.</p>
        <CohortReview cohort={cohort}/>
        <button type="button" className="button ghost" aria-expanded={showEpisodes} onClick={() => setShowEpisodes(previous => !previous)}>{showEpisodes ? 'Ẩn' : 'Xem'} tổng hợp theo đợt setup</button>
        {showEpisodes && (episodes ? <CohortReview cohort={episodes} historical/> : <p>Chưa có đợt setup lưu trước giờ mở đủ điều kiện tổng hợp.</p>)}
      </details>}
    </> : !historyStatus && <p>Chưa có kế hoạch đã lưu ở chế độ {mode === 'demo' ? 'Demo' : 'dữ liệu thật'}. Dùng nút bàn giao trong Kế hoạch phiên tới để lưu phiên đầu tiên.</p>}
  </section>;
}
