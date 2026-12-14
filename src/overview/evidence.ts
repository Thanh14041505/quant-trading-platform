import {metricValue} from '../hold/engine.mjs';
import {participantHistory,type ParticipantHistoryRow} from '../institutional/participant-history';
import {vnDateFromUnix} from '../quant/dates';
import type {Candle} from '../quant/types';

export function cachedParticipants(rows:ParticipantHistoryRow[],symbols:string[],benchmark:Candle[],asOf:string) {
  if(!rows.length)return null;
  const end=Date.parse(asOf+'T00:00:00+07:00')+86400000;
  const calendar=benchmark.slice(-40).map(b=>vnDateFromUnix(b.time));
  const available=(at?:number|null)=>at==null||at<end;
  // Keep each actor independent when one publication arrived after the viewed day.
  const dated=rows.filter(r=>r.date>=calendar[0]&&r.date<=asOf).map(r=>({
    ...r,f:available(r.fSource?.publishedAt)?r.f:null,p:available(r.pSource?.publishedAt)?r.p:null,
  }));
  return participantHistory({rows:dated,symbols,calendar,asOf});
}

interface Company {
  symbol:string;
  fetchedAt:number;
  ratios?:Record<string,{date:string;value:number;publicationDate?:string}|null>;
}

export function holdMetrics(bundle:Company|undefined,symbol:string,asOf:string,clock:number) {
  if(!bundle||bundle.symbol!==symbol||!(bundle.fetchedAt>0&&bundle.fetchedAt<=clock)
    ||bundle.fetchedAt>=Date.parse(asOf+'T00:00:00+07:00')+86400000)return null;
  const daily=(key:string)=>bundle.ratios?.[key]?.date===asOf?metricValue(bundle,key,asOf):null;
  const roe:number|null=metricValue(bundle,'roe',asOf);
  const pe:number|null=daily('pe'),pb:number|null=daily('pb');
  return roe===null&&pe===null&&pb===null?null:{symbol,roe,pe,pb};
}
