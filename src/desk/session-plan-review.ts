import {sessionClose} from '../session-clock.mjs';
import {sameStrategy} from './settings-key';
import { validLongLevels } from '../execution';
import type { Feed } from '../model';
import { closedDaily } from '../money-flow/pack';
import { sessionIndex, vnDateFromUnix } from '../quant/dates';
import type { Candle } from '../quant/types';
import type { LedgerRun, Observation } from './engine';
import {
  canonicalSessionSettingsKey,
  type FrozenSessionPlan,
  type FrozenSessionPlanRow,
  type FrozenSessionTicket,
} from './session-plan';

export const SESSION_PLAN_HORIZON = 5;
// With D1, the first usable full exit session is the fourth, counting the entry session.
const MIN_SELL_OFFSET = 3;

type EntryState =
  | 'NO_TICKET' | 'INVALID_ORIGIN' | 'WAIT_SESSION' | 'LATE_CAPTURE' | 'EXPIRED'
  | 'MISSING_PRICES' | 'BASIS_CHANGED' | 'HALTED' | 'OPEN_ABOVE_CAP'
  | 'OPEN_BELOW_ZONE' | 'NOT_TRIGGERED' | 'OPEN_IN_ZONE';
type WatchState =
  | 'NOT_APPLICABLE' | 'LATE_CAPTURE' | 'PENDING' | 'MISSING_OBSERVATIONS'
  | 'NO_CONVERSION' | 'CONVERTED';
type TradeState =
  | 'NOT_ENTERED' | 'WAIT_HORIZON' | 'MISSING_PRICES' | 'HALTED'
  | 'TARGET' | 'STOP' | 'HORIZON' | 'EARLY_TOUCH' | 'AMBIGUOUS';

export interface PlanEntryReview {
  state: EntryState;
  label: string;
  day: string | null;
  open: number | null;
  overCap: number | null;
  touched: boolean | null;
  rawTouched: boolean | null;
  touchDays: string[];
}

export interface PlanWatchReview {
  state: WatchState;
  label: string;
  day: string | null;
  sessions: number | null;
  known: number;
  elapsed: number;
  horizon: number;
  source: 'FROZEN_PLAN' | 'SCANNER_LEDGER' | null;
  firstObservedTicket: {
    day: string;
    sessions: number | null;
    source: 'FROZEN_PLAN' | 'SCANNER_LEDGER';
    actionable: boolean;
  } | null;
}

export interface PlanTradeReview {
  state: TradeState;
  label: string;
  netPct: number | null;
  maePct: number | null;
  maeIsLowerBound: boolean;
  exitPrice: number | null;
  exitDay: string | null;
  heldSessions: number | null;
}

export interface SessionPlanReview {
  entry: PlanEntryReview;
  watch: PlanWatchReview;
  trade: PlanTradeReview;
}

type Calendar = Map<string, Candle>;
type TicketObservation = { formed:boolean; converted:boolean };
type ObservationResult = TicketObservation & { source:NonNullable<PlanWatchReview['source']> };

const entryBase = {day:null,open:null,overCap:null,touched:null,rawTouched:null,touchDays:[]};
const watchBase = {day:null,sessions:null,known:0,elapsed:0,horizon:SESSION_PLAN_HORIZON,source:null,firstObservedTicket:null};
const tradeBase = {netPct:null,maePct:null,maeIsLowerBound:false,exitPrice:null,exitDay:null,heldSessions:null};
const entry = (state:EntryState,label:string,extra:Partial<PlanEntryReview> = {}):PlanEntryReview => ({...entryBase,state,label,...extra});
const watch = (state:WatchState,label:string,extra:Partial<PlanWatchReview> = {}):PlanWatchReview => ({...watchBase,state,label,...extra});
const trade = (state:TradeState,label:string,extra:Partial<PlanTradeReview> = {}):PlanTradeReview => ({...tradeBase,state,label,...extra});
const modeOf = (source:string) => /DEMO/i.test(source) ? 'demo' : 'live';
const dayOf = (time:number) => Number.isFinite(time) && time > 0 && time < 8.64e12 - 25_200 ? vnDateFromUnix(time) : '';
const openAt = (day:string) => Date.parse(day + 'T09:00:00+07:00');
const closeAt = (day:string) => sessionClose(day);
const money = (value:number) => Math.round(value).toLocaleString('vi-VN') + ' đồng';
const samePrice = (a:number,b:number | null) => b != null && Number.isFinite(b) && b > 0 && Math.abs(a / b - 1) <= 1e-6;

