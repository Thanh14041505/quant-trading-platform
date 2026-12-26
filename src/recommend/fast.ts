import {gapRisk} from '../alpha/gap-risk';
import {sizeShares} from '../risk-sizing';
import {bufferedStop,boardFor,estimate,limitsFor,meetsLimits,quoteForBudget,roundDown,roundUp} from '../entry-pricing';
import {fillPrice} from '../quant/fills';
// Independent, one-session entry mandate. Inputs are immutable CLOSED prefixes.
import type { Feed, Settings } from '../model';
import type { Candle } from '../quant/types';
import { closedDaily } from '../money-flow/pack';
import { vnDateFromUnix as day } from '../quant/dates';
import { dailyAtr, supportStop } from '../risk-levels';
import { confirmedHighTargets } from '../trade-structure';
import { liquidity20, liquidityFloor } from '../liquidity';
import { tradingCosts, longTradeEconomics } from '../trading-costs';
import { familyIsLead } from '../strategy-profile';
import { shortBaseRead } from '../short-base';
import { priceVolumeAt } from '../price-volume';
import { amihud20 } from '../overview/impact';
import { patternFrame } from './pattern-history';

const high = (c: Candle[]) => Math.max(...c.map((b) => b.high));
const low = (c: Candle[]) => Math.min(...c.map((b) => b.low));
const volume = (c: Candle[]) => c.reduce((s, b) => s + b.volume, 0) / c.length;
const avg = (c: Candle[]) => c.reduce((s, b) => s + b.close, 0) / c.length;
const pct = (a: number, b: number) => 100 * (a / b - 1);
const location = (b: Candle) => (b.high > b.low ? (b.close - b.low) / (b.high - b.low) : 0);
export const setups = {
  COIL: 'Nền co hẹp',
  SPRING: 'Rũ và lấy lại đáy',
  FLAG: 'Nghỉ sau phiên kéo',
  DOUBLE: 'Kiểm định đáy 2',
  PATTERN: 'Mẫu hình D1',
  BREAK: 'Vượt nền'
};
type Kind = keyof typeof setups;
type Setup = { kind: Kind; name: string; support: number; trigger: number; anchor: string; detail: string };
const stamp = (b: Candle) => day(b.time);
export const validBar = (b: Candle) =>
  b.time > 0 &&
  b.time < 8.64e12 &&
  [b.open, b.high, b.low, b.close, b.volume].every(Number.isFinite) &&
  b.low > 0 &&
  b.volume >= 0 &&
  b.high >= Math.max(b.open, b.close) &&
  b.low <= Math.min(b.open, b.close);

