import type {Feed} from '../model';
import type {ParticipantHistoryRow} from '../institutional/participant-history';
import type {DailyResearch} from './DailySources';
import {isFundFresh} from '../hold/fresh.mjs';

export type SourceKind='prices'|'fundamental'|'dividends'|'foreign'|'proprietary';
export type SupplementalSource=Exclude<SourceKind,'prices'>;
export const sourceNames:Record<SourceKind,string>={
  prices:'Giá',fundamental:'Cơ bản',dividends:'Lịch cổ tức',foreign:'Khối ngoại',proprietary:'Tự doanh',
};

export function hasFundamentals(bundle:DailyResearch['companies'][string],day:string){
  // Trễ tối đa 2 phiên vẫn coi là đủ (xem hold/fresh.mjs).
  return isFundFresh(bundle?.quote?.date,day)&&!bundle.partial&&!!bundle.fiscalDate&&
    [bundle.ratios?.pe,bundle.ratios?.pb].some(r=>isFundFresh(r?.date,day));
}

export function hasDividendCalendar(value:unknown,stamp:string){
  const packet=value as {asOf?:string;stamp?:number;rows?:unknown[]}|null|undefined;
  // Một lịch đã được kiểm tra có thể rỗng. Chỉ ghi là đã kiểm tra lịch, không suy ra yield bằng 0.
  return packet?.asOf===stamp&&Number.isFinite(packet.stamp)&&Array.isArray(packet.rows);
}

export function actorDates(rows:readonly ParticipantHistoryRow[]){
  const dates={foreign:new Map<string,string>(),proprietary:new Map<string,string>()};
  for(const row of rows){
    for(const [key,value] of [['foreign',row.f],['proprietary',row.p]] as const){
      if(value==null||!Number.isFinite(value))continue;
      if(row.date>(dates[key].get(row.symbol)??''))dates[key].set(row.symbol,row.date);
    }
  }
  return dates;
}

export function closeCoverage(input:{
  scope:readonly string[];day:string;stamp:string;feeds:Record<string,Feed>;
  companies:DailyResearch['companies'];packets:Record<string,unknown>;rows:readonly ParticipantHistoryRow[];
}){
  const {scope,day,stamp,feeds,companies,packets,rows}=input;
  const dates=actorDates(rows);
  const onDay={foreign:new Set<string>(),proprietary:new Set<string>()};
  for(const row of rows){
    if(row.date!==day)continue;
    if(row.f!=null&&Number.isFinite(row.f))onDay.foreign.add(row.symbol);
    if(row.p!=null&&Number.isFinite(row.p))onDay.proprietary.add(row.symbol);
  }
  const latest:Record<SourceKind,(symbol:string)=>string|undefined>={
    prices:symbol=>feeds[symbol]?.sessionDate,
    fundamental:symbol=>companies[symbol]?.quote?.date,
    dividends:symbol=>(packets[symbol] as {asOf?:string}|undefined)?.asOf,
    foreign:symbol=>dates.foreign.get(symbol),proprietary:symbol=>dates.proprietary.get(symbol),
  };
  const complete:Record<SourceKind,(symbol:string)=>boolean>={
    prices:symbol=>!!day&&feeds[symbol]?.sessionDate===day,
    fundamental:symbol=>!!day&&hasFundamentals(companies[symbol],day),
    dividends:symbol=>hasDividendCalendar(packets[symbol],stamp),
    foreign:symbol=>onDay.foreign.has(symbol),proprietary:symbol=>onDay.proprietary.has(symbol),
  };
  return (Object.keys(sourceNames) as SourceKind[]).map(source=>{
    const missing=scope.filter(symbol=>!complete[source](symbol));
    const date=scope.reduce((best,symbol)=>{
      const date=latest[source](symbol)??'';
      return date>best?date:best;
    },'');
    return {source,date,missing,total:scope.length,complete:scope.length-missing.length};
  });
}