/** Descriptive difference at the open, regardless of whether a fill was allowed. */
export function openingOverMax(open:number,cap:number):number | null {
  return Number.isFinite(open) && Number.isFinite(cap) && cap > 0 && open > cap ? open - cap : null;
}

function closedCalendar(feed:Feed | undefined,mode:FrozenSessionPlan['mode'],origin:string):Calendar | null {
  if (!feed || typeof feed.source !== 'string' || modeOf(feed.source) !== mode || !Number.isFinite(feed.fetchedAt)
      || (feed.frequency && !/^(?:D1?|1D)$/i.test(feed.frequency)) || !Array.isArray(feed.candles)) return null;
  const observedDay = dayOf(feed.fetchedAt / 1000);
  if (!observedDay) return null;
  const start = sessionIndex(feed.candles,origin);
  if (start < 0 || (start > 0 && dayOf(feed.candles[start - 1].time) >= origin)) return null;
  const relevant = feed.candles.slice(start,start + SESSION_PLAN_HORIZON + 2);
  const result:Calendar = new Map();
  let previous = '';
  for (const bar of closedDaily(relevant,feed.fetchedAt)) {
    const day = dayOf(bar.time);
    if (!day || day <= previous || day > observedDay) return null;
    result.set(day,bar);
    previous = day;
  }
  return result;
}

function validBar(bar:Candle | undefined):bar is Candle {
  return !!bar && [bar.open,bar.high,bar.low,bar.close,bar.volume].every(Number.isFinite)
    && bar.volume >= 0 && bar.low > 0
    && bar.low <= Math.min(bar.open,bar.close) && bar.high >= Math.max(bar.open,bar.close);
}

function validTicket(ticket:FrozenSessionTicket | null):ticket is FrozenSessionTicket {
  return !!ticket && Number.isFinite(ticket.maxBuyPrice)
    && ticket.state !== 'INVALIDATED' && ticket.state !== 'TARGET_PASSED'
    && validLongLevels(ticket.entryLow,ticket.entryHigh,ticket.stop,ticket.target,ticket.target2)
    && ticket.cap === Math.min(ticket.entryHigh,ticket.maxBuyPrice)
    && ticket.cap >= ticket.entryLow;
}

function ticketAlive(ticket:FrozenSessionTicket,day:string,step:number) {
  return (ticket.validFromSession == null || day >= ticket.validFromSession)
    && (ticket.validUntilSession == null || day <= ticket.validUntilSession)
    && (ticket.remainingBars == null || step <= ticket.remainingBars);
}

function touches(bar:Candle,low:number,high:number) {
  return Number.isFinite(low) && Number.isFinite(high) && low > 0 && low <= high
    && bar.volume > 0 && bar.low <= high && bar.high >= low;
}

