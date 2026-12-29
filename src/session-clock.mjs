// Mốc dùng nến D1 theo giờ Việt Nam. Nguồn vẫn phải trả đúng phiên.
export const CLOSE_HOUR_ICT = 15;
export const closeISO = day => `${day}T${CLOSE_HOUR_ICT}:00:00+07:00`;
export const sessionClose = day => Date.parse(closeISO(day));
const dayMs = 86_400_000;
const offset = 7 * 3_600_000;
export function sessionKey(clock) {
  const local = clock + offset;
  return Math.floor(local / dayMs) * 2 + Number(local % dayMs >= CLOSE_HOUR_ICT * 3_600_000);
}

export function nextBoundary(clock) {
  const midnight = Math.floor((clock + offset) / dayMs) * dayMs - offset;
  const close = midnight + CLOSE_HOUR_ICT * 3_600_000;
  return clock < close ? close : midnight + dayMs;
}

export function needsCloseRefresh(feed, now) {
  const close = sessionClose(feed.sessionDate);
  return feed.fetchedAt < close && now >= close;
}
