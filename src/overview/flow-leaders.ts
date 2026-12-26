import type {Feed} from '../model';
import {flowPersistence} from '../money-flow/flow-persistence';
import {vnDateFromUnix} from '../quant/dates';
import {LIQUIDITY} from '../liquidity';

export type FlowLeader={symbol:string;score:number;up:number;down:number;sessions:number;coverage:string};

export function flowLeaders(symbols:readonly string[],feeds:Record<string,Feed>,benchmark:readonly {time:number}[],clock:number,limit=5){
 const calendar=benchmark.map(b=>vnDateFromUnix(b.time));
 let missing=0,illiquid=0;
 const rows=symbols.flatMap(symbol=>{
  const {windows,stage}=flowPersistence(feeds[symbol],calendar,clock);
  // Mới vào dùng 5 phiên, hai nhóm bền dùng 20. Không xếp lẫn điểm khác kỳ.
  const w=windows[stage==='NEW'?5:20];
  if(w.score==null||w.turnover==null||!w.covered||stage==='MISSING'){missing++;return [];}
  if(w.turnover/w.covered<LIQUIDITY.shortlist){illiquid++;return [];}
  const coverage=Object.values(windows).map(x=>x.covered+'/'+x.expected).join(' · ');
  return [{symbol,score:w.score,up:w.positive,down:w.negative,sessions:w.expected,stage,coverage}];
 });
 function rank(stage:'PERSISTENT'|'NEW'|'DISTRIBUTION',sign:number){
  return rows.filter(r=>r.stage===stage&&r.score*sign>0)
   .sort((a,b)=>(b.score-a.score)*sign||a.symbol.localeCompare(b.symbol)).slice(0,limit);
 }
 return {inflow:rank('PERSISTENT',1),fresh:rank('NEW',1),outflow:rank('DISTRIBUTION',-1),missing,illiquid};
}