function reviewEntry(
  plan:FrozenSessionPlan,row:FrozenSessionPlanRow,
  days:string[],feed:Feed | undefined,bars:Calendar | null,calendarKnown:boolean,
):PlanEntryReview {
  const day = days[0] ?? null;
  const ticket = row.ticket;
  const raw = ticket ?? row.rawTicket;
  const basis = {day};
  if (!validOrigin(plan,row)) {
    return entry('INVALID_ORIGIN','Kế hoạch gốc chưa có ảnh chụp giá cùng phiên đã chốt.',basis);
  }
  if (plan.descriptive) return entry('LATE_CAPTURE','Bản mô tả lịch sử nằm ngoài phép đo khớp ở open.',basis);
  if (plan.captureTiming === 'AFTER_NEXT_OPEN' || (day != null && plan.recordedAt >= openAt(day))) {
    return entry('LATE_CAPTURE','Kế hoạch được ghi khi phiên kế đã mở.',basis);
  }
  if (validTicket(ticket) && (ticket.remainingBars === 0 || (day != null && !ticketAlive(ticket,day,1)))) {
    return entry('EXPIRED','Ticket gốc không còn hiệu lực ở phiên kế.',basis);
  }
  if (!raw) return entry('NO_TICKET','Không có ticket gốc để giả lập khớp ở open.',basis);
  if (!calendarKnown) return entry('MISSING_PRICES','Chưa có lịch VNINDEX chứa phiên gốc.',basis);
  if (!day) return entry('WAIT_SESSION','Chờ phiên giao dịch kế chốt dữ liệu.',basis);
  if (feed && (feed.source !== row.source || modeOf(feed.source) !== plan.mode)) {
    return entry('BASIS_CHANGED','Nguồn giá hiện tại khác nguồn giá gốc.',basis);
  }
  const baseBar = bars?.get(plan.day);
  if (!validBar(baseBar)) return entry('MISSING_PRICES','Thiếu nến giá phiên gốc.',basis);
  if (!samePrice(baseBar.close,row.close)) return entry('BASIS_CHANGED','Giá đóng phiên gốc đã đổi cơ sở.',basis);
  const next = bars?.get(day);
  if (!validBar(next)) return entry('MISSING_PRICES','Thiếu nến D hợp lệ đúng phiên kế.',basis);
  if (next.volume === 0) return entry('HALTED','Phiên kế không ghi nhận giao dịch.',basis);

  const cap = raw.cap;
  const overCap = openingOverMax(next.open,cap);
  const rawTouched = touches(next,raw.entryLow,raw.entryHigh);
  const touched = raw.entryLow <= cap ? touches(next,raw.entryLow,cap) : null;
  const touchDays: string[] = [];
  for (const [index, date] of days.entries()) {
    if (!ticketAlive(raw,date,index + 1)) break;
    const bar = bars?.get(date);
    if (validBar(bar) && touches(bar,raw.entryLow,cap)) touchDays.push(date);
  }
  const facts = {...basis,open:next.open,overCap,touched,rawTouched,touchDays};
  const capLabel = overCap != null ? 'Mở vượt mua tối đa ' + money(overCap) : null;
  if (!validTicket(ticket)) {
    return entry('NO_TICKET',capLabel ? capLabel + ' · ticket gốc chưa đủ điều kiện.' : 'Ticket gốc chưa đủ điều kiện giả lập.',facts);
  }
  if (capLabel) return entry('OPEN_ABOVE_CAP',capLabel + '.',facts);
  if (next.open < ticket.entryLow) {
    return entry('OPEN_BELOW_ZONE',next.open <= ticket.stop ? 'Mở dưới vùng mua và chạm hoặc xuyên SL.' : 'Mở dưới vùng mua gốc.',facts);
  }
  // BUY/PROBE were decided on the frozen close. An allowed early PROBE can precede the full trigger.
  if (row.priority === 'WATCH' || (row.priority === 'BUY' && ticket.triggerOk !== true)) {
    return entry('NOT_TRIGGERED','Mở trong vùng nhưng kế hoạch chưa cho phép vào ở open.',facts);
  }
  return entry('OPEN_IN_ZONE','Mở trong vùng mua hợp lệ theo kế hoạch gốc.',facts);
}

function capturedAfterClose(day:string,fetchedAt:number | null,recordedAt:number) {
  return fetchedAt != null && Number.isFinite(fetchedAt) && Number.isFinite(recordedAt)
    && fetchedAt >= closeAt(day) && recordedAt >= fetchedAt;
}

function validOrigin(plan:FrozenSessionPlan,row:FrozenSessionPlanRow) {
  return plan.phase === 'CLOSED' && row.phase === 'CLOSED' && row.quoteSession === plan.day
    && modeOf(row.source) === plan.mode && capturedAfterClose(plan.day,row.fetchedAt,plan.recordedAt);
}

