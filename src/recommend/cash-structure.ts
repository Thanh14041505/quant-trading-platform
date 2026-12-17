import {holdRoom} from './range-plan';
import {defaults} from '../model';
import type { Feed } from '../model';
import type { Candle } from '../quant/types';
import { calendarLagDays, vnDateFromUnix as date } from '../quant/dates';
import { closedDaily } from '../money-flow/pack';
import { usableQuote, dividendRead } from '../hold/dividends.mjs';
import { incomeCoverage } from '../hold/income-coverage.mjs';
import { isIsoDay } from '../hold/catalog.mjs';

export interface CashSetup {
  symbol: string;
  price: number;
  length: number;
  position: number;
  position252: number;
  support: number;
  recovery: number;
  holding: boolean;
  yieldPct: number;
  cash: number;
  recurring: boolean;
  caution: string;
  coverage: string;
  ceiling: number;
  rr:number|null;
  entryCap:number|null;
  barrier:number|null;
  reasons: string[];
}
export type CashScreen = {
  day: string;
  scanned: number;
  total: number;
  rows: CashSetup[];
  missing: { symbol: string; reason: string }[];
};

const floor = (bars: Candle[]) => Math.min(...bars.map((b) => b.low));
function range(bars: Candle[]) {
  const low = floor(bars),
    high = Math.max(...bars.map((b) => b.high));
  if (!(high > low)) return;
  return { low, high, position: (100 * (bars.at(-1)!.close - low)) / (high - low) };
}

// Price structure uses adjusted OHLC. Only the current raw quote is a cash yield denominator.
export function structureAt(bars: Candle[], raw: number) {
  const length = [756, 504, 252].find((n) => bars.length >= n);
  if (!length || !(raw > 0 && Number.isFinite(raw))) return;
  const sample = bars.slice(-length);
  if (
    sample.some(
      (b, i) =>
        !(
          b.low > 0 &&
          b.low <= b.close &&
          b.close <= b.high &&
          Number.isFinite(b.high) &&
          date(b.time) &&
          (!i || date(b.time) > date(sample[i - 1].time))
        )
    )
  )
    return;
  const recent = range(sample.slice(-252)),
    long = range(sample);
  if (!recent || !long) return;
  const last = sample.at(-1)!;
  const factor = raw / last.close;
  const bottom = floor(sample.slice(-20));
  const ma = sample.slice(-20).reduce((total, b) => total + b.close, 0) / 20;
  // A support break or a suspended name must not become a buy just because the yield rises.
  return {
    length,
    position: long.position,
    position252: recent.position,
    support: bottom * factor,
    holding: bottom >= floor(sample.slice(-40, -20)) && last.close >= ma && last.volume > 0,
    recovery: ma * factor,
    priceLimit:
      Math.min(long.low + 0.35 * (long.high - long.low), recent.low + 0.35 * (recent.high - recent.low)) *
      factor
  };
}
export function cashScreen(
  symbols: string[],
  feeds: Record<string, Feed>,
  companies: Record<string, any>,
  packets: Record<string, any>,
  membership: Record<string, unknown>,
  clock = Date.now(),settings=defaults
): CashScreen {
  const bm = feeds.VNINDEX;
  const usable = (f: Feed | undefined) =>
    f &&
    f.fetchedAt > 0 &&
    f.fetchedAt <= clock &&
    !/demo/i.test(f.source) &&
    (!f.frequency || /^(?:D1?|1D)$/i.test(f.frequency))
      ? closedDaily(f.candles, f.fetchedAt)
      : [];
  const index = usable(bm);
  const day = date(index.at(-1)?.time ?? 0),
    today = date(clock / 1000);
  const list = [...new Set(symbols)];
  const result: CashScreen = { day, scanned: 0, total: list.length, rows: [], missing: [] };
  const lag = calendarLagDays(day, today);
  for (const symbol of list) {
    const packet = packets[symbol],
      b = companies[symbol],
      f = feeds[symbol];
    const miss = (reason: string) => result.missing.push({ symbol, reason });
    if (!day || lag < 0 || lag > 7 || bm?.priceBasis !== 'INDEX_RAW' || bm.sessionDate !== day) {
      miss('Quét lại VNINDEX đã chốt');
      continue;
    }
    if (
      !packet ||
      !Array.isArray(packet.rows) ||
      !packet.rows.every((r: unknown) => r && typeof r === 'object') ||
      !(packet.stamp > 0 && packet.stamp <= clock) ||
      !isIsoDay(packet.asOf) ||
      packet.asOf < day ||
      packet.asOf > date(packet.stamp / 1000)
    ) {
      miss('Cần quét cổ tức cho phiên này');
      continue;
    }
    result.scanned++;
    const quote = [packet.quote, b?.quote].find((q) => q?.date === day && usableQuote(q, day));
    if (!quote) {
      miss('Thiếu giá gốc cùng phiên hoặc không có quyền tiền mặt gần đây');
      continue;
    }
    const d = dividendRead(packet.rows, symbol, quote, day);
    const cash = Number(d.cash12) - Number(d.special12);
    if (!(cash > 0 && Number.isFinite(cash))) {
      miss('Thiếu cổ tức thường 12 tháng sau quy đổi');
      continue;
    }
    const bars = usable(f);
    if (
      f?.unit !== 'VND' ||
      f.priceBasis !== 'ADJUSTED_OHLC' ||
      f.sessionDate !== day ||
      date(bars.at(-1)?.time ?? 0) !== day
    ) {
      miss('Thiếu giá điều chỉnh cùng phiên');
      continue;
    }
    const frame = structureAt(bars, quote.price);
    if (!frame) {
      miss('Cần biên giá hợp lệ ít nhất 252 phiên');
      continue;
    }
    const { priceLimit, ...structure } = frame;
    const coverage = incomeCoverage(b, d, membership[symbol]);
    const yieldPct = (100 * cash) / quote.price;
    const reasons: string[] = [];
    if (frame.position > 35 || frame.position252 > 35) reasons.push('Trên vùng giá thấp');
    if (yieldPct < 5) reasons.push('Lợi suất dưới 5%');
    if (!d.recurring) reasons.push('Chưa đều 3 năm');
    if (!frame.holding) reasons.push('Chờ đáy 20 phiên giữ và giá lấy lại MA20');
    const caution = d.warnings.length
      ? 'Rà soát lịch quyền'
      : coverage.caution
        ? 'Kiểm tra nguồn trả'
        : yieldPct >= 10
          ? 'Lợi suất ≥10%, kiểm tra tính bền vững'
          : '';
    if (caution) reasons.push(caution);
    const scale=quote.price/bars.at(-1)!.close;
    const ceiling=Math.min(priceLimit,cash/.05);
    const room=holdRoom([frame.support/scale,ceiling/scale],f,settings,symbol).read;
    if(room.state!=='IN_RANGE')reasons.push(room.entry?'Chờ về vùng đủ R:R':'Thiếu dư địa đến cản gần');
    result.rows.push({
      rr:room.economics?.netRR??null,
      entryCap:room.entry?room.entry[1]*scale:null,
      barrier:room.resistance?room.resistance.price*scale:null,
      symbol,
      price: quote.price,
      ...structure,
      yieldPct,
      cash,
      recurring: d.recurring,
      caution,
      coverage: coverage.text,
      ceiling,
      reasons
    });
  }
  result.rows.sort(
    (a, b) => a.reasons.length - b.reasons.length || b.yieldPct - a.yieldPct || a.position - b.position
  );
  return result;
}
