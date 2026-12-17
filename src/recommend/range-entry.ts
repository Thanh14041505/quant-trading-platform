import {estimate, limitNames, solveEntry, type Limits} from '../entry-pricing';
import {longTradeEconomics, maxEntryAtNetRR} from '../execution';
import {tradingCosts} from '../trading-costs';
import type {Settings} from '../model';

type Zone = [number, number];
export interface Resistance { price: number; source: string }
export type RangeEntryState = 'IN_RANGE' | 'WAIT_PULLBACK' | 'WAIT_RECLAIM' | 'THIN_REWARD' | 'NO_LEVELS' | 'TARGET_PASSED' | 'INVALIDATED';
export interface RangeEntry {
  state: RangeEntryState;
  constraint?:string;
  stopBasis?:string;
  atr?:number|null;
  next?:Resistance;
  atEntry?:ReturnType<typeof longTradeEconomics>;
  reference: Zone | null;
  entry: Zone | null;
  resistance: Resistance | null;
  economics: ReturnType<typeof longTradeEconomics>;
  maxEntry: number | null;
  minimumRR: number;
  minimumNetPct?:number;
  minimumMovePct: number;
}

export const RANGE_ENTRY_LABEL: Record<RangeEntryState, string> = {
  IN_RANGE: 'Đủ biên giá · chờ xác nhận',
  WAIT_PULLBACK: 'Chờ giá lùi về vùng đạt biên',
  WAIT_RECLAIM: 'Chờ giá lấy lại vùng quan sát',
  THIN_REWARD: 'Biên mỏng · không có vùng vào',
  NO_LEVELS: 'Thiếu mốc để tính điểm vào',
  TARGET_PASSED: 'Đã tới cản · chờ cấu trúc mới',
  INVALIDATED: 'Đã mất vùng tham chiếu',
};

export function rangeEntry(reference: Zone | null, stop: number | null, quote: number, overhead: Resistance[], settings: Settings,atr:number|null=null,minimumNetPct=0,limits?:Limits): RangeEntry {
  const minimumMovePct = settings.minProfitPct ?? 3;
  const minimumRR = limits?.rr??settings.minRR;
  minimumNetPct=Math.max(minimumNetPct,limits?.minNet??0);
  const resistance = overhead.filter(level => Number.isFinite(level.price) && level.price > (reference?.[0] ?? 0))
    .sort((left, right) => left.price - right.price)[0] ?? null;
  if(reference&&resistance&&reference[1]>resistance.price)reference=[reference[0],resistance.price];
  const read: RangeEntry = {state: 'NO_LEVELS', reference, resistance, entry: null, economics: null, maxEntry: null, minimumNetPct, minimumRR, minimumMovePct};
  if (!reference || stop == null || ![...reference,stop,quote].every(Number.isFinite) ||
      stop <= 0 || stop >= reference[0] || reference[0] > reference[1] || quote <= 0) return read;
  if (quote <= stop) return {...read, state: 'INVALIDATED'};
  if (!resistance) return read;
  if (quote >= resistance.price) return {...read, state: 'TARGET_PASSED'};

  if(limits){
    const {cap,zone,atCap,binding}=solveEntry(reference[0],reference[1],stop,resistance.price,atr??0,{...limits,minNet:minimumNetPct},settings);
    const economics=estimate(quote,stop,resistance.price,settings,limits.board);
    if(!zone)return {...read,constraint:limitNames[binding],state:'THIN_REWARD',economics,maxEntry:cap};
    const state=quote<zone.low?'WAIT_RECLAIM':quote>zone.high?'WAIT_PULLBACK':'IN_RANGE';
    return {...read,state,economics,maxEntry:cap,entry:[zone.low,zone.high],atEntry:atCap};
  }
  const economics = longTradeEconomics(quote, stop, resistance.price, settings);
  const costs=tradingCosts(settings);
  const netCap=minimumNetPct>0?resistance.price*costs.sellFactor/costs.buyFactor/(1+minimumNetPct/100):Infinity;
  const maxEntry = Math.min(netCap,maxEntryAtNetRR(stop, resistance.price, minimumRR, settings), resistance.price / (1 + minimumMovePct / 100),resistance.price-(atr??0));
  if (!economics || !Number.isFinite(maxEntry)) return read;
  const floor = Math.ceil(reference[0]);
  const cap = Math.floor(Math.min(reference[1], maxEntry));
  if (cap < floor) return {...read, state: 'THIN_REWARD', economics, maxEntry};
  const state = quote < floor ? 'WAIT_RECLAIM' : quote > cap ? 'WAIT_PULLBACK' : 'IN_RANGE';
  return {...read, state, economics, maxEntry, entry: [floor, cap],atEntry:longTradeEconomics(cap,stop,resistance.price,settings)};
}
