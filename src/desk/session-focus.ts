export const DESK_SESSION_FOCUS_EVENT = 'tplus-desk-session-focus-change';
export const DESK_SESSION_FOCUS_KEY = 'tplus.desk.session-focus';
export const DESK_SESSION_FOCUS_HASH = '#desk-watch';

export interface DeskSessionFocus {
  session: string;
  symbols: readonly string[];
  planId?: string;
}

function readFocus(value: unknown): DeskSessionFocus | null {
  if (!value || typeof value !== 'object') return null;
  const {session, symbols, planId} = value as Partial<DeskSessionFocus>;
  if (typeof session !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(session)) return null;
  const date = Date.parse(session + 'T00:00:00Z');
  if (!Number.isFinite(date) || new Date(date).toISOString().slice(0, 10) !== session) return null;
  if (planId!==undefined && (typeof planId!=='string' || !planId.trim())) return null;
  if (!Array.isArray(symbols) || (!planId && symbols.length===0) || symbols.length > 5) return null;
  const checked = [...symbols];
  if (!checked.every(s => typeof s === 'string' && /^[A-Z][A-Z0-9]{1,7}$/.test(s) && s !== 'VNINDEX' && s !== 'VN30') ||
      new Set(checked).size !== checked.length) return null;
  return {session, symbols: checked, ...(planId ? {planId} : {})};
}

export function saveDeskSessionFocus(focus: DeskSessionFocus): void {
  const valid = readFocus(focus);
  if (!valid) throw Error('Danh sách phiên cần ngày hợp lệ và tối đa 5 mã cổ phiếu khác nhau.');
  window.localStorage.setItem(DESK_SESSION_FOCUS_KEY, JSON.stringify(valid));
  window.dispatchEvent(new Event(DESK_SESSION_FOCUS_EVENT));
}

export function loadDeskSessionFocus(): DeskSessionFocus | null {
  try {
    return readFocus(JSON.parse(window.localStorage.getItem(DESK_SESSION_FOCUS_KEY) ?? 'null'));
  } catch {
    return null;
  }
}
