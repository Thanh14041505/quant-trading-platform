import {median} from '../hold/engine.mjs';
import type {Feed} from '../model';
import type {Candle} from '../quant/types';
import {matchedMetric, matchedRows} from '../workspace/matched-activity';
import {closedScanWindows} from '../workspace/scan-relative';

export const CARPET_PERIODS = [1,5,10,20] as const;
export type CarpetPeriod = (typeof CARPET_PERIODS)[number];
export type CarpetMode = 'live' | 'demo';
export type CarpetIndustry = {id:string; name:string};

interface CarpetStock {
  symbol: string;
  returnPct: number | null;
  excessPp: number | null;
  avgMatchedValue: number | null;
  volumeRatio: number | null;
}
type PricedStock = CarpetStock & {returnPct:number};

const EPSILON = 1e-9;
const UNKNOWN_INDUSTRY = {id:'',name:'Chưa phân ngành'};

function average(values: readonly number[]): number {
  return values.reduce((total,value)=>total + value,0) / values.length;
}

function relativeVolume(bars: Candle[] | undefined): number | null {
  if (bars?.length !== 21 || !bars.every(bar => Number.isFinite(bar.volume) && bar.volume >= 0)) return null;
  const baseline = average(bars.slice(0,-1).map(bar=>bar.volume));
  return baseline > 0 ? bars.at(-1)!.volume / baseline : null;
}

function matchedAverage(feed: Feed | undefined, days: readonly string[]): number | null {
  if (!days.length || !feed?.activity) return null;
  const records = matchedRows(feed.activity,days);
  const values = days.map(day=>matchedMetric(records.get(day),'matchedValue'));
  return values.every((value): value is number=>value !== null) ? average(values) : null;
}

function summarize(stocks: CarpetStock[]) {
  const valid = stocks.filter((stock): stock is PricedStock=>stock.returnPct !== null);
  const rising = valid.filter(stock=>stock.returnPct > EPSILON);
  const down = valid.filter(stock=>stock.returnPct < -EPSILON).length;
  const withVolume = rising.filter(stock=>stock.volumeRatio !== null);
  const withMatchedTrades = rising.filter((stock): stock is PricedStock & {avgMatchedValue:number}=>stock.avgMatchedValue !== null);
  const matchedLeader = withMatchedTrades.reduce<(typeof withMatchedTrades)[number] | undefined>((best,stock)=>
    !best || stock.avgMatchedValue > best.avgMatchedValue ? stock : best,undefined);
  const matchedTotal = withMatchedTrades.reduce((sum,stock)=>sum + stock.avgMatchedValue,0);
  return {
    total:stocks.length, valid:valid.length, up:rising.length, down, flat:valid.length-rising.length-down,
    aboveScan:valid.filter(stock=>stock.excessPp !== null && stock.excessPp > EPSILON).length,
    median:median(valid.map(stock=>stock.returnPct)) as number | null,
    upVolume:withVolume.filter(stock=>stock.volumeRatio! >= 1.3).length,
    upVolumeCoverage:withVolume.length,
    matchedLeader:matchedLeader && rising.length > 1 && withMatchedTrades.length === rising.length && matchedTotal > 0
      ? {symbol:matchedLeader.symbol, share:matchedLeader.avgMatchedValue / matchedTotal} : null,
  };
}

export function marketCarpet(
  feeds: Record<string,Feed>, symbols: readonly string[], membership: Record<string,CarpetIndustry | null | undefined>,
  period: CarpetPeriod, mode: CarpetMode,
) {
  const scope = symbols.map(symbol=>symbol.trim().toUpperCase()).filter(Boolean);
  const windows = closedScanWindows(feeds,scope,[period,20],mode);
  const window = windows[0], volumeWindow = windows.at(-1)!;
  const matchedDays = window.days.slice(1);
  const stocks: CarpetStock[] = window.scope.map(symbol=>{
    const bars = window.bars.get(symbol);
    const change = bars ? (bars.at(-1)!.close / bars[0].close - 1) * 100 : null;
    return {
      symbol,returnPct:Number.isFinite(change) ? change : null,excessPp:null,
      avgMatchedValue:mode==='live' ? matchedAverage(feeds[symbol],matchedDays) : null,
      volumeRatio:relativeVolume(volumeWindow.days.at(-1) === window.days.at(-1) ? volumeWindow.bars.get(symbol) : undefined),
    };
  });
  const returns = stocks.flatMap(stock=>stock.returnPct === null ? [] : [stock.returnPct]);
  const benchmark: number | null = returns.length >= 3 ? median(returns) : null;
  const buckets = new Map<string,{industry:CarpetIndustry; stocks:CarpetStock[]}>();
  for (const stock of stocks) {
    const industry = membership[stock.symbol] ?? UNKNOWN_INDUSTRY;
    const bucket = buckets.get(industry.id) ?? {industry,stocks:[]};
    stock.excessPp = stock.returnPct !== null && benchmark !== null ? stock.returnPct - benchmark : null;
    bucket.stocks.push(stock);
    buckets.set(industry.id,bucket);
  }
  const groups = [...buckets.values()].map(({industry,stocks:members})=>({
    industry,...summarize(members),
    stocks:members.sort((a,b)=>(b.returnPct ?? -Infinity) - (a.returnPct ?? -Infinity) || a.symbol.localeCompare(b.symbol)),
  })).sort((a,b)=>Number(!a.industry.id)-Number(!b.industry.id)
    || (b.valid ? b.up/b.valid : -1) - (a.valid ? a.up/a.valid : -1)
    || (b.median ?? -Infinity) - (a.median ?? -Infinity) || a.industry.name.localeCompare(b.industry.name,'vi'));
  return {
    asOf:window.days.at(-1) ?? null, from:window.days[0] ?? null, calendarSource:window.calendarSource,
    market:summarize(stocks), benchmark, groups,
  };
}
