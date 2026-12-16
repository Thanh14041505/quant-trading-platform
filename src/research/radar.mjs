import { mean, change, sum, sensitivity } from './market.mjs';
function drawdown(bars) {
  let peak = 0,
    depth = 0,
    age = 0;
  for (const bar of bars) {
    if (bar.close >= peak) {
      peak = bar.close;
      age = 0;
    } else age++;
    depth = Math.min(depth, change(bar.close, peak));
  }
  return { depth, age };
}
export function resistance(row, index) {
  const { bars, returns } = row;
  if (bars.length < 61 || index.length < 61 || !row.volume) return null;
  const market = index.slice(-61);
  const days = market
    .slice(1)
    .map((b, i) => ({ x: change(b.close, market[i].close), y: returns.at(i - 60) }));
  const red = days.filter((d) => d.x < 0),
    green = days.filter((d) => d.x > 0);
  const capture = (ds) => (ds.length >= 5 ? (100 * sum(ds.map((d) => d.y))) / sum(ds.map((d) => d.x)) : null);
  const mx = mean(red.map((d) => d.x)),
    my = mean(red.map((d) => d.y));
  const variance = sum(red.map((d) => (d.x - mx) ** 2));
  const beta = red.length >= 5 && variance ? sum(red.map((d) => (d.x - mx) * (d.y - my))) / variance : null;
  const rates = red.length >= 5 ? (100 * red.filter((d) => d.y > d.x).length) / red.length : null;
  const sixty = drawdown(bars.slice(-60)),
    long = bars.length >= 120 ? drawdown(bars.slice(-120)) : null;
  const range = (xs) => change(Math.max(...xs.map((b) => b.high)), Math.min(...xs.map((b) => b.low)));
  const c = bars.slice(-61);
  const tr = c.slice(1).map((b, i) => Math.max(b.high, c[i].close) - Math.min(b.low, c[i].close));
  const recent = c.slice(-20),
    prior = c.slice(-40, -20);
  const ratio = (a, b) => (b > 0 ? a / b : null);
  const width = ratio(range(recent), range(prior));
  const atr = ratio(mean(tr.slice(-14)), mean(tr));
  const volume = (xs) => mean(xs.map((b) => b.volume));
  const quiet = ratio(volume(recent), volume(prior));
  const side = (sign) => volume(recent.filter((b, i) => Math.sign(returns.at(i - 20)) === sign));
  const sell = side(-1),
    buy = side(1);
  const high = Math.max(...c.slice(-21, -1).map((b) => b.high));
  const gap = change(high, row.price);
  const rs = (n) =>
    change(row.price, c.at(-1 - n).close) - change(market.at(-1).close, market.at(-1 - n).close);
  const down = (i) =>
    sensitivity(
      returns.slice(-20 - i, returns.length - i),
      row.values.slice(-20 - i, row.values.length - i),
      20
    ).d;
  const checks = [
    ['Biên 20 co ≥20%', width != null && width <= 0.8],
    ['ATR14 dưới ATR60', atr != null && atr < 1],
    ['KL 20 co ≥20%', quiet != null && quiet <= 0.8],
    ['KL giảm thấp hơn tăng', sell != null && buy != null && sell < buy],
    ['Giữ MA20', row.price >= mean(recent.map((b) => b.close))],
    ['Giảm ít nhạy hơn', down(0) != null && down(20) != null && down(0) < down(20)],
    ['RS20 và RS60 dương', rs(20) > 0 && rs(60) > 0],
    ['Cách đỉnh ≤3%', gap >= 0 && gap <= 3]
  ];
  const hits = checks.filter((x) => x[1]).length;
  const tight = checks[0][1] && checks[2][1] && checks[4][1] && hits >= 5;
  return {
    symbol: row.symbol,
    checks,
    hits,
    high,
    gap,
    width,
    quiet,
    rates,
    beta,
    red: red.length,
    up: capture(green),
    down: capture(red),
    sixty,
    long,
    label: gap < 0 ? 'Đã vượt đỉnh' : tight && gap <= 3 ? 'Sát kích hoạt' : tight ? 'Cạn cung' : 'Theo dõi',
    tight: tight && gap >= 0
  };
}
export function extremes(rows, index, requested, mood) {
  const valid = rows.filter((r) => r.bars.length >= 56 && r.volume > 0);
  if (valid.length < Math.max(5, 0.7 * requested) || index.length < 56) return null;
  const fraction = (offset, period) =>
    100 *
    mean(
      valid.map((r) => {
        const c = r.bars.slice(0, r.bars.length - offset);
        return Number(c.at(-1).close > mean(c.slice(-period).map((b) => b.close)));
      })
    );
  const breadth = fraction(0, 50),
    delta = breadth - fraction(5, 50);
  const count = (offset, high) =>
    sum(
      valid.map((r) => {
        const c = r.bars.slice(0, r.bars.length - offset);
        const prev = c.slice(-21, -1);
        return Number(
          high
            ? c.at(-1).high > Math.max(...prev.map((b) => b.high))
            : c.at(-1).low < Math.min(...prev.map((b) => b.low))
        );
      })
    );
  const low = count(0, false),
    high = count(0, true);
  const c = index.at(-1),
    p = index.at(-2),
    five = change(c.close, index.at(-6).close);
  const big = c.volume > 1.5 * mean(index.slice(-21, -1).map((b) => b.volume));
  const confirm = change(c.close, p.close) >= 1.5 && c.volume > p.volume && p.volume > 0;
  const floor = Math.min(...index.slice(-21, -1).map((b) => b.low)),
    ceiling = Math.max(...index.slice(-21, -1).map((b) => b.high));
  const bottom = [
    ['Sợ hãi dưới 20', mood != null && mood < 20],
    ['Trên MA50 dưới 15%', breadth < 15],
    ['Bán mạnh, KL >1,5×', big && change(c.close, p.close) < -2],
    ['Chỉ số giảm, độ rộng tăng 5 phiên', five < 0 && delta > 0],
    ['Đáy mới giảm', low < count(5, false)],
    ['Test đáy ít cung', c.low <= floor * 1.02 && c.close >= floor && c.volume > 0 && c.volume < p.volume],
    ['Độ rộng MA20 vượt MA50', fraction(0, 20) > breadth],
    ['Tăng ≥1,5%, KL cao hơn', confirm]
  ];
  const top = [
    ['Tham lam từ 76', mood >= 76],
    ['Trên MA50 vượt 85%', breadth > 85],
    ['Tăng hụt ở đỉnh', c.high >= ceiling && c.close < ceiling],
    ['Chỉ số tăng, độ rộng giảm 5 phiên', five > 0 && delta < 0],
    ['Đỉnh mới giảm', high < count(5, true)],
    ['Phân phối KL lớn', big && c.close < p.close],
    ['MA20 thu hẹp', fraction(0, 20) < breadth],
    ['Giảm ≥1,5%, KL cao hơn', change(c.close, p.close) <= -1.5 && p.volume > 0 && c.volume > p.volume]
  ];
  return {
    bottom,
    top,
    floor,
    ceiling,
    low,
    high,
    n: valid.length,
    delta,
    breadth,
    stage:
      top[5][1] && delta < 0
        ? 'Áp lực phân phối'
        : bottom[2][1]
          ? 'Bán tháo'
          : confirm && delta > 0 && breadth >= 50
            ? 'Xu hướng hồi có xác nhận'
            : confirm && delta > 0
              ? 'Phục hồi bước đầu'
              : bottom[5][1]
                ? 'Kiểm định đáy'
                : bottom[4][1] && delta > 0 && breadth < 40
                  ? 'Áp lực cung giảm'
                  : top[3][1] && top[4][1]
                    ? 'Cảnh báo tạo đỉnh'
                    : 'Chưa rõ điểm ngoặt'
  };
}
