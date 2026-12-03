import {emaSeries, rollingMax, rollingMin, sma} from '../quant/math';
import type {FramePack, RuleSignal} from '../research';
import type {RuleContext} from './rules';

export const TECHNICAL_STATE_PRESETS = [
  {id:'KIJUN_NEAR', name:'Kijun D · test ±1%', note:'Đáy nến D nằm trong vùng ±1% quanh Kijun ngày.'},
  {id:'DG_ZONE_D', name:'Dao Găm D · bám vùng ±1%', note:'Close D hiện tại và ≥3/5 close D gần nhất nằm trong ±1% quanh cùng DG65 hoặc DG129 ngày.'},
  {id:'DG_ZONE_W', name:'Dao Găm W · bám vùng ±1%', note:'Close D hiện tại và ≥3/5 close D gần nhất nằm trong ±1% quanh cùng DG65 hoặc DG129 tuần đã đóng tại từng ngày.'},
  {id:'DG_ZONE_M', name:'Dao Găm M · bám vùng ±1%', note:'Close D hiện tại và ≥3/5 close D gần nhất nằm trong ±1% quanh cùng DG65 hoặc DG129 tháng đã đóng tại từng ngày.'},
  {id:'TENKAN_RISING_RIDE', name:'Tenkan D · bám đường đi lên', note:'Tenkan không giảm trong 5 nến D gần nhất và tăng so với đầu cửa sổ. Close hiện tại và ≥4/5 close bám Tenkan trong ±1%.'},
  {id:'MA9_ABOVE_MA20', name:'MA9 trên MA20', note:'SMA9 cao hơn SMA20 tại nến đang xét.'},
  {id:'MA_FAST_COIL', name:'MA9 và MA20 gần nhau', note:'Khoảng cách tuyệt đối giữa SMA9 và SMA20 ≤1% của SMA20, ở cả hai chiều.'},
  {id:'PRICE_ABOVE_MA200', name:'Giá trên MA200', note:'Giá đóng cửa cao hơn SMA200 cùng khung.'},
  {id:'MA_STACK', name:'MA9 > MA20 > MA50 > MA200', note:'Bốn SMA xếp theo thứ tự tăng từ dài hạn đến ngắn hạn.'},
  {id:'MA1000_TOUCH', name:'Chạm MA1000 D', note:'Biên nến D giao SMA1000. Cần ít nhất 1.000 nến ngày.'},
  {id:'MA2000_TOUCH', name:'Chạm MA2000 D', note:'Biên nến D giao SMA2000. Cần ít nhất 2.000 nến ngày.'},
  {id:'EMA_TREND', name:'EMA20 trên EMA50', note:'Close trên EMA20, EMA20 trên EMA50 và EMA20 tăng so với 5 nến trước. EMA khởi tạo bằng SMA.'},
  {id:'BB_SQUEEZE_LOW', name:'BB nén · vùng thấp', note:'BBWidth20 ×2σ thuộc 20% thấp nhất và ≤75% median của 120 nến trước. Close nằm trong 1/3 thấp của biên cao–thấp 120 nến trước.'},
  {id:'BB_SQUEEZE_HIGH', name:'BB nén · vùng cao', note:'BBWidth20 ×2σ thuộc 20% thấp nhất và ≤75% median của 120 nến trước. Close nằm trong 1/3 cao của biên cao–thấp 120 nến trước.'},
] as const;

export type TechnicalStateId = typeof TECHNICAL_STATE_PRESETS[number]['id'];
const stateIds = new Set<string>(TECHNICAL_STATE_PRESETS.map(preset => preset.id));
export function isTechnicalState(id: string): id is TechnicalStateId {
  return stateIds.has(id);
}

export const TECHNICAL_STATE_D_ONLY = new Set<TechnicalStateId>([
  'KIJUN_NEAR', 'DG_ZONE_D', 'DG_ZONE_W', 'DG_ZONE_M', 'TENKAN_RISING_RIDE', 'MA1000_TOUCH', 'MA2000_TOUCH',
]);

const proximity = .01;
const value = (n: number) => n.toFixed(0) + ' VNĐ';
const pct = (n: number) => (n * 100).toFixed(2) + '%';
const near = (price: number, line: number) => price >= line * (1 - proximity) && price <= line * (1 + proximity);

