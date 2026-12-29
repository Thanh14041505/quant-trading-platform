import {sessionClose} from '../session-clock.mjs';
import {recordVariants} from './settings-key';
import {frozenCosts} from '../trading-costs';
import {version as appVersion} from '../../package.json';
import {validLongLevels} from '../execution';
import type {BuyGate, DecisionCode, Playbook} from '../execution';
import type {Analysis, Feed, Settings, Ticket} from '../model';
import {closedDaily} from '../money-flow/pack';
import {sessionIndex, vnDateFromUnix} from '../quant/dates';
import type {ShortRadarRead} from '../recommend/short-radar';
import {SESSION_FOCUS_LIMIT} from '../recommend/session-opportunities';
import type {SessionOpportunity, SessionPriority} from '../recommend/session-opportunities';
import type {StructureConfluenceRow} from '../recommend/structure-confluence';
import type {ScanRelativeReport, ScanRelativeRow} from '../workspace/scan-relative';
import {DESK_VERSION} from './engine';
import {freezeSetup} from './next-session';
import type {AttentionContext} from './attention-study';

const SCHEMA = 1;
const STORE = 'plans';
const DB = 'tplus-frozen-session-plans';
const SESSION_RULE = `SHORTLIST-1@${appVersion}`;

export const SESSION_PLAN_CHANGE_EVENT = 'tplus-frozen-session-plan-change';

export type CapturePhase = 'EARLY' | 'CLOSED';
export type CaptureTiming = 'BEFORE_NEXT_OPEN' | 'AFTER_NEXT_OPEN' | 'UNKNOWN';
export type WatchBranch = 'PREPARING' | 'HEATING' | 'WAIT_TICKET';

export interface FrozenSessionTicket {
  key: string | null;
  name: string | null;
  trigger: string | null;
  triggerOk: boolean | null;
  confirmationSession: string | null;
  /** Snapshot time of the observed confirmation, not trade execution time. */
  confirmationAt: number | null;
  entryLow: number;
  entryHigh: number;
  maxBuyPrice: number;
  cap: number;
  stop: number;
  target: number;
  target2: number | null;
  validFromSession: string | null;
  validUntilSession: string | null;
  remainingBars: number | null;
  invalidation: string;
  state: Ticket['state'];
  netRR: number | null;
  netRRNow: number | null;
  requiredRR: number | null;
  probeKind: Playbook['probeKind'] | null;
}

export interface FrozenSessionPlanRow {
  rank: number;
  selected: boolean;
  symbol: string;
  priority: Exclude<SessionPriority, 'REVIEW'>;
  watchBranch: WatchBranch | null;
  reason: string;
  setup: string | null;
  trigger: string | null;
  source: string;
  quoteSession: string | null;
  close: number | null;
  fetchedAt: number | null;
  phase: CapturePhase;
  scannerDecision: DecisionCode;
  scannerStatus: Analysis['row']['status'];
  scannerReason: string;
  gates: BuyGate[];
  relative: ScanRelativeRow | null;
  radar: ShortRadarRead | null;
  liquidity: number | null;
  liquidityBasis: 'MATCHED' | 'ESTIMATED' | null;
  signalSession: string | null;
  episodeKey: string | null;
  ticket: FrozenSessionTicket | null;
  rawTicket: FrozenSessionTicket | null;
  attention?:AttentionContext;
}

export interface FrozenSessionPlan {
  id: string;
  version: typeof SCHEMA;
  ruleVersion: string;
  ledgerVersion: string;
  day: string;
  mode: 'live' | 'demo';
  scope: string[];
  settingsKey: string;
  recordedAt: number;
  phase: CapturePhase;
  nextSession: string | null;
  captureTiming: CaptureTiming;
  descriptive: boolean;
  fees: {buy: number; sell: number};
  relative: Pick<ScanRelativeReport, 'asOf'|'requested'|'count'|'calendarSource'> | null;
  rows: FrozenSessionPlanRow[];
}

interface Identity {
  day: string;
  mode: FrozenSessionPlan['mode'];
  scope: readonly string[];
  settings: Settings;
}

interface CaptureInput extends Identity {
  /** Full ranking from the same calculation that produced the first five. */
  ordered: readonly SessionOpportunity[];
  selectedSymbols?: readonly string[];
  relative?: ScanRelativeReport;
  benchmark?: Feed;
  now?: number;
  descriptive?: boolean;
  attention?:ReadonlyMap<string,AttentionContext>;
}

const isStock = (symbol: string) => typeof symbol === 'string' && /^[A-Z][A-Z0-9]{1,7}$/.test(symbol)
  && !['VNINDEX', 'VN30'].includes(symbol);
