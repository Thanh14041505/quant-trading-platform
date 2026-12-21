import {exposure} from './exposure';
import {buildMarketMap,quadrant,sectorConclusion} from '../market-map/engine.mjs';
import {sectorRotation} from '../recommend/sector-rotation';
import {sectorGrade,type SectorRead} from '../recommend/sector-grade';
import type {ParticipantHistoryRow} from '../institutional/participant-history';
import type {Feed} from '../model';
import {closedDaily} from '../money-flow/pack';
import {vnDateFromUnix as day} from '../quant/dates';
import {readFlow,type FlowRead} from '../money-flow/real-flow';
import {moneyFlowMatchedShares} from '../money-flow/matched-share';
import {flowPersistence} from '../money-flow/flow-persistence';
import {classifyFlow} from '../money-flow/intelligence';
import {strengthRelative} from '../strength';

type Membership=Record<string,{id:string;name:string}|null|undefined>;
export function universe(feeds:Record<string,Feed>,scope:string[],membership:Membership,rows:readonly ParticipantHistoryRow[],clock:number,scale=false){
 const bm=feeds.VNINDEX;
 const index=bm?closedDaily(bm.candles,Math.min(clock,bm.fetchedAt)):[];
 const days=index.slice(-21).map(b=>day(b.time));
 const matched=moneyFlowMatchedShares(feeds,scope,days).bySymbol;
 const flow=new Map<string,FlowRead>();
 // Gom dòng ngoại/tự doanh theo mã một lần, thay vì lọc toàn bộ rows cho từng mã.
 const rowsBySymbol=new Map<string,ParticipantHistoryRow[]>();
 for(const r of rows){const list=rowsBySymbol.get(r.symbol);if(list)list.push(r);else rowsBySymbol.set(r.symbol,[r]);}
 const members=scope.flatMap(symbol=>{
  const f=feeds[symbol];if(!f||f.fetchedAt>clock||!days.length)return [];
  const c=closedDaily(f.candles,Math.min(clock,f.fetchedAt));
  if(!c.length||day(c.at(-1)!.time)!==days.at(-1))return [];
  return [{symbol,sector:membership[symbol]?.id,read:strengthRelative(c,index,5)}];
 });
 for(const {symbol,sector,read} of members){
  const peers=members.filter(p=>sector&&p.sector===sector&&p.symbol!==symbol&&p.read);
  const sector5=peers.length>=2&&read?read.stock-peers.reduce((sum,x)=>sum+x.read!.stock,0)/peers.length:null;
  const price5=read?.stock??null;
  const {state}=classifyFlow({symbol,price5,rs5:read?read.stock-read.benchmark:null,sector5,
   matched:matched[symbol],flow:flowPersistence(feeds[symbol],days,clock)});
  flow.set(symbol,readFlow(feeds[symbol],rowsBySymbol.get(symbol)??[],days,clock,state));
 }
 const sectors=new Map<string,SectorRead>();
 if(days.length&&Object.keys(membership).length){
  const changes=sectorRotation(feeds,membership,scope);
  const map=buildMarketMap(feeds,scope,membership,{asOf:days.at(-1)!});
  for(const s of map.sectors){
   const change=changes.sectors.find(r=>r.id===s.id);
   const valid=s.ready&&!s.provisional&&changes.asOf===days.at(-1)&&change&&change.count>=3;
   const changePp=valid?change!.share.changePp:null;
   const coverage=valid?Math.min(s.coverage,100*s.flowN/s.members.length,100*change!.count/change!.scopeCount):0;
   const grade=sectorGrade({coverage,n:s.n,changePp,flow:s.flow,inflow:sectorConclusion(s).inflow,
    quadrant:quadrant(s.rs,s.momentum)});
   sectors.set(s.id,{id:s.id,name:s.name,grade,changePp});
  }
 }
 const marketObservation=exposure(feeds,scope,clock);
 return {market:scale?marketObservation:null,marketObservation,flow,sectors:new Map(scope.map(symbol=>[symbol,sectors.get(membership[symbol]?.id??'')]))};
}
export type Universe=Omit<ReturnType<typeof universe>,'marketObservation'>&{marketObservation?:ReturnType<typeof exposure>};
