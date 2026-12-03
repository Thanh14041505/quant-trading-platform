import type { Candle } from "./types";
import { hashSymbol } from "./math";

/** Walk giả lập có cấu trúc VN (gap cuối tuần, biên ATR ~2%) — chỉ chạy khi người dùng chọn Demo. */
export function demoSeries(symbol: string, bars = 320, now = Date.now()): Candle[] {
  const seed = hashSymbol(symbol);
  let price = 12_000 + (seed % 80_000);
  if (symbol === "VNINDEX") price = 1_200;
  const basePrice=price;
  const isIndex = symbol === "VNINDEX" || symbol === "VN30";
  const out: Candle[] = [];
  const days: number[] = [];
  let cursor = Math.floor(now / 86400000) * 86400;
  while (days.length < bars) {
    const day = new Date(cursor * 1000).getUTCDay();
    if (day !== 0 && day !== 6) days.push(cursor);
    cursor -= 86400;
  }
  days.reverse();
  let t = days[0]!;
  let i = 0;
  for (const day of days) {
    t = day;
    const d = new Date(t * 1000);
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6) {
      const open = price;
      const close = Math.max(1000, basePrice * (1 + .18*Math.sin((i+seed)*.035) + .07*Math.sin((i+seed)*.11) + .00008*i));
      const high = Math.max(open, close) * (1 + 0.008 + ((seed >> 3) & 3) * 0.002);
      const low = Math.min(open, close) * (1 - 0.008);
      const volume = isIndex ? 0 : 400_000 + (seed % 5_000_000) + i * 137;
      out.push({
        time: t,
        open: isIndex ? open : Math.round(open),
        high: isIndex ? high : Math.round(high),
        low: isIndex ? low : Math.round(low),
        close: isIndex ? close : Math.round(close),
        volume,
      });
      price = close;
      i++;
    }
    t += 86400;
  }
  return out;
}

