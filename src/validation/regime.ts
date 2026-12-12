import {EXACT_SMART_PRESETS} from '../smart-filters';
import type {Analysis} from '../model';
import {groups,partition,type Horizon,type Segment} from './statistics';

export const marketNames:Record<string,string>={STRONG_BULL:'Tăng mạnh',BULL:'Tăng',SIDEWAYS:'Đi ngang',
 BEAR:'Giảm',STRONG_BEAR:'Giảm mạnh',UNKNOWN:'Thiếu dữ liệu'};
export const ruleNames:Record<string,string>={
 ...groups,...Object.fromEntries(EXACT_SMART_PRESETS.map(p=>['D/'+p.id,'D · '+p.name])),
};
export function triggered(a:Analysis){
 if(a.row.status!=='OK'||a.scanGates?.length||a.feed.candles.at(-1)!.volume<=0)return [];
 const rules=a.smartSnapshot?.reads.D;
 return EXACT_SMART_PRESETS.flatMap(({id})=>{
  const r=rules?.[id];
  return r?.trigger&&!r.provisional&&r.knownAt===a.feed.sessionDate?['D/'+id]:[];
 });
}
type Result={state:'COMPLETE';net:number;benchmark:number;mae:number;mfe:number;stress:number}
 |{state:'MISSING'|'NO_TRADE'|'PENDING'|'BOUNDARY'};
export interface RegimeSignal {
 symbol:string;date:string;index:number;market:string;segment:Segment;ids:string[];
 results:Partial<Record<Horizon,Result>>;
}
export function horizonResult(index:number,n:number,h:Horizon,get:()=>Result):Result{
 if(index+h>=n)return {state:'PENDING'};
 if(partition(index,n)!==partition(index+h,n))return {state:'BOUNDARY'};
 const m=get();
 if(m.state!=='COMPLETE')return m;
 return {state:m.state,net:m.net,benchmark:m.benchmark,mae:m.mae,mfe:m.mfe,stress:m.stress};
}

const avg=(v:number[])=>v.length?v.reduce((a,b)=>a+b,0)/v.length:null;
export function regimeStats(rows:RegimeSignal[],h:Horizon){
 const net:number[]=[],stress:number[]=[],mae:number[]=[],mfe:number[]=[],alpha:number[]=[];
 const symbols=new Set<string>(),byDate=new Map<number,number[]>(),incomplete=new Set<number>();
 let missing=0,pending=0,purged=0;
 for(const r of rows){
  const value=r.results[h];
  if(!value||value.state!=='COMPLETE'){
   incomplete.add(r.index);
   if(value?.state==='BOUNDARY')purged++;
   else if(value?.state==='PENDING')pending++;
   else missing++;
   continue;
  }
  symbols.add(r.symbol);net.push(value.net);alpha.push(value.net-value.benchmark);stress.push(value.stress);
  mae.push(value.mae);mfe.push(value.mfe);
  if(!byDate.has(r.index))byDate.set(r.index,[]);
  byDate.get(r.index)!.push(value.net);
 }
 const baskets:number[]=[];
 let through=-1;
 for(const [index,values] of [...byDate].sort(([a],[b])=>a-b)){
  if(index<through||incomplete.has(index))continue;
  baskets.push(avg(values)!);through=index+h;
 }
 const n=net.length;
 net.sort((a,b)=>a-b);
 return {n,total:rows.length,dates:byDate.size,symbols:symbols.size,missing,pending,purged,
  net:avg(net),win:n?100*net.filter(v=>v>0).length/n:null,excess:avg(alpha),stress:avg(stress),
  median:n?(net[Math.floor((n-1)/2)]+net[Math.floor(n/2)])/2:null,
  mae:avg(mae),mfe:avg(mfe),periods:baskets.length,basketNet:avg(baskets),
  thin:n<30||baskets.length<5||symbols.size<3};
}

// Describe every recorded rule, including those with zero mature results in this market.
export function regimeTable(rows:RegimeSignal[],segment:Segment,h:Horizon,market:string){
 const byId=new Map<string,RegimeSignal[]>();
 for(const r of rows)for(const id of r.ids){
  if(!byId.has(id))byId.set(id,[]);
  if(r.segment===segment&&(market==='ALL'||r.market===market))byId.get(id)!.push(r);
 }
 return [...byId].map(([id,list])=>({id,...regimeStats(list,h)}))
  .sort((a,b)=>b.n-a.n||a.id.localeCompare(b.id));
}