function state(buy: boolean, reason: string, anchor: number | null = null): RuleSignal {
  return {ready:true, buy, sell:false, anchor, stop:null, reason};
}

function missing(reason: string): RuleSignal {
  return {ready:false, buy:false, sell:false, anchor:null, stop:null, reason};
}

function daggers(ctx: RuleContext, i: number, frame: 'D' | 'W' | 'M'): RuleSignal {
  const pack = frame === 'D' ? ctx.d : frame === 'W' ? ctx.w : ctx.m;
  const indices = frame === 'D' ? null : frame === 'W' ? ctx.wIndex : ctx.mIndex;
  const recent = ctx.daily.slice(i - 4, i + 1);
  if (i < 4 || recent.length < 5) return missing('Cần 5 nến D đã đóng để quan sát vùng Dao Găm.');

  const lines = ([['DG65', pack.dg65], ['DG129', pack.dg129]] as const).flatMap(([label, series]) => {
    const samples = recent.map((_, offset) => series[indices ? indices[i - 4 + offset] : i - 4 + offset]);
    if (samples.some(line => line == null)) return [];
    const anchor = samples.at(-1)!;
    const close = recent.at(-1)!.close;
    const count = recent.filter((bar, offset) => near(bar.close, samples[offset]!)).length;
    const distance = close / anchor - 1;
    return [{label, anchor, count, distance, matched:count >= 3 && near(close, anchor)}];
  });
  const best = lines.sort((a,b) => Number(b.matched) - Number(a.matched) || b.count - a.count || Math.abs(a.distance) - Math.abs(b.distance))[0];
  if (!best) return missing(`Cần ít nhất 65 nến ${frame} đã khả dụng và 5 quan sát D có cùng đường DG.`);
  return state(best.matched, `${best.label} ${frame}${frame === 'D' ? '' : ' đã đóng'} ${value(best.anchor)} · Close D cách đường ${pct(best.distance)} · ${best.count}/5 close trong ±1%.`, best.anchor);
}

const ema50 = new WeakMap<FramePack, ReturnType<typeof emaSeries>>();
function exponentialTrend(pack: FramePack, j: number): RuleSignal {
  let series = ema50.get(pack);
  if (!series) {
    series = emaSeries(pack.features.close, 50);
    ema50.set(pack, series);
  }
  const fast = pack.features.ema20[j], slow = series[j], old = pack.features.ema20[j - 5];
  if (fast == null || slow == null || old == null) return missing('Cần 50 nến đã đóng để so EMA20 và EMA50.');
  const close = pack.candles[j].close;
  return state(close > fast && fast > slow && fast > old,
    `EMA20 ${value(fast)} · EMA50 ${value(slow)} · EMA20 đổi ${pct(fast / old - 1)} trong 5 nến · Close cách EMA20 ${pct(close / fast - 1)}.`, fast);
}

function squeezeLocation(pack: FramePack, j: number, lower: boolean): RuleSignal {
  const {bbWidth,bbMid,high,low} = pack.features;
  const width = bbWidth[j], prior = bbWidth.slice(j - 120, j);
  if (width == null || prior.length < 120 || prior.some(w => w == null)) return missing('Cần BBWidth hiện tại và 120 giá trị BBWidth trước đó.');
  const floor = rollingMin(low,120,j-1)!, ceiling = rollingMax(high,120,j-1)!;
  if (ceiling <= floor) return missing('Biên giá 120 nến trước chưa đủ độ rộng để xác định vị trí.');

  const median = [...prior].sort((a,b) => a! - b!)[60]!;
  const percentile = prior.filter(w => w! <= width).length / prior.length;
  const location = (pack.candles[j].close - floor) / (ceiling - floor);
  const squeeze = percentile <= .2 && width <= .75 * median;
  const inZone = lower ? location >= 0 && location <= 1/3 : location >= 2/3 && location <= 1;
  return state(squeeze && inZone, `BBWidth ${pct(width)} · Percentile ${pct(percentile)} · 75% median ${pct(.75 * median)} · Close ở ${pct(location)} biên ${value(floor)}–${value(ceiling)} của 120 nến trước.`, bbMid[j]);
}

