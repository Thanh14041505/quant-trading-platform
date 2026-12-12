import assert from 'node:assert/strict';
import test from 'node:test';
import {analyze, defaults, demoFeeds} from '../src/model';
import type {Analysis, Feed, Ticket} from '../src/model';
import {shortRadar} from '../src/recommend/short-radar';
import type {SessionOpportunity} from '../src/recommend/session-opportunities';
import {scanRelative} from '../src/workspace/scan-relative';
import {
  captureSessionPlan, canonicalSessionSettingsKey, listSessionPlans, loadSessionPlan, saveSessionPlan, sessionPlanId,
} from '../src/desk/session-plan';
import type {FrozenSessionPlan} from '../src/desk/session-plan';

const day = '2026-11-30';
const next = '2026-12-01';
const marketTime = (session: string, clock = '17:00:00') => Date.parse(`${session}T${clock}+07:00`);
const now = marketTime(day, '17:30:00');
const scope = ['AAA', 'BBB', 'CCC', 'DDD', 'EEE', 'FFF'];
const fixture = demoFeeds(['AAA'], 400);
const seed = analyze('AAA', fixture.AAA, fixture.VNINDEX, defaults, true);
const noRadar = shortRadar(undefined, undefined);

function bar(session = day, close = 17_000) {
  return {time: marketTime(session, '07:00:00') / 1_000, open: close, high: close + 100, low: close - 100, close, volume: 10_000};
}

function feed(sessions = [day], fetchedAt = marketTime(sessions.at(-1)!)): Feed {
  return {
    candles: sessions.map(session => bar(session)), source: 'VNDirect', fetchedAt,
    sessionDate: sessions.at(-1)!, cached: false, frequency: 'D1',
  };
}

function ticket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    low: 16_200, high: 17_200, entry: 16_650, sl: 15_800, tp1: 19_000, tp2: 20_000,
    rr: 2, rrWorst: 1.5, rrNow: 1.6, netRR: 1.8, netRRNow: 1.55, maxBuyPrice: 16_947.21,
    requiredRR: 1.3, targetSource: 'Cản đã xác nhận', invalidation: 'Thủng SL', entrySource: 'Biên nền',
    shares: 100, position: 1_705_000, loss: 100_000, riskMultiplier: 1, state: 'WAIT_RETEST',
    planId: 'CONT-1:2026-11-27:20', planSession: '2026-11-27', validUntilSession: '2026-12-09',
    validForBars: 8, ageBars: 1, ...overrides,
  };
}

function opportunity(symbol: string, priority: SessionOpportunity['priority'], t: Ticket | null = null): SessionOpportunity {
  const prepared = priority === 'WATCH';
  const execution: SessionOpportunity['execution'] = {
    status: priority === 'BUY' ? 'READY' : priority === 'PROBE' ? 'PROBE' : 'WAIT',
    gates: [{id: 'confirmation', detail: 'Nến xác nhận chưa đủ'}],
  };
  const analysis: Analysis = {
    ...seed,
    row: {...seed.row, symbol, status: t ? 'OK' : 'FILTERED', price: 17_000, sessionDate: day},
    feed: feed(), ticket: t, priceBasis: undefined, primaryId: t ? 'TREND_CONTINUATION' : null,
    playbooks: t ? [{
      ...seed.playbooks[0], id: 'TREND_CONTINUATION', name: 'Tiếp diễn CONT-1', trigger: 'Giữ trên mốc',
      triggerOk: true, candidate: true, signalSession: '2026-11-27', ticket: t,
    }] : [],
    decision: t ? 'WAIT_PRICE' : 'BLOCKED',
    reason: t ? 'Chờ giá retest' : 'Thiếu lịch sử Scanner',
  };
  return {
    analysis, execution, priority,
    radar: prepared ? {...noRadar, state: 'PREPARING', asOf: day, source: 'SHORT_BASE',
      reason: 'Nền đang giữ', next: 'Chờ nến cầu', avgValue20: 20e9, valueBasis: 'MATCHED', eventDay: '2026-11-27'} : undefined,
  };
}

const identity = {day, mode: 'live' as const, scope, settings: defaults};
const capture = (ordered: SessionOpportunity[]) => captureSessionPlan({...identity, ordered, now, benchmark: feed()});