function freshObservation(day:string,fetchedAt:number | null,recordedAt:number,next?:string) {
  return capturedAfterClose(day,fetchedAt,recordedAt)
    && (next ? recordedAt < openAt(next) : dayOf(recordedAt / 1000) === day);
}

function sameScope(a:readonly string[],b:readonly string[]) {
  if (a.length !== b.length) return false;
  const scope = new Set(a);
  return scope.size === a.length && new Set(b).size === scope.size && b.every(symbol => scope.has(symbol));
}

function watchKey(row:FrozenSessionPlanRow) {
  return row.ticket?.key ?? row.rawTicket?.key ?? (row.episodeKey?.startsWith('CONFLUENCE-1:') ? row.episodeKey : null);
}

function closedPlanObservation(
  plan:FrozenSessionPlan,row:FrozenSessionPlanRow,other:FrozenSessionPlan,day:string,next?:string,
):TicketObservation | null {
  if (other.day !== day || other.mode !== plan.mode || other.ruleVersion !== plan.ruleVersion
      || !sameStrategy(other.settingsKey,plan.settingsKey) || other.phase !== 'CLOSED'
      || other.descriptive || other.captureTiming === 'AFTER_NEXT_OPEN' || !sameScope(other.scope,plan.scope)) return null;
  const observed = other.rows.find(item => item.symbol === row.symbol);
  if (!observed || observed.quoteSession !== day || observed.phase !== 'CLOSED' || observed.source !== row.source
      || !freshObservation(day,observed.fetchedAt,other.recordedAt,next)) return null;
  const key = watchKey(row);
  const formed = validTicket(observed.ticket) && observed.ticket.remainingBars !== 0
    && (key === null || observed.ticket.key === key);
  return {formed,converted:formed && (observed.priority === 'BUY' || observed.priority === 'PROBE')};
}

function ledgerTicket(observed:Observation) {
  const {entryLow,entryHigh,maxBuy,stop,target,frozen,decision,ticketState} = observed;
  return frozen && ['BUY_NOW','PROBE','WAIT_PRICE','WAIT_BREAKOUT','WAIT_CONFIRMATION'].includes(decision ?? '')
    && ticketState !== 'INVALIDATED' && ticketState !== 'TARGET_PASSED'
    && frozen.remaining !== 0 && entryLow != null && entryHigh != null && maxBuy != null && stop != null && target != null
    && Number.isFinite(maxBuy) && validLongLevels(entryLow,entryHigh,stop,target,null)
    && Math.min(entryHigh,maxBuy) >= entryLow ? frozen.key : null;
}

function closedLedgerObservation(
  plan:FrozenSessionPlan,row:FrozenSessionPlanRow,run:LedgerRun,day:string,next?:string,
):TicketObservation | null {
  if (run.phase !== 'CLOSED' || run.mode !== plan.mode || run.version !== plan.ledgerVersion
      || run.observedDate < day || (next ? run.observedDate > next : run.observedDate !== day)
      || run.partial || !sameScope(run.scope,plan.scope)
      || !sameStrategy(canonicalSessionSettingsKey(run.settings),plan.settingsKey)) return null;
  const observed = run.rows.find(item => item.symbol === row.symbol && item.session === day);
  if (!observed || observed.eligible !== true || observed.missing || observed.issue === 'DATA'
      || observed.source !== row.source || !Number.isFinite(observed.price) || observed.price <= 0
      || !freshObservation(day,observed.fetchedAt,run.observedAt,next)) return null;
  const key = watchKey(row), observedKey = observed.frozen?.recordedDate === run.observedDate ? ledgerTicket(observed) : null;
  const formed = observedKey !== null && (key === null || observedKey === key);
  return {formed,converted:formed && (observed.decision === 'BUY_NOW' || observed.decision === 'PROBE')};
}

