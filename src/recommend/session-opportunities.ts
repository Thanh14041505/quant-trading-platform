import type {Analysis, Ticket} from '../model';
import {validLongLevels} from '../execution';
import type {ScanRelativeRow} from '../workspace/scan-relative';
import type {TplusExecution} from './engine';
import {isStructureWatch} from './engine';
import {compareShortRadar} from './short-radar';
import type {ShortRadarRead} from './short-radar';

export const SESSION_FOCUS_LIMIT = 5;
export type SessionPriority = 'BUY'|'PROBE'|'WATCH'|'REVIEW';
export interface SessionOpportunity {
  analysis: Analysis;
  radar?: ShortRadarRead;
  relative?: ScanRelativeRow;
  execution?: TplusExecution;
  priority: SessionPriority;
}

export function sessionEntry(ticket: Ticket | null) {
  if (!ticket || ticket.state==='INVALIDATED' || ticket.state==='TARGET_PASSED' ||
      !validLongLevels(ticket.low,ticket.high,ticket.sl,ticket.tp1,ticket.tp2)) return null;
  const high = Math.min(ticket.high,ticket.maxBuyPrice);
  return Number.isFinite(high) && high>=ticket.low ? {low:ticket.low,high} : null;
}

const watchDecisions = new Set(['WAIT_PRICE','WAIT_BREAKOUT','WAIT_CONFIRMATION']);
function sessionPriority(a: Analysis, radar?: ShortRadarRead, relative?: ScanRelativeRow, execution?: TplusExecution): SessionPriority {
  if (execution?.status==='READY') return 'BUY';
  if (execution?.status==='PROBE') return 'PROBE';
  if (execution?.source==='STRUCTURE' && isStructureWatch(execution.structure)) return 'WATCH';
  if (radar?.state==='PREPARING'||radar?.state==='HEATING') return 'WATCH';

  // A viable existing wait-plan can qualify independently of a momentum breakout.
  const supportedWait = watchDecisions.has(a.decision) && !execution?.excluded &&
    a.row.status==='OK' && !!sessionEntry(a.ticket) &&
    relative?.horizons[5].excessPp!=null && relative.horizons[5].excessPp>0 &&
    relative.horizons[10].excessPp>0;
  const radarAllowsWait = radar?.state==='NO_SETUP'||radar?.state==='UNCONFIRMED';
  return supportedWait&&radarAllowsWait ? 'WATCH' : 'REVIEW';
}

const priorityRank: Record<SessionPriority, number> = {BUY:0,PROBE:1,WATCH:2,REVIEW:3};
export function buildSessionOpportunities(
  analyses: readonly Analysis[],
  radars: ReadonlyMap<string,ShortRadarRead>,
  relatives: Readonly<Record<string,ScanRelativeRow>>,
  execution: ReadonlyMap<string,TplusExecution>,
) {
  const bySymbol = new Map<string,SessionOpportunity>();
  for (const a of analyses) {
    const symbol = a.row.symbol;
    if (bySymbol.has(symbol)) continue;
    const radar = radars.get(symbol), relative = relatives[symbol], eligibility = execution.get(symbol);
    bySymbol.set(symbol,{analysis:a,radar,relative,execution:eligibility,priority:sessionPriority(a,radar,relative,eligibility)});
  }
  const rows = [...bySymbol.values()];
  const sorted = rows.filter(row=>row.priority!=='REVIEW').sort((a,b)=>{
    const priority = priorityRank[a.priority]-priorityRank[b.priority];
    const aStructure = a.execution?.source==='STRUCTURE', bStructure = b.execution?.source==='STRUCTURE';
    const structuralPriority = a.priority==='WATCH' && b.priority==='WATCH' ? Number(bStructure)-Number(aStructure) : 0;
    const radarAvailable = Number(Boolean(b.radar))-Number(Boolean(a.radar));
    const radar = a.radar&&b.radar ? compareShortRadar(a.radar,b.radar) : 0;
    const excessA = a.relative?.horizons[5].excessPp ?? -Infinity;
    const excessB = b.relative?.horizons[5].excessPp ?? -Infinity;
    return priority || structuralPriority || radarAvailable || radar || (excessA===excessB ? 0 : excessB-excessA) ||
      a.analysis.row.symbol.localeCompare(b.analysis.row.symbol);
  });
  return {
    bySymbol, ranked:sorted, focus:sorted.slice(0,SESSION_FOCUS_LIMIT),
    buy:rows.filter(r=>r.priority==='BUY').length,
    probe:rows.filter(r=>r.priority==='PROBE').length,
    watch:rows.filter(r=>r.priority==='WATCH').length,
    extended:rows.filter(r=>r.radar?.state==='EXTENDED').length,
  };
}
