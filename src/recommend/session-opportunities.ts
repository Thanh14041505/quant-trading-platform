import type {DecisionRecord} from '../decision/record';
import type {Analysis} from '../model';
import {ticketEntry as sessionEntry} from '../execution';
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
  record?:DecisionRecord;
}

export {sessionEntry};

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

// Rearrange within a priority tier only. No change to trading permissions.
export function volumePriority(a:Analysis){
  const p=a.priceVolume,e=p?.effort;
  if(!e||p?.session!==a.feed.sessionDate||a.priceBasis?.provisional||
    a.feed.priceBasis==='UNVERIFIED'||a.feed.priceBasis==='RAW_OHLC')return 0;
  if(e.caution)return -1;
  if(e.mid==null||e.long==null||Math.max(e.mid,e.long)>=.75)return 0;
  return e.supportive?2:e.state==='PULLBACK'||e.state==='EMERGING'?1:0;
}

const priorityRank: Record<SessionPriority, number> = {BUY:0,PROBE:1,WATCH:2,REVIEW:3};
export function buildSessionOpportunities(
  analyses: readonly Analysis[],
  radars: ReadonlyMap<string,ShortRadarRead>,
  relatives: Readonly<Record<string,ScanRelativeRow>>,
  execution: ReadonlyMap<string,TplusExecution>,
  decisions?:ReadonlyMap<string,DecisionRecord>,
) {
  const bySymbol = new Map<string,SessionOpportunity>();
  for (const a of analyses) {
    const symbol = a.row.symbol;
    if (bySymbol.has(symbol)) continue;
    const radar = radars.get(symbol), relative = relatives[symbol], eligibility = execution.get(symbol);
    const record=decisions?.get(symbol);
    // Existing radar stays a research observation. It cannot turn an incomplete
    // or data-blocked decision into a next-session candidate.
    const priority=decisions?(!record||record.group==='DATA'?'REVIEW':
      record.finalStatus==='READY'?'BUY':record.finalStatus==='PROBE'?'PROBE':
      record.group==='PRICE'||record.group==='TRIGGER'?'WATCH':'REVIEW'):
      sessionPriority(a,radar,relative,eligibility);
    bySymbol.set(symbol,{analysis:a,radar,relative,execution:eligibility,record,priority});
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
    return priority || structuralPriority || volumePriority(b.analysis)-volumePriority(a.analysis) || radarAvailable || radar || (excessA===excessB ? 0 : excessB-excessA) ||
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