test('identity is scoped to signal day, real settings, cohort, mode and rule version', () => {
  const plan = capture([]);
  assert.equal(plan.id, sessionPlanId(identity));
  const reinsertedSettings = Object.fromEntries(Object.entries(defaults).reverse()) as typeof defaults;
  reinsertedSettings.watchlist = 'AAA, CCC, BBB';
  assert.equal(plan.id, sessionPlanId({...identity, scope: [...scope].reverse().concat('AAA'), settings: reinsertedSettings}));
  assert.equal(plan.settingsKey, canonicalSessionSettingsKey(defaults));
  assert.notEqual(plan.id, sessionPlanId({...identity, settings: {...defaults, minRR: 1.6}}));
  assert.notEqual(plan.id, sessionPlanId({...identity, mode: 'demo'}));
  assert.notEqual(plan.id, sessionPlanId({...identity, day: next}));
  assert.notEqual(plan.id, sessionPlanId({...identity, scope: scope.slice(1)}));
  assert.deepEqual(plan.scope, scope);
});

test('capture preserves the rank, selected subset, WATCH branch, missing raw input and contenders', () => {
  const ranked = scope.map(symbol => opportunity(symbol, 'WATCH'));
  ranked.push(opportunity('ZZZ', 'BUY', ticket()), opportunity('AAA', 'REVIEW'));
  const plan = captureSessionPlan({...identity, ordered: ranked, selectedSymbols: ['EEE', 'AAA'], now});
  assert.equal(plan.rows.length, 6);
  assert.deepEqual(plan.rows.map(row => row.rank), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(plan.rows.filter(row => row.selected).map(row => row.symbol), ['AAA', 'EEE']);
  assert.equal(plan.rows[5].selected, false);
  assert.equal(plan.rows[0].watchBranch, 'PREPARING');
  assert.equal(plan.rows[0].trigger, 'Chờ nến cầu');
  assert.equal(plan.rows[0].scannerReason, 'Thiếu lịch sử Scanner');
  assert.equal(plan.rows[0].ticket, null);
  assert.equal(plan.rows[0].rawTicket, null);
  assert.equal(plan.rows[0].liquidityBasis, 'MATCHED');
  assert.equal(plan.rows[0].liquidity, 20e9);
  assert.deepEqual(capture([]).rows, []);
  assert.deepEqual(captureSessionPlan({...identity, ordered:ranked, selectedSymbols:[], now}).rows.filter(row => row.selected), []);
  assert.throws(() => captureSessionPlan({...identity, ordered:ranked, selectedSymbols:['FFF'], now}), /top 5/);
});

test('raw geometry is frozen separately when blocked while valid entry and inclusive costs survive input mutations', () => {
  const valid = opportunity('AAA', 'WATCH', ticket());
  valid.radar = undefined;
  const blocked = opportunity('BBB', 'WATCH', ticket({low:17_051.14, maxBuyPrice:16_947.21}));
  blocked.analysis.decision = 'BLOCKED';
  const plan = capture([valid, blocked]);
  assert.equal(plan.rows[0].watchBranch, 'WAIT_TICKET');
  const original = plan.rows[0].ticket!;
  assert.equal(original.cap, 16_947.21);
  assert.equal(original.entryHigh, 17_200);
  assert.equal(original.validFromSession, '2026-11-27');
  assert.equal(original.validUntilSession, '2026-12-09');
  assert.equal(original.remainingBars, 7);
  assert.equal(original.confirmationSession, '2026-11-27');
  assert.equal(original.confirmationAt, marketTime(day));
  assert.equal(original.trigger, 'Giữ trên mốc');
  assert.equal(original.target2, 20_000);
  assert.equal(plan.rows[1].ticket, null);
  assert.equal(plan.rows[1].rawTicket?.entryLow, 17_051.14);
  assert.equal(plan.rows[1].rawTicket?.cap, 16_947.21);
  valid.analysis.ticket!.maxBuyPrice = 16_100;
  valid.execution!.gates[0].detail = 'Điều kiện mới';
  blocked.radar!.reason = 'Nền khác';
  assert.equal(original.cap, 16_947.21);
  assert.equal(plan.rows[0].gates[0].detail, 'Nến xác nhận chưa đủ');
  assert.equal(plan.rows[1].radar?.reason, 'Nền đang giữ');
  assert.ok(Math.abs(plan.fees.buy - (1.001 * 1.0015 - 1)) < 1e-12);
  assert.ok(Math.abs(plan.fees.sell - (1 - .999 * .9975)) < 1e-12);
});

test('timing uses next observed market session and leaves an unverified later capture unresolved', () => {
  const valid = opportunity('AAA', 'BUY', ticket());
  valid.analysis.decision = 'BUY_NOW';
  const before = capture([valid]);
  assert.equal(before.phase, 'CLOSED');
  assert.equal(before.nextSession, null);
  assert.equal(before.captureTiming, 'BEFORE_NEXT_OPEN');

  const late = captureSessionPlan({...identity, ordered: [valid], now: marketTime(next), benchmark: feed([day, next])});
  assert.equal(late.phase, 'CLOSED');
  assert.equal(late.nextSession, next);
  assert.equal(late.captureTiming, 'AFTER_NEXT_OPEN');
  const missingCalendar = captureSessionPlan({...identity, ordered: [valid], now: marketTime(next), benchmark: feed([next])});
  assert.equal(missingCalendar.nextSession, null);
  assert.equal(missingCalendar.captureTiming, 'UNKNOWN');
  const incomplete = opportunity('BBB', 'WATCH', ticket());
  incomplete.analysis.feed = feed([day], marketTime(day, '15:59:00'));
  const early = captureSessionPlan({...identity, ordered: [incomplete], now, benchmark: feed(), descriptive: true});
  assert.equal(early.phase, 'EARLY');
  assert.equal(early.descriptive, true);
  assert.equal(early.rows[0].ticket, null);
  assert.equal(early.rows[0].rawTicket?.confirmationAt, null);
  incomplete.analysis.feed = feed([day], marketTime('2026-11-27'));
  assert.equal(capture([incomplete]).rows[0].phase, 'EARLY');
  assert.equal(capture([incomplete]).rows[0].ticket, null);
});

test('relative evidence and the coverage used in the ranking are copied as observed', () => {
  const relative = scanRelative({...fixture, BBB: fixture.AAA, CCC: fixture.AAA}, ['AAA', 'BBB', 'CCC']);
  const row = opportunity('AAA', 'WATCH');
  row.relative = relative.rows.AAA;
  const plan = captureSessionPlan({...identity, ordered: [row], now, relative});
  assert.equal(plan.relative?.count, 3);
  assert.equal(plan.rows[0].relative?.peers, 2);
  const excess = plan.rows[0].relative!.horizons[5].excessPp;
  row.relative.horizons[5].excessPp = 99;
  assert.equal(plan.rows[0].relative?.horizons[5].excessPp, excess);
  assert.equal(capture([opportunity('BBB','WATCH')]).rows[0].relative, null);
});

function memoryFactory(): IDBFactory {
  const records = new Map<string, FrozenSessionPlan>();
  const db = {
    close() {},
    transaction() {
      const tx = {oncomplete: undefined as (()=>void)|undefined};
      return Object.assign(tx, {objectStore: () => ({
        get(id: string) {
          const req = {result: undefined as FrozenSessionPlan|undefined, onsuccess: undefined as (()=>void)|undefined};
          queueMicrotask(() => {
            const val = records.get(id);
            req.result = val ? structuredClone(val) : undefined;
            req.onsuccess?.();
            tx.oncomplete?.();
          });
          return req;
        },
        add(plan: FrozenSessionPlan) {
          assert.ok(!records.has(plan.id));
          records.set(plan.id, structuredClone(plan));
        },
        getAll() {
          const req = {result: [] as FrozenSessionPlan[], onsuccess: undefined as (()=>void)|undefined};
          queueMicrotask(() => { req.result = [...records.values()].map(p => structuredClone(p)); req.onsuccess?.(); });
          return req;
        },
      })});
    },
  };
  return {open() {
    const req = {result: db, onsuccess: undefined as (()=>void)|undefined};
    queueMicrotask(() => req.onsuccess?.());
    return req;
  }} as unknown as IDBFactory;
}

test('first handoff remains immutable after rescan and old scopes still load independently', async () => {
  const factory = memoryFactory();
  const first = capture([opportunity('AAA', 'WATCH')]);
  const second = captureSessionPlan({...identity, ordered: [opportunity('BBB', 'WATCH')], now: now + 100});
  const [a, b] = await Promise.all([saveSessionPlan(first, factory), saveSessionPlan(second, factory)]);
  assert.equal(a.inserted, true);
  assert.equal(b.inserted, false);
  assert.equal(b.plan.rows[0].symbol, 'AAA');
  first.rows[0].reason = 'Thay bên ngoài';
  assert.equal((await loadSessionPlan(first.id, factory))?.rows[0].reason, 'Nền đang giữ');
  const different = captureSessionPlan({
    ...identity, scope: ['BBB'], settings: {...defaults,minRR: 1.6}, ordered: [opportunity('BBB', 'WATCH')], now: now + 1_000,
  });
  assert.equal((await saveSessionPlan(different, factory)).inserted, true);
  assert.deepEqual((await listSessionPlans('live', factory)).map(plan => plan.id), [different.id, first.id]);
  assert.deepEqual(await listSessionPlans('demo', factory), []);
  assert.equal(await loadSessionPlan('legacy-date-and-symbols', factory), null);
});
