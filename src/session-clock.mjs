// D1 availability convention, not an exchange holiday calendar.
const dayMs = 86_400_000;
const offset = 7 * 3_600_000;
export function sessionKey(clock) {
  const local = clock + offset;
  return Math.floor(local / dayMs) * 2 + Number(local % dayMs >= 16 * 3_600_000);
}

export function nextBoundary(clock) {
  const midnight = Math.floor((clock + offset) / dayMs) * dayMs - offset;
  const close = midnight + 16 * 3_600_000;
  return clock < close ? close : midnight + dayMs;
}

export function needsCloseRefresh(feed, now) {
  const close = Date.parse(feed.sessionDate + 'T16:00:00+07:00');
  return feed.fetchedAt < close && now >= close;
}
