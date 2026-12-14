import {liquidity20} from './liquidity';
import type {Analysis} from './model';
import type {ScanRelativeRow} from './workspace/scan-relative';
import {isBaseView} from './views';
function rankedBase(a:Analysis,filter:string){
 const s=a.shortBase,f=a.accumulation;
 if(filter==='baseWatch'||filter==='baseFailed')return {rank:0,days:s?.days??0};
 if(filter==='baseFib')return {rank:f.state==='BASE'?0:f.extended?3:2,days:f.days};
 if(filter!=='baseExit'&&(s?.state==='PREPARE'||f.state==='BASE'))
  return {rank:0,days:Math.max(s?.state==='PREPARE'?s.days:0,f.state==='BASE'?f.days:0)};
 if(s?.matched&&s.state!=='PREPARE')return {rank:s.extended?3:s.state==='BREAKOUT'?1:2,days:s.days};
 return {rank:f.extended?3:2,days:f.days};
}
export function turnover20(a:Analysis){return (a.liquidity??liquidity20(a.feed,a.feed.candles,a.feed.fetchedAt)).avgValue20??0;}
const quietKey=(a:Analysis,id?:string)=>{const ids=id==='QUIET_RANGE'||id==='QUIET_FIB'?[id] as const:['QUIET_RANGE','QUIET_FIB'] as const;const q=ids.map(id=>a.smartSnapshot?.reads.D[id]).filter(r=>r?.buy&&r.quiet).map(r=>r!.quiet!).sort((x,y)=>y.lowRun-x.lowRun||x.location-y.location)[0];return {days:q?.lowRun??0,location:q?.location??Infinity};};
export const quietCompare=(a:Analysis,b:Analysis,id?:string)=>quietKey(b,id).days-quietKey(a,id).days||quietKey(a,id).location-quietKey(b,id).location||turnover20(b)-turnover20(a)||a.row.symbol.localeCompare(b.row.symbol);
export function sortAnalyses(a:Analysis,b:Analysis,sort:string,filter:string,focusOrder:Map<string,number>,quietId?:string,relative?:Readonly<Record<string,ScanRelativeRow>>){
 if(sort==='scan5'||sort==='scan10'||sort==='scan20'){
  const days=sort==='scan5'?5:sort==='scan10'?10:20;
  const excess=(row:Analysis)=>relative?.[row.row.symbol]?.horizons[days]?.excessPp ?? -Infinity;
  return excess(b)-excess(a)||strengthOrder(a,b);
 }
 if(sort==='quiet')return quietCompare(a,b,quietId);if(sort==='value20')return turnover20(b)-turnover20(a)||a.row.symbol.localeCompare(b.row.symbol);if(sort==='rr')return (b.ticket?.netRR??-1)-(a.ticket?.netRR??-1);if(sort==='symbol')return a.row.symbol.localeCompare(b.row.symbol);if(sort==='score')return strengthOrder(a,b);if(filter==='focus')return (focusOrder.get(a.row.symbol)??999)-(focusOrder.get(b.row.symbol)??999);if(isBaseView(filter)){const x=rankedBase(a,filter),y=rankedBase(b,filter);return x.rank-y.rank||y.days-x.days||a.row.symbol.localeCompare(b.row.symbol);}return strengthOrder(a,b);
}

function strengthOrder(a:Analysis,b:Analysis){return (b.strength?.score??(b.strength?-1:b.score))-(a.strength?.score??(a.strength?-1:a.score))||turnover20(b)-turnover20(a)||a.row.symbol.localeCompare(b.row.symbol);}
