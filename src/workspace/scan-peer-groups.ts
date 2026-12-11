import type {Feed} from '../model';
import {
  scanRelativeInCalendar, type ScanRelativeHorizon, type ScanRelativePeriod, type ScanRelativeReport,
} from './scan-relative';

type PeerSector = {id:string; name:string};
export type ScanPeerMembership = Readonly<Record<string, PeerSector | null | undefined>>;
export interface ScanPeerComparison {
  read:ScanRelativeHorizon;
  peers:number;
}

export interface ScanPeerGroups {
  scope:readonly string[];
  groups:ReadonlyMap<string, {sector:PeerSector; symbols:readonly string[]}>;
  reportFor:(id:string)=>ScanRelativeReport|undefined;
}

export function scanPeerComparison(report:ScanRelativeReport|undefined,symbol:string,period:ScanRelativePeriod):ScanPeerComparison|null {
  const row=report?.rows[symbol];
  const read=row?.horizons[period];
  const peers=period===20 ? row?.horizons[20]?.peers : row?.peers;
  return read && peers && Number.isFinite(read.excessPp) ? {read,peers} : null;
}

/** Reuse one leave-one-out sector report per scan calendar across workspaces and filters. */
export function createScanPeerGroups(
  feeds:Record<string, Feed>, scope:readonly string[], scan:ScanRelativeReport, membership:ScanPeerMembership,
):ScanPeerGroups {
  const symbols=[...new Set(scope.map(symbol=>symbol.trim().toUpperCase()))]
    .filter(symbol=>symbol && symbol!=='VNINDEX' && symbol!=='VN30');
  const groups=new Map<string, {sector:PeerSector; symbols:string[]}>();
  for (const symbol of symbols) {
    const sector=membership[symbol];
    if (!sector) continue;
    const group=groups.get(sector.id);
    if (group) group.symbols.push(symbol);
    else groups.set(sector.id,{sector,symbols:[symbol]});
  }
  const reports=new Map<string, ScanRelativeReport>();
  function reportFor(id:string) {
    const group=groups.get(id);
    if (!group) return undefined;
    const stored=reports.get(id);
    if (stored) return stored;
    const report=scanRelativeInCalendar(feeds,group.symbols,scan);
    reports.set(id,report);
    return report;
  }
  return {scope:symbols,groups,reportFor};
}