const scopeOf = (scope: readonly string[]) => [...new Set(scope)].sort();
const finite = (value: number | null | undefined): number | null =>
  value != null && Number.isFinite(value) ? value : null;

function sessionDate(value: string | null | undefined): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null;
}

function dateAt(time: number): string | null {
  if (!Number.isFinite(time) || time <= 0 || time > 8.64e15 - 25_200_000) return null;
  return sessionDate(vnDateFromUnix(Math.floor(time / 1_000)));
}

export function canonicalSessionSettingsKey(settings: Settings): string {
  const rules = Object.keys(settings).filter(key => key !== 'watchlist' && key !== 'alphaTrend').sort() as (keyof Settings)[];
  return JSON.stringify(Object.fromEntries(rules.map(key => [key, settings[key]])));
}

function planKey(day: string, mode: FrozenSessionPlan['mode'], scope: readonly string[], settingsKey: string, ruleVersion: string) {
  return JSON.stringify([day, mode, scope, settingsKey, ruleVersion]);
}

export function sessionPlanId({day, mode, scope, settings}: Identity): string {
  return planKey(day, mode, scopeOf(scope), canonicalSessionSettingsKey(settings), SESSION_RULE);
}

function watchBranch(row: SessionOpportunity): WatchBranch | null {
  if (row.priority !== 'WATCH') return null;
  if (row.execution?.source==='STRUCTURE') return 'WAIT_TICKET';
  const state = row.radar?.state;
  return state === 'PREPARING' || state === 'HEATING' ? state : 'WAIT_TICKET';
}

function structureReference(row:StructureConfluenceRow, price:number):FrozenSessionTicket|null {
  const {entry,stop,target,cap}=row;
  if (!entry || stop==null || target==null || cap==null || !Number.isFinite(cap)
    || cap<entry[0] || !validLongLevels(entry[0],entry[1],stop,target,null)) return null;
  return {
    key:row.id,name:row.formation.name,trigger:row.trigger,triggerOk:row.triggerOk,
    confirmationSession:null,confirmationAt:null,
    entryLow:entry[0],entryHigh:entry[1],maxBuyPrice:cap,cap:Math.min(entry[1],cap),stop,target,target2:null,
    validFromSession:row.asOf,validUntilSession:null,remainingBars:null,
    invalidation:'Xem lại cấu trúc khi giá xuyên mốc vô hiệu.',state:price>entry[1]?'WAIT_RETEST':'WAIT_BREAKOUT',
    netRR:null,netRRNow:null,requiredRR:null,probeKind:null,
  };
}

function capturedTicket(a: Analysis, playbook: Playbook | undefined, quoteSession: string | null, closedQuote: boolean, structure?:StructureConfluenceRow): FrozenSessionTicket | null {
  const t = structure ? structure.ticket : a.ticket ?? playbook?.ticket;
  if (structure && !t) return structureReference(structure,a.row.price);
  if (!t || (t.pricing&&!t.pricing.zone) || ![t.low, t.high, t.maxBuyPrice, t.sl, t.tp1].every(Number.isFinite)) return null;
  const triggerOk = structure?.triggerOk ?? playbook?.triggerOk ?? null;
  const confirmed = closedQuote && triggerOk === true;
  return {
    key: t.planId ?? structure?.id ?? playbook?.id ?? a.primaryId ?? null,
    name: structure?.formation.name ?? playbook?.name ?? null, trigger: structure?.trigger ?? playbook?.trigger ?? null, triggerOk,
    confirmationSession: confirmed ? sessionDate(structure?.formation.triggerAt ?? playbook?.signalSession) ?? quoteSession : null,
    confirmationAt: confirmed ? a.feed.fetchedAt : null,
    entryLow: t.pricing?.zone?.low??t.low, entryHigh: t.pricing?.zone?.high??t.high, maxBuyPrice: t.maxBuyPrice,
    cap: Math.min(t.high, t.maxBuyPrice), stop: t.sl, target: t.tp1, target2: finite(t.tp2),
    validFromSession: sessionDate(t.planSession) ?? quoteSession, validUntilSession: sessionDate(t.validUntilSession),
    remainingBars: t.validForBars != null && Number.isFinite(t.validForBars)
      ? Math.max(0, t.validForBars - (finite(t.ageBars) ?? 0)) : null,
    invalidation: t.invalidation, state: t.state,
    netRR: finite(t.netRR), netRRNow: finite(t.netRRNow), requiredRR: finite(t.requiredRR),
    probeKind: structure ? null : playbook?.probeKind ?? null,
  };
}