function compareObservations(
  readings:(TicketObservation | null)[],source:ObservationResult['source'],
):{ present:boolean; value:ObservationResult | null } {
  const seen = readings.filter((value):value is TicketObservation => value !== null);
  const first = seen[0];
  return {
    present:!!first,
    value:first && seen.every(reading => reading.formed === first.formed && reading.converted === first.converted)
      ? {...first,source} : null,
  };
}

function watchObservation(
  plan:FrozenSessionPlan,row:FrozenSessionPlanRow,day:string,next:string | undefined,
  laterPlans:readonly FrozenSessionPlan[],runs:readonly LedgerRun[],
):ObservationResult | null {
  const snapshots = compareObservations(laterPlans.map(p => closedPlanObservation(plan,row,p,day,next)),'FROZEN_PLAN');
  if (snapshots.present) return snapshots.value;
  return compareObservations(runs.map(r => closedLedgerObservation(plan,row,r,day,next)),'SCANNER_LEDGER').value;
}

function reviewWatch(
  plan:FrozenSessionPlan,row:FrozenSessionPlanRow,calendar:string[],
  runs:readonly LedgerRun[],laterPlans:readonly FrozenSessionPlan[],calendarKnown:boolean,
):PlanWatchReview {
  if (row.priority !== 'WATCH') return watch('NOT_APPLICABLE','Theo dõi chuyển đổi chỉ áp dụng cho WATCH.');
  if (!validOrigin(plan,row)) {
    return watch('MISSING_OBSERVATIONS','Ảnh chụp WATCH gốc chưa khớp phiên giá đã chốt.');
  }
  if (plan.descriptive) return watch('LATE_CAPTURE','Bản mô tả lịch sử nằm ngoài phép đo chuyển đổi WATCH.');
  if (plan.captureTiming === 'AFTER_NEXT_OPEN' || (calendar[0] != null && plan.recordedAt >= openAt(calendar[0]))) {
    return watch('LATE_CAPTURE','Kế hoạch WATCH được ghi khi phiên kế đã mở.');
  }
  if (!calendarKnown) return watch('MISSING_OBSERVATIONS','Chưa có lịch VNINDEX chứa phiên gốc.');
  const observed = calendar.slice(0,SESSION_PLAN_HORIZON).map((day,index) =>
    watchObservation(plan,row,day,calendar[index + 1],laterPlans,runs));
  const formation = row.ticket ? -1 : observed.findIndex(observation => observation?.formed);
  const formationObservation = observed[formation];
  const sessionsTo = (index:number) => observed.slice(0,index).every(Boolean) ? index + 1 : null;
  const coverage = {known:observed.filter(Boolean).length,elapsed:observed.length,
    firstObservedTicket:formationObservation ? {
      day:calendar[formation],sessions:sessionsTo(formation),source:formationObservation.source,
      actionable:formationObservation.converted,
    } : null,
  };
  const conversion = observed.findIndex(observation => observation?.converted);
  if (conversion >= 0) {
    const day = calendar[conversion];
    const source = observed[conversion]!.source;
    const description = source === 'SCANNER_LEDGER' ? 'Nhật ký Scanner ghi nhận ticket mua/thăm dò' : 'Bản lưu sau phiên ghi nhận ticket mua/thăm dò';
    return watch('CONVERTED',description + (watchKey(row) ? ' cùng kế hoạch.' : ' cho mã này.'),{
      ...coverage,day,source,sessions:sessionsTo(conversion),
    });
  }
  if (coverage.elapsed < SESSION_PLAN_HORIZON) return watch('PENDING','Chưa tới hạn theo dõi 5 phiên.',coverage);
  if (coverage.known < SESSION_PLAN_HORIZON) return watch('MISSING_OBSERVATIONS','Thiếu bản ghi cùng điều kiện để kết luận trong 5 phiên.',coverage);
  return watch('NO_CONVERSION','Có đủ 5 phiên quan sát. Chưa thấy trạng thái mua hoặc thăm dò.',coverage);
}

