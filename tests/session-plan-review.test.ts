import assert from 'node:assert/strict';
import test from 'node:test';
import { defaults, type Feed } from '../src/model';
import type { Candle } from '../src/quant/types';
import { DESK_VERSION, type LedgerRun, type Observation } from '../src/desk/engine';
import {
  canonicalSessionSettingsKey,
  type FrozenSessionPlan,
  type FrozenSessionPlanRow,
  type FrozenSessionTicket,
} from '../src/desk/session-plan';
import { openingOverMax, reviewSessionPlan } from '../src/desk/session-plan-review';

const days = ['2026-11-27','2026-11-30','2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-07'];
const at = (day:string,clock = '17:00') => Date.parse(day + 'T' + clock + ':00+07:00');
const candle = (day:string,values:Partial<Omit<Candle,'time'>> = {}):Candle => ({
  time:at(day,'07:00') / 1000,open:102,high:108,low:100,close:106,volume:20_000,...values,
});
const feed = (candles:Candle[],last = days.at(-1)!,clock = '17:00',source = 'VNDirect'):Feed => ({
  source,candles,cached:false,fetchedAt:at(last,clock),sessionDate:last,frequency:'D1',
});

const makeTicket = (extra:Partial<FrozenSessionTicket> = {}):FrozenSessionTicket => ({
  key:'D1-breakout',name:'Breakout',trigger:'Đóng trên cản',triggerOk:true,confirmationSession:days[0],confirmationAt:at(days[0]),
  entryLow:100,entryHigh:110,maxBuyPrice:108,cap:108,stop:90,target:125,target2:null,
  validFromSession:null,validUntilSession:null,remainingBars:null,invalidation:'Đóng dưới đáy',state:'IN_ZONE',
  netRR:2,netRRNow:2,requiredRR:1.3,probeKind:null,...extra,
});

function row(extra:Partial<FrozenSessionPlanRow> = {}):FrozenSessionPlanRow {
  const ticket = makeTicket();
  return {
    rank:1,selected:true,symbol:'CMG',priority:'BUY',watchBranch:null,reason:'Đã xác nhận',setup:'Breakout',
    trigger:'Đóng trên cản',source:'VNDirect',quoteSession:days[0],close:106,fetchedAt:at(days[0]),phase:'CLOSED',
    scannerDecision:'BUY_NOW',scannerStatus:'OK',scannerReason:'Đã xác nhận',gates:[],relative:null,radar:null,
    liquidity:10e9,liquidityBasis:'MATCHED',signalSession:days[0],episodeKey:'CMG-breakout',ticket,rawTicket:ticket,...extra,
  };
}

function plan(r:FrozenSessionPlanRow,extra:Partial<FrozenSessionPlan> = {}):FrozenSessionPlan {
  return {
    id:'plan-' + r.quoteSession,version:1,ruleVersion:'TEST',ledgerVersion:DESK_VERSION,
    day:r.quoteSession!,mode:'live',scope:['CMG','FPT'],settingsKey:canonicalSessionSettingsKey(defaults),
    recordedAt:at(r.quoteSession!,'17:30'),phase:'CLOSED',nextSession:null,captureTiming:'UNKNOWN',
    descriptive:false,fees:{buy:.005,sell:.008},relative:null,rows:[r],...extra,
  };
}

const benchmark = feed(days.map(day => candle(day)));
const stock = (overrides:Record<number,Partial<Candle>> = {}) =>
  feed(days.map((day,index) => candle(day, overrides[index])));
const prices = (CMG = stock(),VNINDEX = benchmark) => ({CMG,VNINDEX});
const waiting = (day:string) => row({
  priority:'WATCH',watchBranch:'PREPARING',scannerDecision:'WAIT_CONFIRMATION',
  quoteSession:day,fetchedAt:at(day),ticket:null,rawTicket:null,
});

function savedObservation(day:string,converted:boolean,extra:Partial<Observation> = {}):Observation {
  return {
    symbol:'CMG',session:day,fetchedAt:at(day),source:'VNDirect',price:106,score:50,action:'Theo dõi',reason:'Kiểm tra',
    setup:'Breakout',state:'BASE',rank:1,matches:[],triggers:[],signalSession:null,eligible:true,
    entryLow:100,entryHigh:110,maxBuy:108,stop:90,target:125,ticketState:'IN_ZONE',
    decision:converted ? 'BUY_NOW' : 'WAIT_CONFIRMATION',
    frozen:{key:'D1-breakout',name:'Breakout',trigger:'Đóng trên cản',remaining:null,invalidation:'Thủng đáy',recordedDate:day},
    ...extra,
  };
}