function captureRow(row: SessionOpportunity, rank: number, selected: boolean, day: string, mode: FrozenSessionPlan['mode'], at: number): FrozenSessionPlanRow {
  const a = row.analysis, feed = a.feed, radar = row.radar;
  const last = feed.candles.at(-1);
  const quoteSession = sessionDate(feed.sessionDate);
  const fetchedDay = dateAt(feed.fetchedAt);
  const quoteMatches = last && quoteSession && dateAt(last.time * 1_000) === quoteSession
    && a.row.price === last.close && [last.open, last.high, last.low, last.close, last.volume].every(Number.isFinite)
    && last.low > 0 && last.low <= Math.min(last.open, last.close)
    && last.high >= Math.max(last.open, last.close) && last.volume >= 0
    && fetchedDay && fetchedDay >= quoteSession && feed.fetchedAt <= at
    && /DEMO/i.test(feed.source) === (mode === 'demo');
  const closedQuote = !!quoteMatches && !a.priceBasis?.provisional && closedDaily([last!], feed.fetchedAt).length === 1;
  const playbook = a.playbooks.find(p => p.id === a.primaryId);
  const selectsStructure = row.execution?.source==='STRUCTURE';
  const structure = selectsStructure && row.execution?.structure?.asOf===day ? row.execution.structure : undefined;
  const rawTicket = selectsStructure && !structure ? null : capturedTicket(a, playbook, quoteSession, closedQuote, structure);
  const eligible = closedQuote && quoteSession === day && (selectsStructure
    ? structure?.status==='READY' && row.priority==='BUY' && structure.triggerOk : !!freezeSetup(a, day));
  const ticket = eligible && rawTicket && validLongLevels(rawTicket.entryLow, rawTicket.entryHigh,
    rawTicket.stop, rawTicket.target, rawTicket.target2) ? rawTicket : null;

  const branch = watchBranch(row);
  const radarWatch = branch === 'PREPARING' || branch === 'HEATING';
  const eventSession = sessionDate(radarWatch ? radar?.eventDay : playbook?.signalSession);
  const baseSession = radarWatch && radar?.source === 'SHORT_BASE' && a.shortBase?.startTime
    ? dateAt(a.shortBase.startTime * 1_000) : null;
  const signalSession = structure ? sessionDate(structure.formation.triggerAt ?? structure.formation.knownAt)
    : baseSession ?? eventSession ?? sessionDate(a.ticket?.planSession);
  const episodeKey = structure?.id ?? (radarWatch ? null : a.ticket?.planId ?? null)
    ?? (signalSession ? JSON.stringify([radarWatch ? radar?.source : playbook?.id, signalSession]) : null);
  const currentRadar = radar?.asOf === day ? radar : undefined;
  const liquidity = finite(currentRadar?.avgValue20);
  return {
    rank, selected, symbol: a.row.symbol, priority: row.priority as FrozenSessionPlanRow['priority'],
    watchBranch: branch, reason: structure?.reason ?? (radarWatch ? radar?.reason ?? a.reason : a.reason),
    setup: structure?.formation.name ?? playbook?.name ?? null,
    trigger: structure?.trigger ?? (radarWatch ? radar?.next ?? null : playbook?.trigger ?? null),
    source: feed.source, quoteSession, close: finite(a.row.price), fetchedAt: finite(feed.fetchedAt),
    phase: closedQuote ? 'CLOSED' : 'EARLY', scannerDecision: a.decision, scannerStatus: a.row.status, scannerReason: a.reason,
    gates: structuredClone(row.execution?.gates ?? []), relative: row.relative ? structuredClone(row.relative) : null,
    radar: radar ? structuredClone(radar) : null, liquidity, liquidityBasis: liquidity != null ? currentRadar?.valueBasis ?? null : null,
    signalSession, episodeKey, ticket, rawTicket,
  };
}

