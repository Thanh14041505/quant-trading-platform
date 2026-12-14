import type {Analysis,Feed} from '../model';
import type {TplusExecution} from '../recommend/engine';
import {vnDateFromUnix} from '../quant/dates';
import type {Quote} from './market';

export interface ScanInput {
  analyses:Analysis[];
  execution?:ReadonlyMap<string,TplusExecution>;
}

export function scanSummary({analyses,execution}:ScanInput,feeds:Record<string,Feed>,quotes:Quote[],asOf:string) {
  const symbols=new Set(quotes.map(q=>q.symbol));
  const strength:{symbol:string;value:number}[]=[];
  const flow:{symbol:string;value:number}[]=[];
  const counts={READY:0,PROBE:0,WAIT:0,BLOCKED:0};
  const patterns:{symbol:string;name:string;confirmed:boolean}[]=[];
  const actionable:string[]=[];
  let covered=0,eligible=0;
  for(const a of analyses){
    const symbol=a.row.symbol;
    if(!symbols.has(symbol)||a.feed!==feeds[symbol])continue;
    const score=a.strength?.score;
    if(a.row.status==='OK'&&a.strength?.asOf===asOf&&score!=null&&Number.isFinite(score))strength.push({symbol,value:score});
    const read=a.moneyFlow.reads.D20;
    if(read.ready&&vnDateFromUnix(read.asOf??0)===asOf&&read.cmf!=null&&Number.isFinite(read.cmf))
      flow.push({symbol,value:read.cmf});

    const signal=execution?.get(symbol);
    if(!signal||feeds.VNINDEX.sessionDate!==asOf||a.feed.sessionDate!==asOf||
      vnDateFromUnix(a.feed.candles.at(-1)?.time??0)!==asOf)continue;
    covered++;
    counts[signal.status]++;
    if(signal.status==='READY'||signal.status==='PROBE')actionable.push(symbol);
    if(signal.excluded)continue;
    eligible++;
    const setup=signal.structure;
    if(setup?.asOf===asOf)patterns.push({symbol,name:setup.formation.name,confirmed:setup.formation.status==='CONFIRMED'});
  }
  const byValue=(a:{symbol:string;value:number},b:typeof a)=>b.value-a.value||a.symbol.localeCompare(b.symbol);
  return {counts,covered,eligible,actionable:actionable.sort(),strength:strength.sort(byValue),flow:flow.sort(byValue),
    patterns:patterns.sort((a,b)=>Number(b.confirmed)-Number(a.confirmed)||a.symbol.localeCompare(b.symbol))};
}

export type ScanSummary=ReturnType<typeof scanSummary>;