export function detectFast(c: Candle[], feed: Feed) {
  const b = c.at(-1)!;
  const result: Setup[] = [];
  const add = (
    kind: Kind,
    support: number,
    trigger: number,
    start: Candle,
    detail: string,
    name: string = setups[kind]
  ) => {
    if (support > 0 && support <= b.close && trigger > support)
      result.push({ kind, support, trigger, anchor: stamp(start), name, detail });
  };

  // The same fresh confirmation displayed in the pattern board, without a mandatory OB/divergence.
  const frame = patternFrame(feed, 'D'),
    patterns = frame.current;
  const confirmed = patterns.find(
    (p) => p.sign === 'tăng' && p.phase === 'CONFIRMED' && p.breakoutIndex === frame.bars.length - 1
  );
  if (confirmed)
    add('PATTERN', confirmed.stop, confirmed.level, b, 'Đã xác nhận bằng giá và khối lượng.', confirmed.name);
  // A sweep must recover an earlier floor. Keep the actual wick for risk.
  for (let age = 0; age <= 3; age++) {
    const i = c.length - 1 - age,
      x = c[i],
      base = c.slice(i - 15, i),
      floor = low(base),
      since = c.slice(i);
    if (
      x.low < floor * 0.995 &&
      x.close >= floor &&
      location(x) >= 0.55 &&
      low(since) >= x.low &&
      since.every((k) => k.close >= floor)
    ) {
      add('SPRING', x.low, x.high, x, 'Xuyên đáy 15 phiên rồi đóng lấy lại, đợi vượt đỉnh nến rũ.');
      break;
    }
  }
  // The pause is measured against the impulse, not against the depressed pre-impulse volume.
  for (let age = 1; age <= 6; age++) {
    const i = c.length - 1 - age,
      x = c[i],
      prior = c[i - 1],
      rest = c.slice(i + 1),
      rv = x.volume / volume(c.slice(i - 20, i));
    if (pct(x.close, prior.close) < 4 || rv < 1.3 || location(x) < 0.65 || x.close <= x.open) continue;
    if (
      b.close < x.close * 0.96 ||
      b.close > x.close * 1.03 ||
      low(rest) < prior.close * 0.995 ||
      rest.some((k) => k.close < prior.close) ||
      volume(rest) > 0.8 * x.volume ||
      high(rest) > x.close * 1.06
    )
      continue;
    add(
      'FLAG',
      low(rest),
      Math.max(x.high, high(rest)),
      x,
      'Kéo ' +
        pct(x.close, prior.close).toFixed(1) +
        '% · nghỉ ' +
        age +
        ' phiên, KL còn ' +
        Math.round((100 * volume(rest)) / x.volume) +
        '% phiên kéo.'
    );
    break;
  }
  // A second test is an early observation, not a confirmed W until the neckline breaks.
  const prior = c.slice(-35, -5);
  const first = low(prior),
    idx = prior.map((x) => x.low).lastIndexOf(first),
    recent = c.slice(-5),
    second = low(recent);
  const j = recent.map((x) => x.low).lastIndexOf(second),
    between = c.slice(c.length - 35 + idx + 1, c.length - 5 + j);
  if (
    idx >= 2 &&
    j >= 0 &&
    between.length >= 5 &&
    low(between) >= Math.min(first, second) &&
    Math.abs(pct(second, first)) <= 3 &&
    high(between) >= Math.max(first, second) * 1.04 &&
    b.close < high(between) &&
    b.close <= second * 1.065 &&
    b.close > recent[j].low * 1.01
  )
    add(
      'DOUBLE',
      Math.min(first, second),
      high(between),
      recent[j],
      'Hai đáy cách ' + (between.length + 1) + ' phiên, chưa vượt cổ.'
    );
  const short = shortBaseRead(c);
  const range = c.slice(-15),
    closes = range.map((k) => k.close),
    width = pct(Math.max(...closes), Math.min(...closes));
  const drying = volume(c.slice(-5)) <= 0.85 * volume(c.slice(-25, -5));
  if (
    width <= 6 &&
    pct(high(range), low(range)) <= 11 &&
    (drying || short.state === 'PREPARE') &&
    b.close >= low(range)
  )
    add(
      'COIL',
      low(range),
      high(range),
      range[0],
      'Biên đóng cửa 15 phiên ' +
        width.toFixed(1) +
        '%' +
        (drying ? ' · KL 5 phiên co lại.' : ' · nền ngắn giữ được.')
    );
  else if (short.state === 'PREPARE' && short.floor && short.ceiling)
    add('COIL', short.floor, short.ceiling, c.at(-short.days)!, short.days + ' phiên nén quanh MA9.');
  // A larger trend may resume from a short retest of a previous breakout.
  const base = c.slice(-16, -1);
  if (
    b.close > high(base) &&
    b.volume >= 1.3 * volume(c.slice(-21, -1)) &&
    location(b) >= 0.65 &&
    pct(high(base), low(base)) <= 14
  )
    add('BREAK', high(base), b.high, b, 'Vượt đỉnh 15 phiên với RVOL20 ≥ 1,3×. Chờ kiểm định nếu đã giãn.');
  return result;
}