export function captureSessionPlan(input: CaptureInput): FrozenSessionPlan {
  const {day, mode, benchmark, relative, ordered} = input;
  const recordedAt = input.now ?? Date.now(), today = dateAt(recordedAt), scope = scopeOf(input.scope);
  if (!sessionDate(day) || !today || day > today || !['live', 'demo'].includes(mode)
      || scope.length > 1_000 || !scope.every(isStock)) throw Error('Ngày, chế độ hoặc rổ bàn giao không hợp lệ.');
  const settingsKey = canonicalSessionSettingsKey(input.settings);
  const scopeSet = new Set(scope), seen = new Set<string>();
  const ranked = ordered.filter(row => {
    const symbol = row.analysis.row.symbol;
    if (!scopeSet.has(symbol) || seen.has(symbol) || row.priority === 'REVIEW') return false;
    seen.add(symbol);
    return true;
  });
  const focus = ranked.slice(0, SESSION_FOCUS_LIMIT).map(row => row.analysis.row.symbol);
  const selected = new Set(input.selectedSymbols ?? focus);
  if ([...selected].some(symbol => !focus.includes(symbol))) throw Error('Chỉ bàn giao mã trong top 5 của lượt này.');
  const rows = ranked.map((row, index) => {
    const symbol=row.analysis.row.symbol;
    const frozen=captureRow(row,index+1,selected.has(symbol),day,mode,recordedAt);
    const evidence=input.attention?.get(symbol);
    return evidence?.technical.asOf===day&&evidence.technical.observedAt<=recordedAt
      ? {...frozen,attention:structuredClone(evidence)} : frozen;
  });
  const closedDay = recordedAt >= sessionClose(day);
  const validBench = benchmark && /DEMO/i.test(benchmark.source) === (mode === 'demo')
    && dateAt(benchmark.fetchedAt) && benchmark.fetchedAt <= recordedAt;
  const atIndex = validBench ? sessionIndex(benchmark.candles, day) : -1;
  const benchmarkBar = atIndex >= 0 ? benchmark?.candles[atIndex] : undefined;
  const benchmarkClosed = !benchmarkBar || closedDaily([benchmarkBar], benchmark!.fetchedAt).length === 1;
  const phase = closedDay && benchmarkClosed && !rows.some(row => row.selected && row.phase === 'EARLY') ? 'CLOSED' : 'EARLY';
  const next = benchmarkBar && benchmark?.candles[atIndex + 1];
  const nextDay = next && dateAt(next.time * 1_000);
  const nextSession = nextDay && nextDay > day && nextDay <= dateAt(benchmark!.fetchedAt)! ? nextDay : null;
  const captureTiming = nextSession ? (recordedAt >= Date.parse(nextSession + 'T09:00:00+07:00')
    ? 'AFTER_NEXT_OPEN' : 'BEFORE_NEXT_OPEN') : today === day ? 'BEFORE_NEXT_OPEN' : 'UNKNOWN';
  const {buyFee, sellFee, sellTax, slippage} = input.settings;
  if (![buyFee, sellFee, sellTax, slippage].every(cost => Number.isFinite(cost) && cost >= 0)
      || sellFee + sellTax + slippage >= 100) throw Error('Cấu hình phí bàn giao không hợp lệ.');

  return {
    id: planKey(day, mode, scope, settingsKey, SESSION_RULE), version: SCHEMA, ruleVersion: SESSION_RULE,
    ledgerVersion: DESK_VERSION, day, mode, scope, settingsKey, recordedAt, phase, nextSession, captureTiming,
    descriptive: input.descriptive === true,
    fees: frozenCosts(input.settings),
    relative: relative ? {asOf: relative.asOf, requested: relative.requested, count: relative.count, calendarSource: relative.calendarSource} : null,
    rows,
  };
}

function open(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(DB, SCHEMA);
    let blocked = false;
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, {keyPath: 'id'});
    request.onsuccess = () => { if (blocked) request.result.close(); else resolve(request.result); };
    request.onerror = () => reject(request.error ?? Error('Không mở được kho bàn giao.'));
    request.onblocked = () => { blocked = true; reject(Error('Kho bàn giao đang bị khóa bởi tab khác.')); };
  });
}

function knownPlan(value: unknown): value is FrozenSessionPlan {
  if (typeof value !== 'object' || value === null) return false;
  const p = value as Partial<FrozenSessionPlan>;
  if (p.version !== SCHEMA || typeof p.id !== 'string' || !sessionDate(p.day)
      || (p.mode !== 'live' && p.mode !== 'demo') || typeof p.settingsKey !== 'string' || typeof p.ruleVersion !== 'string'
      || !Array.isArray(p.scope) || p.scope.length > 1_000 || !p.scope.every(isStock) || !dateAt(p.recordedAt ?? 0)
      || p.scope.some((symbol, i) => i > 0 && symbol <= p.scope![i - 1])
      || !['EARLY','CLOSED'].includes(p.phase ?? '') || !Array.isArray(p.rows) || !p.fees
      || ![p.fees.buy, p.fees.sell].every(cost => Number.isFinite(cost) && cost >= 0) || p.fees.sell >= 1
      || p.id !== planKey(p.day!, p.mode, p.scope, p.settingsKey, p.ruleVersion)) return false;
  const scope = new Set(p.scope), rows = new Set<string>();
  return p.rows.every((row, i) => {
    if (!row || row.rank !== i + 1 || !scope.has(row.symbol) || rows.has(row.symbol)
        || typeof row.selected !== 'boolean' || (row.selected && row.rank > SESSION_FOCUS_LIMIT)
        || !['BUY','PROBE','WATCH'].includes(row.priority)) return false;
    rows.add(row.symbol);
    return !row.ticket || (validLongLevels(row.ticket.entryLow, row.ticket.entryHigh,
      row.ticket.stop, row.ticket.target, row.ticket.target2) && Number.isFinite(row.ticket.cap)
      && row.ticket.cap >= row.ticket.entryLow && row.ticket.cap === Math.min(row.ticket.entryHigh, row.ticket.maxBuyPrice));
  });
}

