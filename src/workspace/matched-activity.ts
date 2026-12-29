import {sessionClose} from '../session-clock.mjs';
import type {Feed} from '../model';

type ActivityRow = NonNullable<Feed['activity']>['rows'][number];
const MATCHED_SOURCE = 'VNDirect stock_prices';

function nonnegative(value: number | null): boolean {
  return value !== null && Number.isFinite(value) && value >= 0;
}

export function matchedRows(activity: Feed['activity'], days: readonly string[]): Map<string, ActivityRow | null> {
  const found = new Map<string, ActivityRow | null>();
  if (activity?.source !== MATCHED_SOURCE || !Array.isArray(activity.rows)
    || !Number.isFinite(activity.fetchedAt) || activity.fetchedAt < sessionClose(days.at(-1))) {
    return found;
  }
  const needed = new Set(days);
  for (const row of activity.rows) {
    if (needed.has(row.date)) found.set(row.date, found.has(row.date) ? null : row);
  }
  return found;
}

export function matchedMetric(row: ActivityRow | null | undefined, field: 'matchedValue' | 'matchedVolume'): number | null {
  if (!row) return null;
  const {matchedValue, matchedVolume} = row;
  if (nonnegative(matchedValue) && nonnegative(matchedVolume) && (matchedValue === 0) !== (matchedVolume === 0)) return null;
  const value = row[field];
  return nonnegative(value) ? value : null;
}