/** State match only. No order, no synthetic breakout, and no use of an incomplete higher frame. */
export function technicalPriceState(ctx: RuleContext, i: number, id: TechnicalStateId, frame: 'D' | 'W'): RuleSignal {
  if (frame === 'W' && TECHNICAL_STATE_D_ONLY.has(id)) return missing('Bộ lọc này dùng nến D.');
  const pack = frame === 'D' ? ctx.d : ctx.w;
  const j = frame === 'D' ? i : ctx.wIndex[i];
  const bar = pack.candles[j];
  if (!bar) return missing(`Cần dữ liệu ${frame} đã đóng.`);
  const ma9 = pack.ma[9][j], ma20 = pack.ma[20][j], ma50 = pack.ma[50][j], ma200 = pack.ma[200][j];

  switch (id) {
    case 'KIJUN_NEAR': {
      const line = pack.kijun[j];
      return line == null ? missing('Chưa có đủ nến để tính Kijun D.') : state(near(bar.low,line),
        `Kijun D ${value(line)} · Đáy nến cách đường ${pct(bar.low / line - 1)} · Giới hạn ±1%.`, line);
    }
    case 'DG_ZONE_D': return daggers(ctx,i,'D');
    case 'DG_ZONE_W': return daggers(ctx,i,'W');
    case 'DG_ZONE_M': return daggers(ctx,i,'M');
    case 'TENKAN_RISING_RIDE': {
      const bars = pack.candles.slice(j-4,j+1), lines = pack.tenkan.slice(j-4,j+1);
      if (j < 4 || lines.length !== 5 || lines.some(line => line == null)) return missing('Cần 5 cặp close và Tenkan D liên tiếp.');
      const line = lines[4]!, count = bars.filter((c,k) => near(c.close,lines[k]!)).length;
      const rising = line > lines[0]! && lines.slice(1).every((v,k) => v! >= lines[k]!);
      return state(rising && count >= 4 && near(bar.close,line),
        `Tenkan D ${value(line)} · ${rising ? 'Tăng trong cửa sổ 5 nến' : 'Chưa tăng đều trong cửa sổ 5 nến'} · ${count}/5 close trong ±1%.`, line);
    }
    case 'MA9_ABOVE_MA20':
    case 'MA_FAST_COIL': {
      if (ma9 == null || ma20 == null) return missing('Cần 20 nến để tính đủ MA9 và MA20.');
      const distance = ma9 / ma20 - 1;
      return state(id === 'MA9_ABOVE_MA20' ? ma9 > ma20 : near(ma9,ma20),
        `MA9 ${value(ma9)} · MA20 ${value(ma20)} · Khoảng cách ${pct(distance)} của MA20.`, ma20);
    }
    case 'PRICE_ABOVE_MA200':
      return ma200 == null ? missing('Cần 200 nến để tính MA200.') : state(bar.close > ma200,
        `MA200 ${value(ma200)} · Close cách MA200 ${pct(bar.close / ma200 - 1)}.`, ma200);
    case 'MA_STACK':
      return ma9 == null || ma20 == null || ma50 == null || ma200 == null ? missing('Cần 200 nến để so đủ bốn đường MA.') : state(ma9 > ma20 && ma20 > ma50 && ma50 > ma200,
        `MA9 ${value(ma9)} · MA20 ${value(ma20)} · MA50 ${value(ma50)} · MA200 ${value(ma200)}.`, ma20);
    case 'MA1000_TOUCH':
    case 'MA2000_TOUCH': {
      const period = id === 'MA1000_TOUCH' ? 1000 : 2000;
      const line = sma(pack.features.close,period,j);
      return line == null ? missing(`Cần ${period} nến D để tính MA${period}.`) : state(bar.low <= line && bar.high >= line,
        `MA${period} D ${value(line)} · Biên nến ${value(bar.low)}–${value(bar.high)}.`, line);
    }
    case 'EMA_TREND': return exponentialTrend(pack,j);
    case 'BB_SQUEEZE_LOW': return squeezeLocation(pack,j,true);
    case 'BB_SQUEEZE_HIGH': return squeezeLocation(pack,j,false);
  }
}