let channel: BroadcastChannel | undefined;
function notifications(): BroadcastChannel | undefined {
  if (!channel && typeof window !== 'undefined' && typeof window.BroadcastChannel === 'function') {
    try {
      channel = new window.BroadcastChannel(SESSION_PLAN_CHANGE_EVENT);
      channel.onmessage = () => window.dispatchEvent(new Event(SESSION_PLAN_CHANGE_EVENT));
    } catch { /* Same-tab notification still works in constrained browsers. */ }
  }
  return channel;
}

export function subscribeSessionPlans(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  notifications();
  window.addEventListener(SESSION_PLAN_CHANGE_EVENT, listener);
  return () => window.removeEventListener(SESSION_PLAN_CHANGE_EVENT, listener);
}

/** A single write transaction preserves the first handoff across rescans and tabs. */
export async function saveSessionPlan(plan: FrozenSessionPlan, factory: IDBFactory = indexedDB): Promise<{plan: FrozenSessionPlan; inserted: boolean}> {
  if (!knownPlan(plan)) throw Error('Bản bàn giao không hợp lệ.');
  // Bản cũ có thể đã khóa kế hoạch dưới khóa có alphaTrend. Ghi mới vẫn
  // kiểm tra nguyên tử khóa chuẩn trong giao dịch để hai tab không ghi đè nhau.
  const prior=await loadSessionPlan(plan.id,factory);
  if(prior)return {plan:prior,inserted:false};
  const frozen = structuredClone(plan), db = await open(factory);
  try {
    const result = await new Promise<{plan: FrozenSessionPlan; inserted: boolean}>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite'), store = tx.objectStore(STORE);
      const get = store.get(frozen.id);
      let existing: FrozenSessionPlan | undefined;
      get.onsuccess = () => {
        if (get.result === undefined) store.add(frozen);
        else if (knownPlan(get.result)) existing = get.result;
        else tx.abort();
      };
      tx.oncomplete = () => resolve({plan: existing ?? frozen, inserted: !existing});
      tx.onabort = () => reject(tx.error ?? Error('Không lưu được bàn giao.'));
      tx.onerror = () => reject(tx.error ?? Error('Không lưu được bàn giao.'));
    });
    if (result.inserted && typeof window !== 'undefined') {
      window.dispatchEvent(new Event(SESSION_PLAN_CHANGE_EVENT));
      try { notifications()?.postMessage(SESSION_PLAN_CHANGE_EVENT); }
      catch { /* Notification failure cannot undo a committed handoff. */ }
    }
    return result;
  } finally {
    db.close();
  }
}

export async function loadSessionPlan(id: string, factory: IDBFactory = indexedDB): Promise<FrozenSessionPlan | null> {
  const db = await open(factory);
  try {
    return await new Promise((resolve, reject) => {
      const store=db.transaction(STORE).objectStore(STORE),ids=recordVariants(id,3,true);
      const check=(i:number)=>{
        const request=store.get(ids[i]);
        request.onsuccess=()=>{
          if(request.result===undefined&&i+1<ids.length)check(i+1);
          else resolve(knownPlan(request.result)?request.result:null);
        };
        request.onerror=()=>reject(request.error??Error('Không đọc được bàn giao.'));
      };
      check(0);
    });
  } finally {
    db.close();
  }
}

export async function listSessionPlans(mode?: FrozenSessionPlan['mode'], factory: IDBFactory = indexedDB): Promise<FrozenSessionPlan[]> {
  const db = await open(factory);
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction(STORE).objectStore(STORE).getAll();
      request.onsuccess = () => resolve(request.result.filter(knownPlan)
        .filter(plan => !mode || plan.mode === mode)
        .sort((a, b) => b.recordedAt - a.recordedAt || b.day.localeCompare(a.day) || a.id.localeCompare(b.id)));
      request.onerror = () => reject(request.error ?? Error('Không đọc được kho bàn giao.'));
    });
  } finally {
    db.close();
  }
}
