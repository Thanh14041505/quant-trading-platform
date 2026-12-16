import { flowState, change, mean, median, sum } from './market.mjs';

// No benchmark weights are inferred. Each comparison uses the same VNINDEX dates.
export function breadthAt({ quotes, benchmark, requested }, period = 1, offset = 0) {
  const index = benchmark.at(-1 - offset),
    start = benchmark.at(-1 - offset - period);
  if (!start || !index) return null;
  const move = change(index.close, start.close);
  const stocks = quotes.flatMap((q) => {
    const b = q.sessions.at(-1 - offset),
      a = q.sessions.at(-1 - offset - period);
    if (!a || !b || !(b.volume > 0 && Number.isFinite(b.volume))) return [];
    return [{ symbol: q.symbol, move: change(b.close, a.close), cash: b.close * b.volume }];
  });
  const n = stocks.length;
  if (n < Math.max(5, requested * 0.7)) return null;
  const rises = stocks.filter((q) => q.move > 0),
    falls = stocks.filter((q) => q.move < 0);
  const cash = (xs) => sum(xs.map((q) => q.cash));
  const active = cash(rises) + cash(falls);
  const equal = mean(stocks.map((s) => s.move)),
    mid = median(stocks.map((s) => s.move));
  const direction = Math.sign(move);
  const opposite = direction > 0 ? falls.length : rises.length;
  const gap = move - equal;
  const split = direction !== 0 && opposite > n / 2;
  const severe = split && opposite >= n * 0.6 && direction * gap >= 0.5;
  return {
    period,
    n,
    up: rises.length,
    down: falls.length,
    flat: n - rises.length - falls.length,
    mid,
    equal,
    move,
    gap,
    gainShare: active ? (100 * cash(rises)) / active : null,
    split,
    severe,
    label: split
      ? direction > 0
        ? 'Xanh vỏ đỏ lòng'
        : 'Đỏ vỏ xanh lòng'
      : direction === 0
        ? 'Chỉ số đi ngang'
        : (direction > 0 ? rises : falls).length > n / 2
          ? 'Đồng thuận'
          : 'Phân hóa'
  };
}

export const strategies = {
  'Thiếu mẫu': ['Chưa phân loại', 'Kiểm tra rổ và quét lại. Cần ít nhất 5 mã, phủ 70% và đủ GTGD 25 phiên.'],
  'Bán tháo': ['Phòng thủ', 'Tránh bắt đáy. Chờ số đáy mới giảm và phiên hồi có khối lượng xác nhận.'],
  'Áp lực phân phối': [
    'Bảo vệ vị thế',
    'Theo dõi gãy nền, giảm ưu tiên breakout. Chờ áp lực bán hạ và độ rộng phục hồi.'
  ],
  'Cạn thanh khoản': [
    'Theo dõi nền cạn cung',
    'Ưu tiên mã giữ đáy, nhạy tăng nhưng ít nhạy giảm. Chờ RVOL ≥ 1,3× và kiểm tra số phiên thoát.'
  ],
  'Dòng tiền chọn lọc': [
    'Kiểm định lại hỗ trợ',
    'So RS20 và GTGD ngành. Tránh đuổi chỉ số, chờ nhiều cổ phiếu cùng vượt nền.'
  ],
  'Dòng tiền bùng nổ': [
    'Vượt nền có xác nhận',
    'Nghiên cứu mã dẫn dắt vượt đỉnh 20 phiên với RVOL ≥ 1,3×. Xem lại nếu đóng dưới nền.'
  ],
  'Phục hồi diện rộng': [
    'Mua khi điều chỉnh về hỗ trợ',
    'Tìm đáy sau cao hơn và ngành vượt VNINDEX. Chờ kiểm định MA20 thành công.'
  ],
  'Cân bằng': [
    'Giao dịch theo vùng',
    'Ưu tiên hỗ trợ đã kiểm định, chờ GTGD và độ rộng cùng tăng trước khi nghiên cứu vượt nền.'
  ],
  'Cầu suy yếu': [
    'Theo dõi sức chống chịu',
    'Xem beta giảm và tỷ lệ vượt thị trường phiên đỏ. Chờ trung vị rổ và tỷ trọng tiền bên tăng phục hồi.'
  ]
};
export function classify(market, liquidity) {
  const one = breadthAt(market);
  const turnover = market.quotes
    .filter((q) => q.volume > 0 && Number.isFinite(q.volume))
    .map((q) => q.price * q.volume)
    .sort((a, b) => b - a);
  const top =
    turnover.length >= 10 && sum(turnover) > 0 ? (100 * sum(turnover.slice(0, 10))) / sum(turnover) : null;
  const state = one
    ? flowState(
        { ...one, count: one.n, upPct: (100 * one.up) / one.n, shares: [top], divergence: one.split },
        liquidity.ratio
      )
    : 'Thiếu mẫu';
  const recent = Array.from({ length: 5 }, (_, i) => breadthAt(market, 1, i)).filter(Boolean);
  const same = recent.filter((r) => r.split && r.label === one?.label);
  return {
    state,
    one,
    top,
    recent,
    repeat: same.length,
    periods: [one, breadthAt(market, 5), breadthAt(market, 20)]
  };
}
