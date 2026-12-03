import {fullBuyGates} from '../execution';
import type {BuyGate, BuyGateId} from '../execution';
import type {Analysis, Feed, Settings, Ticket} from '../model';
import type {TplusExecution} from './engine';

export const GATE_LABELS: Record<BuyGateId, string> = {
  data: 'Dữ liệu / phiên', liquidity: 'Thanh khoản bình quân', priceFloor: 'Ngưỡng lọc giá',
  setup: 'Chưa có setup', policy: 'Bối cảnh / cấu hình', veto: 'Veto kỹ thuật',
  plan: 'Thiếu hoặc hết hạn ticket', price: 'Giá / vùng vào', volume: 'Volume xác nhận',
  confirmation: 'Tín hiệu xác nhận', reward: 'Dư địa tới TP1', rr: 'R:R sau phí',
  budget: 'Ngân sách lô', focus: 'Bộ lọc Focus',
};

interface BuyAuditRow {
  symbol: string;
  status: 'READY'|'PROBE'|'WAIT';
  date?: string;
  quote?: number;
  strategy?: string;
  trigger?: string;
  reason?: string;
  ticket?: Ticket | null;
  gates: BuyGate[];
  screened: boolean;
  setup: boolean;
  complete: boolean;
}

export interface BuyAuditInput {
  scope: readonly string[];
  analyses: readonly Analysis[];
  feeds: Record<string, Feed>;
  quoteErrors: Record<string, string>;
  analysisErrors: Record<string, string>;
  settings: Settings;
  scanIssue?: string;
  recommendation?: ReadonlyMap<string, TplusExecution>;
}

function readRow(symbol: string, a: Analysis | undefined, input: BuyAuditInput): BuyAuditRow {
  const {feeds, quoteErrors, analysisErrors, settings, recommendation} = input;
  if (!a) {
    const why = analysisErrors[symbol] || quoteErrors[symbol];
    const state = feeds[symbol] ? 'Có giá, chưa phân tích được.' : 'Chưa tải được giá của mã.';
    return {symbol, status:'WAIT', date:feeds[symbol]?.sessionDate,
      gates:[{id:'data',detail:why ? `${state} ${why}` : state}], screened:false, setup:false, complete:false};
  }

  const p = a.playbooks.find(p => p.id === a.primaryId && p.candidate);
  const report = recommendation?.get(symbol);
  const status = recommendation ? report?.status ?? 'WAIT' :
    a.decision === 'BUY_NOW' ? 'READY' : a.decision === 'PROBE' ? 'PROBE' : 'WAIT';
  const row = {symbol, status, date:a.feed.sessionDate, quote:a.row.price, strategy:p?.name, trigger:p?.trigger, ticket:a.ticket, reason:a.reason};
  const preflight = a.scanGates ?? [];
  const additional = report?.gates ?? [];
  // Coverage and setup counts refer to the same preflight scope as the current screen.
  const admissionBlocked = preflight.length > 0 || additional.some(gate => gate.id === 'data') ||
    !!report?.excluded;
  if (admissionBlocked) {
    return {...row, gates:dedupe([...preflight, ...additional]), screened:false, setup:false, complete:false};
  }
  if (status === 'READY') return {...row, gates:[], screened:true, setup:!!p, complete:true};
  if (!p) {
    const other = a.playbooks.some(plan => plan.candidate);
    const gate: BuyGate = other
      ? {id:'policy',detail:'Có setup ở họ tham khảo. Cấu hình chỉ xét họ chủ đạo.'}
      : {id:'setup',detail:'Chưa nhận diện setup theo các chiến thuật đang dùng.'};
    return {...row, gates:dedupe([gate, ...additional]), screened:true, setup:false, complete:false};
  }
  const {gates, complete} = fullBuyGates(p,a.row.price,settings);
  const all = dedupe([...gates, ...additional]);
  if (!all.length) all.push({id:'plan',detail:a.reason});
  return {...row, gates:all, screened:true, setup:true, complete};
}

function dedupe(gates: BuyGate[]) {
  return [...new Map(gates.map(gate => [`${gate.id}:${gate.detail}`,gate])).values()];
}

export function buildBuyAudit(input: BuyAuditInput) {
  const lookup = new Map(input.analyses.map(a => [a.row.symbol,a]));
  const rows = [...new Set(input.scope)].map(symbol => readRow(symbol,lookup.get(symbol),input));
  const blockers = new Map<BuyGateId,{id:BuyGateId; count:number; only:number}>();
  const reasons = new Map<string,{gate:BuyGate; count:number}>();
  for (const row of rows) {
    const kinds = new Set(row.gates.map(gate => gate.id));
    for (const id of kinds) {
      const stats = blockers.get(id) ?? {id,count:0,only:0};
      stats.count++;
      if (row.complete && kinds.size===1) stats.only++;
      blockers.set(id,stats);
    }
    for (const gate of row.gates) {
      const key = gate.id+':'+gate.detail;
      const reason = reasons.get(key) ?? {gate,count:0};
      reason.count++;
      reasons.set(key,reason);
    }
  }
  const benchmark = input.feeds.VNINDEX;
  return {
    rows,
    blockers:[...blockers.values()].sort((a,b) => b.count-a.count || b.only-a.only || a.id.localeCompare(b.id)),
    mostCommon:[...reasons.values()].filter(reason=>reason.count>1).sort((a,b)=>b.count-a.count).slice(0,3),
    analyzed:rows.filter(row => lookup.has(row.symbol)).length,
    screened:rows.filter(row => row.screened).length,
    setup:rows.filter(row => row.setup).length,
    ready:rows.filter(row => row.status==='READY').length,
    probe:rows.filter(row => row.status==='PROBE').length,
    benchmark:benchmark?.sessionDate ?? null,
    benchmarkError:input.quoteErrors.VNINDEX,
  };
}
