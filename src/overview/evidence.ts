import {metricValue} from '../hold/engine.mjs';
import {historyRows} from '../hold/history.mjs';
import {ratioRead} from '../hold/client.mjs';
import {isIsoDay} from '../hold/catalog.mjs';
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

type Multiple='pe'|'pb';
interface Ratio {date:string;value:number;publicationDate?:string|null}
interface Company {
  symbol:string;
  fetchedAt:number;
  ratios?:Record<string,Ratio|null>;
  history?:Partial<Record<Multiple,{series?:{dates:string[];values:number[]};rows?:unknown[];error?:string;truncated?:boolean}>>;
  ratioAudit?:Partial<Record<Multiple,{state?:string}>>;
}
export interface Metrics {
  symbol:string;roe:number|null;
  pe:Ratio|null;pb:Ratio|null;
}

function multiple(item:Ratio|null|undefined,key:Multiple,asOf:string):Ratio|null{
  if(!item||item.publicationDate!=null&&(!isIsoDay(item.publicationDate)||item.publicationDate>asOf))return null;
  const value=metricValue({ratios:{[key]:item}},key,asOf);
  return value==null?null:{date:item.date,value};
}

export function datedRatio(rows:{reportDate:string}[],symbol:string,key:Multiple,asOf:string) {
  const result=ratioRead({rows:rows.filter(r=>r?.reportDate<=asOf),responses:[]},symbol,key);
  return multiple(result.item,key,asOf);
}

export function holdMetrics(bundle:Company|undefined,symbol:string,asOf:string,clock:number):Metrics|null {
  if(!bundle||bundle.symbol!==symbol||!(bundle.fetchedAt>0&&bundle.fetchedAt<=clock)
    ||bundle.fetchedAt>=Date.parse(asOf+'T00:00:00+07:00')+86400000)return null;
  function daily(key:Multiple){
    if(bundle?.ratioAudit?.[key]?.state==='conflict')return null;
    const current=multiple(bundle?.ratios?.[key],key,asOf);
    const history=bundle?.history?.[key],series=history?.series;
    if(current?.date===asOf||!history||history.error||history.truncated||
       (series?(!Array.isArray(series.dates)||!Array.isArray(series.values)||series.dates.length!==series.values.length)
              :!Array.isArray(history.rows)))return current;
    const saved=datedRatio(historyRows(history,symbol,key),symbol,key,asOf);
    return saved&&(!current||saved.date>current.date)?saved:current;
  }
  const roe:number|null=metricValue(bundle,'roe',asOf);
  const pe=daily('pe'),pb=daily('pb');
  return roe===null&&pe===null&&pb===null?null:{symbol,roe,pe,pb};
}

export function mergeDaily(row:Metrics,rows:{reportDate:string}[],asOf:string){
  for(const key of ['pe','pb'] as const){
    const next=datedRatio(rows,row.symbol,key,asOf);
    if(next&&(!row[key]||next.date>=row[key].date))row[key]=next;
  }
}
