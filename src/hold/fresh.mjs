/** Cơ bản (P/E, P/B) được phép cũ hơn phiên giá tối đa chừng này phiên. */
export const FUND_LAG_SESSIONS = 2;

/**
 * date có dùng được cho phiên day không: không ở tương lai và cách tối đa 2 phiên.
 * Đếm theo thứ Hai–thứ Sáu, không biết lịch nghỉ lễ nên quanh lễ sẽ chặt hơn thực tế.
 */
export function isFundFresh(date, day) {
  if (!date || !day || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date > day) return false;
  const cursor = new Date(date + 'T00:00:00Z');
  let lag = 0;
  while (cursor.toISOString().slice(0, 10) < day && lag <= FUND_LAG_SESSIONS) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (cursor.getUTCDay() % 6 !== 0) lag++;
  }
  return lag <= FUND_LAG_SESSIONS;
}
