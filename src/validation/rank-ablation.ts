import {ranks,spearman} from './statistics';

export const rankAblationProtocol={id:'RS-PAIRED-1',minimum:3,top:.2,weights:[.5,.25,.25],
 horizonBasis:'NEXT_OPEN_TO_NTH_CLOSE',cohort:'MATCHED_COMPLETE_RETURN'} as const;
interface Row {symbol:string;pattern:number|null;rs20:number|null;rs60:number|null;excess:number}
const average=(xs:number[])=>xs.reduce((n,v)=>n+v,0)/xs.length;

export function pairedRank(rows:readonly Row[]){
 const common=rows.filter(r=>[r.pattern,r.rs20,r.rs60,r.excess].every(v=>v!==null&&Number.isFinite(v)));
 if(common.length<rankAblationProtocol.minimum)return null;
 const base=ranks(common.map(r=>r.pattern!)),r20=ranks(common.map(r=>r.rs20!)),r60=ranks(common.map(r=>r.rs60!));
 const [a,b,c]=rankAblationProtocol.weights;
 const adjusted=base.map((v,i)=>a*v+b*r20[i]+c*r60[i]);
 const excess=common.map(r=>r.excess);
 const equal=average(excess);
 const count=Math.ceil(common.length*rankAblationProtocol.top);
 const score=(rank:number[])=>{
  const pick=common.map((r,i)=>({...r,rank:rank[i]})).sort((x,y)=>y.rank-x.rank||x.symbol.localeCompare(y.symbol)).slice(0,count);
  // A constant rank has no predictive ordering and no top bucket.
  if(Math.max(...rank)===Math.min(...rank))return {ic:null,topVsEqualPct:null,top:[]};
  return {ic:spearman(rank,excess),topVsEqualPct:100*(average(pick.map(r=>r.excess))-equal),top:pick.map(r=>r.symbol)};
 };
 return {symbols:common.length,baseline:score(base),withRs:score(adjusted)};
}