// Target is the planned net exit, not an arbitrary distant swing. Solve at the worst fill.
export function fastBudget(
  support: number,
  resistance: number,
  atr: number,
  close: number,
  s: Settings,
  weak: boolean,
  symbol?: string, session?:string
) {
  const policy=limitsFor('FAST',s,boardFor(s,symbol,session));
  const baseStop=supportStop(support,atr);
  const stop=s.planMode==='CLASSIC'?baseStop:bufferedStop(baseStop,atr,close,policy,weak);
  const { buyFactor, sellFactor } = tradingCosts(s);
  const rr = Math.max(1, s.minRR),
    goal = 0.03;
  if (
    ![support, resistance, atr, close, stop, rr, buyFactor, sellFactor].every(
      (x) => Number.isFinite(x) && x > 0
    ) ||
    rr <= goal ||
    support > close ||
    resistance <= close
  )
    return null;
  if(s.planMode!=='CLASSIC'){
    const rules=policy,{board}=rules;
    const {slip,buyFeeRate,sellFeeRate}=tradingCosts(s);
    const proceeds=(v:number)=>fillPrice(v,'SELL',slip,board)*(1-sellFeeRate);
    const maxLoss=Math.min(goal/rules.rr,rules.maxLoss/100);
    const budget=Math.min(proceeds(stop)/(1-maxLoss),proceeds(roundDown(resistance,board))/(1+goal),
      (stop+atr*rules.maxAtr)*(1+buyFeeRate));
    const floor=roundUp(Math.max(support,s.minPrice),board);
    const cap=Math.min(quoteForBudget(budget,s,board),roundDown(close*1.01,board));
    if(cap<floor)return null;
    const buy=fillPrice(cap,'BUY',slip,board)*(1+buyFeeRate);
    const target=(net:number)=>roundUp(roundUp(buy*(1+net)/(1-sellFeeRate),board)/(1-slip),board);
    const tp=target(goal),lower=target(.02);
    const econ=estimate(cap,stop,tp,s,board),early=estimate(cap,stop,lower,s,board);
    if(!econ||!early||tp>resistance||!meetsLimits(econ,econ.fill,stop,atr,rules))return null;
    const shares=100*Math.floor(Math.min(s.capital*s.maxPosition/100/buy,
      s.capital*s.risk/100*(weak?.25:.5)/econ.risk)/100);
    return {board,floor,cap,stop,tp,lower,rr:econ.netRR,earlyRR:early.netRR,loss:econ.netLossPct,shares};
  }
  const byRisk = (stop * sellFactor) / buyFactor / (1 - goal / rr);
  const byRoom = resistance / Math.max(1 + s.minProfitPct / 100, ((1 + goal) * buyFactor) / sellFactor);
  const floor = Math.ceil(Math.max(support, s.minPrice));
  const cap = Math.floor(Math.min(byRisk, byRoom, close * 1.01));
  if (cap < floor) return null;
  const target = (net: number) => Math.ceil((cap * buyFactor * (1 + net)) / sellFactor);
  const tp = target(goal),
    lower = target(0.02);
  const econ = longTradeEconomics(cap, stop, tp, s),
    early = longTradeEconomics(cap, stop, lower, s);
  if (
    !econ ||
    !early ||
    tp > resistance ||
    tp < cap * (1 + s.minProfitPct / 100) ||
    econ.netRR < rr ||
    econ.netGainPct < 3
  )
    return null;
  const risk = cap * buyFactor - stop * sellFactor;
  const shares =
    100 *
    Math.floor(
      Math.min(
        (s.capital * s.maxPosition) / 100 / (cap * buyFactor),
        (((s.capital * s.risk) / 100) * (weak ? 0.25 : 0.5)) / risk
      ) / 100
    );
  return { board:undefined, floor, cap, stop, tp, lower, rr: econ.netRR, earlyRR: early.netRR, loss: econ.netLossPct, shares };
}
export const fastStates = {
  BUY: 'Canh mua',
  WEAK: 'Chờ thị trường',
  PRICE: 'Chờ giá lùi',
  WAIT: 'Chờ xác nhận',
  RISK: 'Thiếu biên',
  THIN: 'Thanh khoản thấp',
  LATE: 'Đã chạy',
  BLOCK: 'Bị chặn'
};
export type FastState = keyof typeof fastStates;

