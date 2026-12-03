import type {Analysis, Feed} from '../model';
import type {Observation} from './engine';
import type {Candle} from '../quant/types';
import {vnDateFromUnix as day} from '../quant/dates';
import {closedDaily} from '../money-flow/pack';

export interface FrozenSetup {
  name:string;
  key:string;
  trigger:string;
  invalidation:string;
  remaining:number|null;
  recordedDate:string;
}

export function freezeSetup(a:Analysis,recordedDate:string):FrozenSetup|undefined {
  const t=a.ticket, p=a.playbooks?.find(p=>p.id===a.primaryId);
  if (!t || !p?.candidate || a.row.status!=='OK' ||
      !['WAIT_PRICE','WAIT_CONFIRMATION','WAIT_BREAKOUT','BUY_NOW','PROBE'].includes(a.decision) ||
      t.state==='INVALIDATED' || t.state==='TARGET_PASSED') return;
  const cap=Math.min(t.high,t.maxBuyPrice);
  if (![t.low,cap,t.sl,t.tp1].every(Number.isFinite) || !(t.sl>0 && t.sl<t.low && t.low<=cap && cap<t.tp1)) return;
  return {recordedDate,name:p.name, key:t.planId??p.id, trigger:p.trigger, invalidation:t.invalidation,
    remaining:t.validForBars==null?null:Math.max(0,t.validForBars-(t.ageBars??0))};
}

export interface Review {
  label:string;
  session?:string;
  bar?:Pick<Candle,'open'|'high'|'low'|'close'>;
  rawTouched?:boolean;
  touched?:boolean;
  held?:boolean;
  above?:boolean;
  openOverCap?:boolean;
  stop?:boolean;
  target?:boolean;
  ambiguous?:boolean;
  confirmed?:boolean;
  confirmation?:'WAIT_CLOSE'|'NO_COMPARABLE_LOG'|'NOT_TRIGGERED'|'TRIGGERED'|'CONFLICT';
  closed?:boolean;
  aboveBeforeConfirm?:boolean;
}

function compareTrigger(row:Observation, session:string, bar:Candle, observed:readonly Observation[]):Review['confirmation'] {
  const comparable=observed.filter(other=>other.symbol===row.symbol && other.session===session && other.source===row.source &&
    other.frozen?.recordedDate===session && other.frozen.key===row.frozen?.key && other.frozen.name===row.frozen?.name &&
    other.price===bar.close && day(other.fetchedAt/1000)===session && closedDaily([bar],other.fetchedAt).length===1 &&
    other.entryLow===row.entryLow && other.entryHigh===row.entryHigh && other.maxBuy===row.maxBuy &&
    other.stop===row.stop && other.target===row.target);
  const triggered=comparable.some(other=>other.primaryTrigger===true);
  const pending=comparable.some(other=>other.primaryTrigger===false);
  return triggered && pending?'CONFLICT':triggered?'TRIGGERED':pending?'NOT_TRIGGERED':'NO_COMPARABLE_LOG';
}

export function reviewNext(row:Observation, feed?:Feed, benchmark?:Feed, observed?:Observation|readonly Observation[]):Review {
  if (!row.frozen || row.entryLow==null || row.entryHigh==null || row.maxBuy==null || row.stop==null || row.target==null)
    return {label:'Thiếu kế hoạch gốc'};
  if (row.frozen.remaining===0) return {label:'Kế hoạch đã hết hạn trước phiên kế'};
  const cap=Math.min(row.entryHigh,row.maxBuy);
  if (![row.entryLow,row.entryHigh,row.maxBuy,row.stop,row.target].every(Number.isFinite) ||
      !(row.stop>0 && row.stop<row.entryLow && row.entryLow<=cap && cap<row.target))
    return {label:'Mốc giá kế hoạch gốc không hợp lệ'};
  if (!feed || !benchmark) return {label:'Chờ dữ liệu mã và VNINDEX'};
  if (feed.source!==row.source) return {label:'Đổi nguồn giá'};
  if (/DEMO/i.test(feed.source)!==/DEMO/i.test(benchmark.source)) return {label:'Nguồn VNINDEX khác chế độ với mã'};
  const base=feed.candles.findIndex(b=>day(b.time)===row.session);
  if (base<0 || feed.candles[base].close!==row.price) return {label:'Thiếu hoặc thay đổi giá phiên gốc'};
  const marketBase=benchmark.candles.findIndex(b=>day(b.time)===row.session);
  if (marketBase<0) return {label:'Thiếu phiên gốc VNINDEX'};
  const next=benchmark.candles[marketBase+1];
  if (!next) return {label:'Chờ phiên giao dịch kế'};
  const session=day(next.time), b=feed.candles[base+1];
  if (session<=row.frozen.recordedDate) return {label:'Kế hoạch được ghi sau khi phiên kế đã bắt đầu',session};
  if (!b || day(b.time)!==session) return {label:'Thiếu giá đúng phiên kế',session};
  const {open,high,low,close}=b;
  if (![open,high,low,close,b.volume].every(value=>Number.isFinite(value) && value>0) || open<low || open>high || close<low || close>high ||
      ![feed,benchmark].every(f=>Number.isFinite(f.fetchedAt) && day(f.fetchedAt/1000)>=session))
    return {label:'Dữ liệu OHLCV phiên kế không hợp lệ',session};
  const closed=closedDaily([b],feed.fetchedAt).length===1 && closedDaily([next],benchmark.fetchedAt).length===1;
  const rawTouched=low<=row.entryHigh && high>=row.entryLow;
  const touched=low<=cap && high>=row.entryLow;
  const stop=low<=row.stop, target=high>=row.target, ambiguous=stop && target;
  const above=high>cap, openOverCap=open>cap;
  const held=closed && touched && !stop && close>=row.entryLow;
  const observations=observed==null?[]:'session' in observed?[observed]:observed;
  const confirmation=closed?compareTrigger(row,session,b,observations):'WAIT_CLOSE';
  const confirmed=confirmation==='TRIGGERED';
  const label=ambiguous?'Chạm SL và TP1 cùng nến · Chưa rõ thứ tự':stop?'Chạm / thủng SL':target?'Chạm TP1':
    touched && !closed?'Đã chạm vùng trong phiên':held?'Chạm vùng, đóng giữ giá':touched?'Chạm vùng, đóng dưới vùng':
    rawTouched?'Chạm entry gốc, biên giá trên cap':low>cap?'Biên giá nằm trên cap':'Biên giá nằm dưới vùng';
  // Open above cap, or a high above cap followed by a close at/below cap, predates the recorded close.
  const aboveBeforeConfirm=confirmed && row.primaryTrigger===false && (openOverCap || above && close<=cap);
  return {label,session,bar:{open,high,low,close},rawTouched,touched,held,above,openOverCap,stop,target,ambiguous,confirmed,confirmation,closed,aboveBeforeConfirm};
}
