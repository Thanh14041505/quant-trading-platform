import { isIsoDay } from '../hold/catalog.mjs';

export interface SectorParticipantRow {
  symbol: string;
  date: string;
  f: number | null;
  p: number | null;
}

export interface SectorParticipantStats {
  net: number | null;
  covered: number;
  latest: string | null;
}

export interface SectorParticipantFlows {
  scope: number;
  foreign: SectorParticipantStats;
  proprietary: SectorParticipantStats;
}

type Side = 'f' | 'p';
// Undefined is unobserved. Null is an unresolved conflict and stays invalid on reappearance.
type Observation = Partial<Record<Side, number | null>>;

function mergeValue(previous: number | null | undefined, value: number | null) {
  if (value === null || !Number.isFinite(value)) return previous;
  return previous === undefined || previous === value ? value : null;
}

function summarize(
  byDay: Map<string, Map<string, Observation>>,
  session: string | null,
  side: Side,
): SectorParticipantStats {
  let net = 0;
  let covered = 0;
  let latest: string | null = null;

  for (const [date, observations] of byDay) {
    for (const observation of observations.values()) {
      const value = observation[side];
      if (value == null) continue;
      if (latest === null || date > latest) latest = date;
      if (date === session) {
        net += value;
        covered++;
      }
    }
  }

  return { net: covered > 0 && Number.isFinite(net) ? net : null, covered, latest };
}

export function sectorParticipantFlows(
  rows: readonly SectorParticipantRow[],
  symbols: readonly string[],
  session: string | null,
): SectorParticipantFlows {
  const scope = new Set(symbols);
  const byDay = new Map<string, Map<string, Observation>>();

  if (session && isIsoDay(session)) {
    for (const row of rows) {
      if (!scope.has(row.symbol) || row.date > session || !isIsoDay(row.date)) continue;
      const observations = byDay.get(row.date) ?? new Map<string, Observation>();
      const previous = observations.get(row.symbol);
      observations.set(row.symbol, {
        f: mergeValue(previous?.f, row.f),
        p: mergeValue(previous?.p, row.p),
      });
      byDay.set(row.date, observations);
    }
  }

  return {
    scope: scope.size,
    foreign: summarize(byDay, session, 'f'),
    proprietary: summarize(byDay, session, 'p'),
  };
}
