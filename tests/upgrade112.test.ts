import test from 'node:test';
import assert from 'node:assert/strict';
import { flowState } from '../src/research/market.mjs';
import { breadthAt, classify, strategies } from '../src/research/regime.mjs';
import { allocation, VN30 } from '../src/research/capital.mjs';
import { cashScreen, structureAt } from '../src/recommend/cash-structure';

function sample(index: number, moves: number[]) {
  const series = (move: number) =>
    Array.from({ length: 21 }, (_, i) => ({ close: 100 + i * move, volume: 1000 }));
  return {
    benchmark: series(index),
    requested: moves.length,
    quotes: moves.map((v, i) => ({
      symbol: String(i),
      sessions: series(v),
      volume: 1000,
      price: 100 + 20 * v
    }))
  };
}
test('opposing breadth survives a positive mean, checks both directions and excludes undersized samples', () => {
  const m = sample(1, [-1, -1, -1, 1, 6]);
  m.quotes.at(-1)!.sessions.at(-1)!.close = 240;
  const x = breadthAt(m)!;
  assert.ok(x.equal! > 0);
  assert.equal(x.label, 'Xanh vỏ đỏ lòng');
  const y = classify(sample(-1, [1, 1, 1, -1, 0]), { ratio: 1 });
  assert.equal(y.one?.label, 'Đỏ vỏ xanh lòng');
  assert.equal(y.one?.severe, true);
  assert.equal(y.repeat, 5);
  assert.equal(y.periods[2]?.up, 3);
  assert.equal(breadthAt(sample(1, [-1, -1, 0, 0, 1]))?.split, false);
  assert.equal(breadthAt({ ...m, requested: 8 }), null);
  m.quotes[0].sessions.at(-1)!.volume = 0;
  assert.equal(breadthAt(m), null);
});
test('liquidity regime prioritizes heavy selling and never treats all high turnover as demand', () => {
  const state = (
    ratio: number,
    mid: number,
    gainShare: number,
    upPct: number,
    top = 40,
    divergence = false
  ) => flowState({ mid, gainShare, count: 50, shares: [top], upPct, divergence }, ratio);
  assert.equal(state(1.2, -3, 10, 8, 80, true), 'Bán tháo');
  assert.equal(state(1.3, -1, 40, 30), 'Áp lực phân phối');
  assert.equal(state(0.79, 1, 65, 70), 'Cạn thanh khoản');
  assert.equal(state(0.8, 1, 65, 54, 65), 'Dòng tiền chọn lọc');
  assert.equal(state(1, -1, 41, 40), 'Cầu suy yếu');
  assert.equal(state(1.3, 1, 61, 60), 'Dòng tiền bùng nổ');
  assert.equal(state(1, 1, 56, 55), 'Phục hồi diện rộng');
  assert.equal(state(1, 0, 50, 40), 'Cân bằng');
  assert.equal(state(NaN, 1, 60, 60), 'Thiếu mẫu');
  assert.ok(Object.values(strategies).every(([label, plan]) => label && plan));
});
const day = '2026-12-11';
const rows = ['BSR', 'TCX', 'VPL', 'AAA', 'BBB', 'CCC', 'DDD', 'EEE', 'FFF'].map((symbol, i) => ({
  symbol,
  volume: 1,
  price: 110,
  bars: Array(10).fill({ close: 100 }),
  values: Array(5)
    .fill(1e9)
    .concat(Array(5).fill(i < 3 ? 2e9 : 1e9))
}));
test('VN30 coverage and shares are independent of cap data and never impute missing turnover', () => {
  assert.equal(new Set(VN30).size, 30);
  const x = allocation(rows, [], day, 5, 9);
  assert.equal(x.reference[0].n, 3);
  assert.equal(x.reference[0].share, 50);
  assert.equal(x.reference[1].growth, 0);
  assert.equal(x.missing.length, 27);
  assert.equal(x.bins.length, 0);
  assert.equal(allocation(rows, [], day, 10, 9).reference[0].share, null);
});
test('cap rotation uses a fixed denominator, fresh observations and absolute growth', () => {
  const caps = rows.map((s, i) => ({ symbol: s.symbol, valueVnd: (10 - i) * 1e12, reportDate: day }));
  const a = allocation(rows, caps, day, 5, 9);
  assert.deepEqual(
    a.bins.map((g) => g.n),
    [3, 3, 3]
  );
  assert.equal(a.leader?.name, 'Lớn');
  assert.equal(a.rotation, true);
  assert.equal(a.leader?.growth, 100);
  const weaker = rows.map((s, i) => ({
    ...s,
    values: s.values.map((v, j) => (j >= 5 ? v / (i < 3 ? 2 : 3) : v))
  }));
  assert.equal(allocation(weaker, caps, day, 5, 9).rotation, false);
  assert.equal(allocation(rows, caps, day, 5, 13).bins.length, 0);
  caps[0].reportDate = '2026-12-03';
  caps[1].reportDate = '2026-12-12';
  assert.equal(allocation(rows, caps, day, 5, 9).count, 7);
});
const clock = Date.parse(day + 'T17:00:00+07:00');
const bars = Array.from({ length: 756 }, (_, i) => ({
  time: Date.parse(day) / 1000 - (755 - i) * 86400,
  open: 50000,
  close: 50000,
  volume: 100,
  high: i < 716 ? 80000 : 51000,
  low: i < 716 ? 46000 : i < 736 ? 48000 : 49000
}));
const feed = {
  source: 'VNDirect',
  fetchedAt: clock,
  sessionDate: day,
  candles: bars,
  cached: false,
  priceBasis: 'ADJUSTED_OHLC',
  unit: 'VND'
} as const;
const feeds = { AAA: feed, VNINDEX: { ...feed, priceBasis: 'INDEX_RAW', unit: 'INDEX_POINTS' } } as const;
const packet = {
  asOf: day,
  stamp: clock,
  quote: { date: day, price: 50000, basis: 'UNADJUSTED_CLOSE', unit: 'VND' },
  rows: [2023, 2024, 2025, 2026].map((year) => ({
    code: 'AAA',
    locale: 'VN',
    group: 'investorRight',
    type: 'DIVIDEND',
    dividend: 3000,
    disclosureDate: year + '-05-21',
    effectiveDate: year + '-06-11'
  }))
};
const scan = (patch: object = {}, candles = bars) =>
  cashScreen(
    ['AAA'],
    { ...feeds, AAA: { ...feed, candles } },
    {},
    { AAA: { ...packet, ...patch } },
    {},
    clock
  );