function ledger(day:string,converted = false,extra:Partial<LedgerRun> = {}):LedgerRun {
  return {
    id:'ledger-' + day,version:DESK_VERSION,observedAt:at(day,'17:30'),observedDate:day,
    mode:'live',phase:'CLOSED',settingsKey:'unused',settings:defaults,scope:['CMG','FPT'],partial:false,regime:'',
    rows:[savedObservation(day,converted)],...extra,
  };
}

test('CMG raw cap remains visible when the original WAIT band is invalid; a D1 tap is not a simulated open', () => {
  const raw = makeTicket({entryLow:17_050,entryHigh:17_450,maxBuyPrice:16_950,cap:16_950,stop:16_650,target:18_000});
  const origin = row({priority:'WATCH',watchBranch:'WAIT_TICKET',close:17_200,ticket:null,rawTicket:raw,scannerDecision:'LOW_RR'});
  const CMG = stock({
    0:{open:17_150,high:17_300,low:17_100,close:17_200},
    1:{open:17_400,high:17_500,low:16_850,close:17_200},
  });
  const result = reviewSessionPlan(plan(origin),origin,prices(CMG));
  assert.equal(result.entry.state,'NO_TICKET');
  assert.match(result.entry.label,/Mở vượt mua tối đa 450 đồng/);
  assert.equal(result.entry.open,17_400);
  assert.equal(result.entry.overCap,450);
  assert.equal(result.entry.rawTouched,true);
  assert.equal(result.entry.touched,null);
  assert.equal(result.trade.state,'NOT_ENTERED');
  assert.equal(result.trade.netPct,null);
  assert.equal(openingOverMax(17_400,16_950),450);
  assert.equal(openingOverMax(16_950,16_950),null);
});

test('BUY and PROBE enter only at the next official open inside the original viable cap', () => {
  const origin = row();
  const above = reviewSessionPlan(plan(origin),origin,prices(stock({1:{open:109,high:110,low:101}})));
  assert.equal(above.entry.state,'OPEN_ABOVE_CAP');
  assert.equal(above.entry.overCap,1);
  assert.equal(above.entry.touched,true);
  assert.equal(above.trade.netPct,null);
  const below = reviewSessionPlan(plan(origin),origin,prices(stock({1:{open:99,low:98}})));
  assert.equal(below.entry.state,'OPEN_BELOW_ZONE');
  assert.equal(below.trade.netPct,null);
  const weak = row({ticket:makeTicket({triggerOk:false})});
  assert.equal(reviewSessionPlan(plan(weak),weak,prices()).entry.state,'NOT_TRIGGERED');
  const probe = {...weak,priority:'PROBE' as const};
  assert.equal(reviewSessionPlan(plan(probe),probe,prices()).entry.state,'OPEN_IN_ZONE');

  const watch = row({priority:'WATCH',watchBranch:'WAIT_TICKET'});
  const inZone = reviewSessionPlan(plan(watch),watch,prices());
  assert.equal(inZone.entry.state,'NOT_TRIGGERED');
  assert.equal(inZone.entry.touched,true);
  assert.equal(inZone.trade.netPct,null);
});

test('opening comparisons distinguish lateness, halted tape, expiry, revised prices and pending market dates', () => {
  const origin = row(), captured = plan(origin);
  assert.equal(reviewSessionPlan({...captured,recordedAt:at(days[1],'09:00')},origin,prices()).entry.state,'LATE_CAPTURE');
  assert.equal(reviewSessionPlan({...captured,descriptive:true},origin,prices()).entry.state,'LATE_CAPTURE');
  assert.equal(reviewSessionPlan(captured,origin,prices(stock({1:{volume:0}}))).entry.state,'HALTED');
  assert.equal(reviewSessionPlan(captured,origin,prices(stock({0:{close:105}}))).entry.state,'BASIS_CHANGED');
  assert.equal(reviewSessionPlan(captured,origin,prices(feed(stock().candles,days.at(-1),'17:00','VPS'))).entry.state,'BASIS_CHANGED');
  const expired = row({ticket:makeTicket({validUntilSession:days[0]})});
  assert.equal(reviewSessionPlan(plan(expired),expired,prices()).entry.state,'EXPIRED');
  const pending = feed(benchmark.candles.slice(0,2),days[1],'14:00');
  assert.equal(reviewSessionPlan(captured,origin,prices(stock(),pending)).entry.state,'WAIT_SESSION');
  assert.equal(reviewSessionPlan(captured,origin,{CMG:stock()}).entry.state,'MISSING_PRICES');
  const withoutFirst = feed(stock().candles.filter((_,i) => i !== 1));
  assert.equal(reviewSessionPlan(captured,origin,prices(withoutFirst)).entry.state,'MISSING_PRICES');
});

