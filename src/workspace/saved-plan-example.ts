import {DESK_VERSION, type LedgerRun, type Observation} from '../desk/engine';
import {settingsKey} from '../desk/settings-key';
import {defaults, type Feed} from '../model';
import type {Candle} from '../quant/types';

const origin = '2025-07-25';
const next = '2025-07-28';
const source = 'DEMO · Hậu kiểm kế hoạch';
const afterClose = (date:string) => Date.parse(`${date}T16:15:00+07:00`);
const originBar = candle(origin, 10000, 10400, 9700, 10200);

function candle(date:string, open:number, high:number, low:number, close:number):Candle {
  return {time:Date.parse(`${date}T00:00:00+07:00`)/1000, open, high, low, close, volume:1000000};
}

function feed(nextBar?:Candle, fetchedAt=afterClose(next)):Feed {
  return {source, fetchedAt, sessionDate:nextBar?next:origin, cached:false,
    candles:nextBar?[originBar,nextBar]:[originBar]};
}

const examples = [
  {symbol:'VND', feed:feed(candle(next, 10200, 10800, 10100, 10290))},
  {symbol:'VIX', feed:feed(candle(next, 10650, 10950, 10150, 10200))},
  {symbol:'SSI', feed:feed(candle(next, 10300, 12000, 9000, 10500))},
  {symbol:'HPG', feed:feed(candle(next, 10700, 10950, 10400, 10500))},
  {symbol:'VCB', feed:feed(candle(next, 10350, 10700, 10100, 10230), Date.parse(`${next}T14:00:00+07:00`))},
  {symbol:'BID', feed:feed()},
];

const rows:Observation[] = examples.map(({symbol},i)=>({
  symbol, session:origin, source, fetchedAt:afterClose(origin), price:originBar.close,
  score:60-i, action:'CHỜ XÁC NHẬN', reason:'Chờ nến xác nhận hồi sau khi giá test vùng hỗ trợ.',
  setup:'PULLBACK_UPTREND', state:'NONE', rank:i+1, matches:[], triggers:[], signalSession:null,
  entryLow:10000, entryHigh:10600, maxBuy:10300, stop:9000, target:12000, primaryTrigger:false,
  frozen:{name:'Retest hỗ trợ · ví dụ', key:'DEMO-RETEST', trigger:'Chờ nến D đóng phục hồi và cầu xác nhận.',
    invalidation:'Hủy khi giá chạm hoặc thủng SL.', remaining:null, recordedDate:origin},
}));

const evidence = rows.slice(0,2).map((row,i):Observation=>({
  ...row, session:next, fetchedAt:afterClose(next), price:examples[i].feed.candles.at(-1)!.close,
  action:i===0?'CÓ THỂ MUA':'CHỜ XÁC NHẬN', primaryTrigger:i===0, frozen:{...row.frozen!,recordedDate:next},
}));

function run(date:string, observations:Observation[]):LedgerRun {
  return {id:`saved-plan-demo-${date}`, version:DESK_VERSION, observedAt:afterClose(date), observedDate:date,
    mode:'demo', phase:'CLOSED', settingsKey:settingsKey(defaults), settings:defaults,
    scope:examples.map(row=>row.symbol), partial:observations.length!==examples.length, regime:'UNKNOWN', rows:observations};
}

const originRun = run(origin,rows);

export const savedPlanExample = {
  startRun:originRun.id,
  runs:[originRun,run(next,evidence)],
  feeds:{...Object.fromEntries(examples.map(example=>[example.symbol,example.feed])),
    VNINDEX:feed(candle(next, 10500, 10750, 10150, 10550))},
};