test('standalone Hold uses adjusted structure but raw yield without PE or PB', () => {
  const first = scan().rows[0];
  assert.deepEqual(first.reasons, []);
  assert.equal(first.length, 756);
  assert.equal(first.yieldPct, 6);
  assert.equal(first.ceiling, 57900);
  assert.equal(structureAt(bars.slice(-300), 50000)?.length, 252);
  assert.equal(structureAt(bars.slice(-251), 50000), undefined);
  assert.equal(scan({ quote: { ...packet.quote, price: 60000 } }).rows[0].yieldPct, 5);
  assert.match(scan({ quote: { ...packet.quote, price: 65000 } }).rows[0].reasons.join(), /dưới 5/);
});
test('no stale or future prices, special income, broken support or yield traps in the buy list', () => {
  assert.equal(scan({ quote: null }).rows.length, 0);
  assert.equal(scan({ quote: { ...packet.quote, date: '2026-12-10' } }).rows.length, 0);
  assert.equal(scan({ stamp: clock + 1 }).rows.length, 0);
  assert.equal(scan({ rows: packet.rows.map((r) => ({ ...r, note: 'đặc biệt' })) }).rows.length, 0);
  assert.match(scan({ rows: packet.rows.slice(1) }).rows[0].reasons.join(), /3 năm/);
  assert.match(scan({ quote: { ...packet.quote, price: 30000 } }).rows[0].caution, /10%/);
  assert.equal(scan({}, [...bars.slice(0, -1), { ...bars[755], low: 47000 }]).rows[0].holding, false);
  assert.match(
    scan(
      {},
      bars.map((b, i) => (i >= 504 ? { ...b, high: 51000 } : b))
    ).rows[0].reasons.join(),
    /vùng giá/
  );
});

test('Lịch tải sáng hôm sau dùng cho phiên đã đóng, không đưa công bố mới vào yield cũ',()=>{
 const next=new Date(clock+86400000).toISOString().slice(0,10);
 const after=clock+86400000;
 const later={...packet,asOf:next,stamp:after,rows:[...packet.rows,
   {...packet.rows[0],effectiveDate:day,disclosureDate:next,dividend:50000}]};
 const result=cashScreen(['AAA'],feeds,{},{AAA:later},{},after);
 assert.equal(result.scanned,1);
 assert.equal(result.rows[0].yieldPct,6);
 const noQuote=cashScreen(['AAA'],feeds,{},{AAA:{...later,quote:null}},{},after);
 assert.equal(noQuote.scanned,1);
 assert.equal(noQuote.rows.length,0);
});
