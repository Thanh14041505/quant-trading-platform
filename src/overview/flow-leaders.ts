import type {Feed} from '../model';
import {flowPersistence} from '../money-flow/flow-persistence';
import {vnDateFromUnix} from '../quant/dates';
import {LIQUIDITY} from '../liquidity';

export type FlowLeader={symbol:string;score:number;up:number;down:number;sessions:number;fresh:boolean};

/**
 * Dòng tiền BỀN thay cho CMF một con số: dùng cùng phân loại với workspace Money Flow.
 * - inflow: PERSISTENT (lặp lại nhiều cửa sổ) xếp trước NEW (mới vào).
 * - outflow: DISTRIBUTION (bán lặp lại), âm sâu nhất xếp trước.
 * Bỏ mã GTGD thấp vì một phiên nhỏ cũng đủ làm lệch điểm.
 */
export function flowLeaders(symbols:readonly string[],feeds:Record<string,Feed>,benchmark:readonly {time:number}[],clock=Date.now(),limit=5){
 const calendar=benchmark.map(b=>vnDateFromUnix(b.time));
 const rows=symbols.flatMap(symbol=>{
  const read=flowPersistence(feeds[symbol],calendar,clock);
  // Cửa sổ dài nhất có điểm: thể hiện độ bền rõ nhất.
  const w=Object.values(read.windows).filter(x=>x.score!=null).sort((a,b)=>b.expected-a.expected)[0];
  if(!w||(w.turnover??0)/Math.max(1,w.covered)<LIQUIDITY.shortlist)return [];
  return [{symbol,score:w.score!,up:w.positive,down:w.negative,sessions:w.expected,fresh:read.stage==='NEW',stage:read.stage}];
 });
 return {
  inflow:rows.filter(r=>(r.stage==='PERSISTENT'||r.stage==='NEW')&&r.score>0)
   .sort((a,b)=>Number(a.fresh)-Number(b.fresh)||b.score-a.score).slice(0,limit) as FlowLeader[],
  outflow:rows.filter(r=>r.stage==='DISTRIBUTION'&&r.score<0).sort((a,b)=>a.score-b.score).slice(0,limit) as FlowLeader[],
 };
}