test('T+ D1 never prices ambiguous or early exits and freezes fee calculation at the permitted gap open', () => {
  const origin = row(), captured = plan(origin);
  const early = reviewSessionPlan(captured,origin,prices(stock({3:{high:125}})));
  assert.equal(early.trade.state,'EARLY_TOUCH');
  assert.equal(early.trade.netPct,null);
  const ambiguous = reviewSessionPlan(captured,origin,prices(stock({4:{high:125,low:89}})));
  assert.equal(ambiguous.trade.state,'AMBIGUOUS');
  assert.equal(ambiguous.trade.netPct,null);
  const gap = reviewSessionPlan(captured,origin,prices(stock({4:{open:88,low:85,high:127}})));
  assert.equal(gap.trade.state,'STOP');
  assert.equal(gap.trade.exitPrice,88);
  assert.equal(gap.trade.exitDay,days[4]);
  assert.equal(gap.trade.heldSessions,4);
  assert.ok(Math.abs(gap.trade.netPct! - 100 * (88 * .992 / (102 * 1.005) - 1)) < 1e-10);
  assert.ok(Math.abs(gap.trade.maePct! - 100 * (88 / 102 - 1)) < 1e-10);
});

test('an intraday target excludes the unknowable ordering of that candle’s low from MAE', () => {
  const origin = row(), captured = plan(origin);
  const result = reviewSessionPlan(captured,origin,prices(stock({4:{open:104,low:98,high:126}})));
  assert.equal(result.trade.state,'TARGET');
  assert.equal(result.trade.maeIsLowerBound,true);
  assert.ok(Math.abs(result.trade.maePct! - 100 * (100 / 102 - 1)) < 1e-10);
  assert.equal(reviewSessionPlan(captured,origin,prices()).trade.state,'HORIZON');
  const missing = feed(stock().candles.filter((_,i) => i !== 2));
  assert.equal(reviewSessionPlan(captured,origin,prices(missing)).trade.state,'MISSING_PRICES');
});

test('WATCH without a ticket reports an actually observed conversion and distinguishes partial coverage', () => {
  const origin = waiting(days[0]), captured = plan(origin);
  const runs = days.slice(1,6).map((day,i) => ledger(day,i === 2));
  const complete = reviewSessionPlan(captured,origin,prices(),runs);
  assert.equal(complete.entry.state,'NO_TICKET');
  assert.equal(complete.watch.state,'CONVERTED');
  assert.equal(complete.watch.known,5);
  assert.equal(complete.watch.elapsed,5);
  assert.equal(complete.watch.day,days[3]);
  assert.equal(complete.watch.sessions,3);
  assert.equal(complete.watch.source,'SCANNER_LEDGER');
  assert.deepEqual(complete.watch.firstObservedTicket,{day:days[1],sessions:1,source:'SCANNER_LEDGER',actionable:false});
  const partial = reviewSessionPlan(captured,origin,prices(),runs.slice(1));
  assert.equal(partial.watch.state,'CONVERTED');
  assert.equal(partial.watch.sessions,null);
  assert.equal(partial.watch.known,4);

  const noConversion = days.slice(1,6).map(day => ledger(day));
  const waitingOnly = reviewSessionPlan(captured,origin,prices(),noConversion);
  assert.equal(waitingOnly.watch.state,'NO_CONVERSION');
  assert.equal(waitingOnly.watch.firstObservedTicket?.actionable,false);
  assert.equal(reviewSessionPlan(captured,origin,prices(),noConversion.slice(0,4)).watch.state,'MISSING_OBSERVATIONS');
  const developing = feed(benchmark.candles.slice(0,3),days[2]);
  assert.equal(reviewSessionPlan(captured,origin,prices(stock(),developing),noConversion).watch.state,'PENDING');
  assert.equal(reviewSessionPlan(captured,origin,{CMG:stock()},noConversion).watch.state,'MISSING_OBSERVATIONS');
});

test('WATCH keeps a previously captured ticket key and ignores retrospective or mismatched observations', () => {
  const origin = row({priority:'WATCH',watchBranch:'WAIT_TICKET'}), captured = plan(origin);
  const laterRow = row({quoteSession:days[2],fetchedAt:at(days[2])});
  const later = plan(laterRow);
  const wrongScope = {...later,scope:['CMG','HPG']};
  const hindsight = {...later,recordedAt:at(days[3],'09:01')};
  const wrongKey = plan({...laterRow,ticket:makeTicket({key:'UNRELATED'})});
  assert.equal(reviewSessionPlan(captured,origin,prices(),[],[wrongScope,hindsight]).watch.known,0);
  assert.equal(reviewSessionPlan(captured,origin,prices(),[],[wrongKey]).watch.known,1);
  assert.equal(reviewSessionPlan(captured,origin,prices(),[],[wrongKey]).watch.state,'MISSING_OBSERVATIONS');
  const prospective = reviewSessionPlan(captured,origin,prices(),[],[later]);
  assert.equal(prospective.watch.state,'CONVERTED');
  assert.equal(prospective.watch.source,'FROZEN_PLAN');
  assert.equal(prospective.watch.day,days[2]);
});