export function fastAt(feed: Feed, index: Candle[], regime: string, s: Settings, symbol?:string) {
  const c = feed.candles,
    b = c.at(-1),
    n = c.length;
  if (
    !b ||
    !validBar(b) ||
    n < 60 ||
    index.length < 201 ||
    !Number.isFinite(feed.fetchedAt) ||
    feed.fetchedAt <= 0 ||
    feed.fetchedAt >= 8.64e15 - 86400000 ||
    (feed.frequency && !/^(D1?|1D)$/i.test(feed.frequency)) ||
    /demo/i.test(feed.source) ||
    closedDaily(c, feed.fetchedAt).length !== n ||
    stamp(b) > day(feed.fetchedAt / 1000) ||
    index.slice(-60).some((x, i) => !validBar(x) || (i > 0 && stamp(x) <= stamp(index.at(i - 61)!))) ||
    feed.priceBasis !== 'ADJUSTED_OHLC' ||
    feed.unit !== 'VND' ||
    b.volume <= 0 ||
    feed.sessionDate !== stamp(b) ||
    c.slice(-60).some((x, i) => !validBar(x) || !x.volume || stamp(x) !== stamp(index.at(i - 60)!)) ||
    c.slice(-60).some((x, i) => i > 0 && x.time <= c[n - 61 + i].time)
  )
    return;
  const candidates = detectFast(c, feed);
  if (!candidates.length) return;
  const a = candidates[0],
    pv = priceVolumeAt(c),
    eff = pv.effort;
  const avgVol = volume(c.slice(-20));
  const { avgValue20, valueBasis } = liquidity20(feed, c, feed.fetchedAt);
  const impact = amihud20(c, feed);
  const fragile = !!(impact?.down && impact.up && impact.down > impact.up * 2 && !impact.concentrated);
  const relative = (t: number) =>
    pct(b.close, c.at(-1 - t)!.close) - pct(index.at(-1)!.close, index.at(-1 - t)!.close);
  const rs5 = relative(5),
    rs20 = relative(20);
  const atr = dailyAtr(c);
  if (!atr) return;
  const resistance = Math.min(
    ...confirmedHighTargets(c, atr)
      .filter((t) => t.major && t.value > b.close)
      .map((t) => t.value),
    ...candidates.map((x) => x.trigger).filter((t) => t > b.close)
  );
  const price = b.close,
    weak = regime === 'BEAR' || regime === 'STRONG_BEAR';
  // A short support can replace the remote structural floor only after two
  // distinct tests and an intervening bounce, both confirmed before today's close.
  const retests = c.slice(-8);
  const pivot = low(retests);
  const tests = retests.map((x, i) => ({ x, i })).filter(({ x }) => x.low <= pivot + atr * 0.25);
  const held =
    tests.length >= 2 &&
    tests.at(-1)!.i - tests[0].i >= 2 &&
    high(retests.slice(tests[0].i + 1, tests.at(-1)!.i)) >= pivot + atr &&
    pivot > a.support &&
    price >= pivot + atr * 0.25;
  const support = held ? pivot : a.support;
  const plan = fastBudget(support, resistance, atr, price, s, weak, symbol, day(b.time));
  if(plan&&s.alphaGap&&s.planMode!=='CLASSIC'){
    const board=boardFor(s,symbol,day(b.time));
    const gap=gapRisk(c,board,feed.fetchedAt);
    if(gap){
      const e=estimate(plan.cap,Math.min(plan.stop,plan.cap*(1-gap.p95)),plan.tp,s,board);
      if(e)plan.shares=Math.min(plan.shares,sizeShares({capital:s.capital,riskPct:s.risk,
        riskMultiplier:weak?.25:.5,maxPositionPct:s.maxPosition,unitLoss:e.risk,unitBuyCost:e.buy}));
    }
  }
  const change = pct(price, c.at(-2)!.close);
  const extended =
    change >= 4 || pct(price, c.at(-4)!.close) >= 8 || (pv.stretchAtr != null && pv.stretchAtr > 3);
  const confirmed =
    price >= c.at(-2)!.close &&
    price >= b.open &&
    location(b) >= 0.55 &&
    ((pv.rvol ?? 0) >= 0.8 || !!eff?.supportive || pv.tags.includes('DRY_HOLD')) &&
    rs5 > 0;
  const counter = price < avg(c.slice(-20)) && avg(c.slice(-20)) < avg(c.slice(-50));
  const reasons: string[] = [];
  const gates: FastState[] = [];
  const gate = (state: FastState, reason: string) => {
    gates.push(state);
    reasons.push(reason);
  };
  if (
    !['SIDEWAYS', 'BEAR', 'BULL', 'STRONG_BEAR', 'STRONG_BULL'].includes(regime) ||
    !familyIsLead(a.kind === 'SPRING' ? ['PRICE_VOLUME', 'WYCKOFF'] : ['PRICE_VOLUME'], s)
  )
    gate('BLOCK', 'Cần VNINDEX và họ chiến thuật phù hợp.');
  if (price < s.minPrice || feed.jumps?.some((d) => d >= stamp(c.at(-60)!) && d <= stamp(b)))
    gate('BLOCK', 'Kiểm tra giá tối thiểu và lịch điều chỉnh.');
  if (extended) gate('LATE', 'Đã tăng mạnh hoặc xa MA20, không mua đuổi.');
  if (!avgValue20 || avgValue20 < liquidityFloor('entry', s.minValue * 1e6) || avgVol < s.minVol)
    gate('THIN', 'Chưa đạt ngưỡng GTGD hoặc khối lượng 20 phiên.');
  if (pv.tags.includes('DOWN_SUPPLY') || eff?.caution || fragile)
    gate(
      'WAIT',
      fragile ? 'Amihud giảm hơn gấp đôi chiều tăng.' : 'Cung còn lớn hoặc nỗ lực chưa có kết quả.'
    );
  if (!confirmed)
    gate('WAIT', 'Cần RS5 dương và nến giữ giá, đóng ở ≥55% biên với cầu hoặc cạn cung xác nhận.');
  if (counter && !s.allowCountertrend) gate('WAIT', 'Chưa bật thăm dò ngược xu hướng.');
  if (!plan)
    gate(
      'RISK',
      Number.isFinite(resistance)
        ? 'Không đủ 3% ròng và R:R tới cản gần.'
        : 'Thiếu cản thực để kiểm tra dư địa.'
    );
  else if (plan.shares < 100 || !Number.isFinite(plan.shares)) gate('BLOCK', 'Không đủ ngân sách một lô.');
  else if (plan.cap < price * 0.97) gate('PRICE', 'Giá cách trần mua hơn 3%, chờ kiểm định lại.');
  if (weak) {
    if (rs20 <= 0 || !(eff?.supportive || pv.tags.includes('UP_PROGRESS')))
      gate('WAIT', 'Thị trường yếu cần thêm RS20 dương và lực cầu nhiều phiên.');
    gate('WEAK', 'VNINDEX yếu, theo dõi và chờ thị trường ổn định.');
  }
  const score =
    Number(confirmed) * 3 +
    Number(rs5 > 0) +
    Number(rs20 > 0) +
    Number(!!eff?.supportive) +
    Number(candidates.length > 1) -
    Number(fragile || eff?.caution);
  return {
    date: stamp(b),
    price,
    change,
    rs5,
    rs20,
    avgValue20,
    valueBasis,
    rvol: pv.rvol,
    effort: eff?.state,
    up: impact?.up,
    down: impact?.down,
    setup: a,
    candidates,
    support,
    held,
    stop: supportStop(support, atr),
    resistance: Number.isFinite(resistance) ? resistance : null,
    regime,
    plan,
    score,
    reasons,
    state: gates[0] ?? ('BUY' as FastState)
  };
}
export type FastRead = NonNullable<ReturnType<typeof fastAt>>;