function reviewTrade(
  plan:FrozenSessionPlan,row:FrozenSessionPlanRow,result:PlanEntryReview,days:string[],bars:Calendar | null,
):PlanTradeReview {
  const ticket = row.ticket, initialOpen = result.open;
  if (result.state !== 'OPEN_IN_ZONE' || !ticket || initialOpen == null) {
    return trade('NOT_ENTERED','Kịch bản vào ở open không phát sinh giao dịch.');
  }
  const opening = initialOpen;
  const {buy,sell} = plan.fees;
  if (![buy,sell].every(fee => Number.isFinite(fee) && fee >= 0 && fee < 1)) {
    return trade('MISSING_PRICES','Thiếu phí gốc hợp lệ để tính hiệu suất.');
  }
  let minimum = opening;
  function exit(state:'TARGET'|'STOP'|'HORIZON', label:string, day:string, raw:number, heldSessions:number, maeIsLowerBound = false) {
    return trade(state,label,{
      exitDay:day,exitPrice:raw,heldSessions,maeIsLowerBound,
      maePct:100 * (Math.min(minimum,raw) / opening - 1),
      netPct:100 * (raw * (1 - sell) / (opening * (1 + buy)) - 1),
    });
  }
  for (const [index,day] of days.entries()) {
    const bar = bars?.get(day);
    if (!validBar(bar)) return trade('MISSING_PRICES','Thiếu nến D trong thời gian giữ giả lập.');
    if (bar.volume === 0) {
      if (index === SESSION_PLAN_HORIZON - 1) return trade('HALTED','Phiên cuối kỳ không có giao dịch để giả lập thoát.');
      continue;
    }
    const stop = bar.low <= ticket.stop, target = bar.high >= ticket.target;
    if (index < MIN_SELL_OFFSET && (stop || target)) {
      return trade('EARLY_TOUCH','Đã chạm SL hoặc TP1 trước phiên đủ điều kiện bán theo D1.');
    }
    const held = index + 1;
    if (bar.open <= ticket.stop) return exit('STOP','Qua SL tại open.',day,bar.open,held);
    if (bar.open >= ticket.target) return exit('TARGET','Qua TP1 tại open.',day,bar.open,held);
    if (stop && target) return trade('AMBIGUOUS','Cùng nến D chạm SL và TP1, chưa biết thứ tự.');
    if (stop) return exit('STOP','Chạm SL trong phiên.',day,ticket.stop,held);
    // The exit bar low may have arrived after the intraday target. Only use its known open for MAE.
    if (target) {
      minimum = Math.min(minimum,bar.open);
      return exit('TARGET','Chạm TP1 trong phiên.',day,ticket.target,held,bar.low < minimum);
    }
    minimum = Math.min(minimum,bar.low);
    if (held === SESSION_PLAN_HORIZON) return exit('HORIZON','Tính tới giá đóng phiên thứ 5.',day,bar.close,held);
  }
  return trade('WAIT_HORIZON','Chờ đủ phiên để đo giao dịch giả lập.');
}

/** Review only the frozen ticket and observations that actually preceded the next market open. */
export function reviewSessionPlan(
  plan:FrozenSessionPlan,row:FrozenSessionPlanRow,feeds:Partial<Record<string,Feed>>,
  runs:readonly LedgerRun[] = [],laterPlans:readonly FrozenSessionPlan[] = [],
):SessionPlanReview {
  const index = closedCalendar(feeds.VNINDEX,plan.mode,plan.day);
  const calendarKnown = index?.has(plan.day) === true;
  const marketDays = calendarKnown && index ? [...index.keys()].filter(day => day > plan.day) : [];
  const days = marketDays.slice(0,SESSION_PLAN_HORIZON);
  const feed = feeds[row.symbol];
  const prices = closedCalendar(feed,plan.mode,plan.day);
  const evaluated = reviewEntry(plan,row,days,feed,prices,calendarKnown);
  return {
    entry:evaluated,
    watch:reviewWatch(plan,row,marketDays,runs,laterPlans,calendarKnown),
    trade:reviewTrade(plan,row,evaluated,days,prices),
  };
}
