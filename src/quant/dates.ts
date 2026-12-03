/** Mọi ngày phiên đều tính theo Asia/Ho_Chi_Minh — không dùng UTC ISO (dễ lùi 1 ngày). */

export const VN_TZ = "Asia/Ho_Chi_Minh";

const dateFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: VN_TZ, year: "numeric", month: "2-digit", day: "2-digit" });
// A scan repeatedly visits the same daily timestamps across symbols and rules.
const dateCache = new Map<number, string>();
export function vnDateFromUnix(unix: number): string {
  if (!Number.isFinite(unix) || unix <= 0) return "";
  const cached = dateCache.get(unix);
  if (cached !== undefined) return cached;
  const formatted = dateFormatter.format(new Date(unix * 1000));
  if (dateCache.size >= 8192) dateCache.clear();
  dateCache.set(unix, formatted);
  return formatted;
}

export function vnToday(): string {
  return vnDateFromUnix(Math.floor(Date.now() / 1000));
}

export function calendarLagDays(session: string, today = vnToday()): number {
  if (!session) return 999;
  const a = Date.parse(`${session}T00:00:00+07:00`);
  const b = Date.parse(`${today}T00:00:00+07:00`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 999;
  return Math.round((b - a) / 86_400_000);
}

/** Chuỗi nến cũ hơn 7 ngày lịch → reject, không mang đi phân tích. Tết dài hơn thì nới ở đây. */
export function isStaleSession(unix: number, maxLag = 7): boolean {
  const lag = calendarLagDays(vnDateFromUnix(unix));
  return lag > maxLag;
}

export function formatVnSession(unix: number | null | undefined): string {
  if (unix == null || !Number.isFinite(unix)) return "N/A";
  const iso = vnDateFromUnix(unix);
  if (!iso) return "N/A";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}


/** Exact VN session in sorted daily bars. Binary search avoids formatting every historical date. */
export function sessionIndex(c:ReadonlyArray<{time:number}>,date:string):number {
 const target=Math.floor(Date.parse(date)/86400000);if(!Number.isFinite(target))return -1;
 let low=0,high=c.length-1;while(low<=high){const mid=(low+high)>>>1,key=Math.floor((c[mid].time+7*3600)/86400);if(key===target)return mid;if(key<target)low=mid+1;else high=mid-1;}return -1;
}
