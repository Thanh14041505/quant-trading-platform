import type {Analysis} from '../model';
import type {DecisionRun} from '../decision/record';
import {fingerprint} from '../decision/snapshot';
import type {RecommendReport} from '../recommend/engine';
import type {ParticipantHistory} from '../institutional/participant-history';

export interface CloseDigest {
 id:string;day:string;observedAt:number;cohort:string;market:string|null;
 symbols:Record<string,{eligible:boolean|null;close:number|null;support:number|null;foreign:number|null}>;
 ranks:Record<string,number>;
}

export function closeDigest(run:DecisionRun,report:RecommendReport,analyses:readonly Analysis[],
 flow:ParticipantHistory,observedAt:number):CloseDigest|null{
 const day=run.snapshot.asOf;
 if(run.snapshot.mode!=='live'||!day||!run.snapshot.cutoffICT||report.asOf!==day||report.provisional)return null;
 const byCode=new Map(analyses.map(result=>[result.row.symbol,result]));
 const symbols=Object.fromEntries(run.records.map(record=>{
  const result=byCode.get(record.symbol);
  const valid=result?.feed.sessionDate===day&&!result.priceBasis?.provisional&&!result.priceBasis?.needsRefresh;
  return [record.symbol,{
   eligible:record.finalStatus==='UNKNOWN'?null:record.finalStatus==='READY'||record.finalStatus==='PROBE',
   close:valid?record.price:null,support:valid?result.technical.nearestSupport?.value??null:null,
   foreign:flow.asOf===day?flow.bySymbol[record.symbol]?.windows[1].foreign.net??null:null,
  }];
 }));
 const ranks=Object.fromEntries(report.sectorFlow.flatMap(sector=>sector.rank==null?[]:[[sector.name,sector.rank]]));
 const snapshot={day,cohort:run.snapshot.scope.slice().sort().join(','),market:report.regime==='UNKNOWN'?null:report.regime,symbols,ranks};
 // Lưu thêm revision khi nguồn bổ sung thay đổi. Dữ liệu cũ vẫn đọc lại được.
 return {id:day+'/'+fingerprint(snapshot),observedAt,...snapshot};
}

export function digestChanges(previous:CloseDigest,current:CloseDigest){
 const newlyEligible:string[]=[],breaks:{symbol:string;support:number}[]=[],foreign:{symbol:string;positive:boolean}[]=[];
 for(const [symbol,next] of Object.entries(current.symbols)){
  const prior=previous.symbols[symbol];
  if(!prior)continue;
  if(prior.eligible===false&&next.eligible===true)newlyEligible.push(symbol);
  if(prior.close!=null&&prior.support!=null&&next.close!=null&&prior.close>=prior.support&&next.close<prior.support)
   breaks.push({symbol,support:prior.support});
  if(prior.foreign!=null&&next.foreign!=null&&prior.foreign*next.foreign<0)foreign.push({symbol,positive:next.foreign>0});
 }
 const ranks=Object.entries(current.ranks).flatMap(([name,to])=>{
  const from=previous.ranks[name];
  return from!=null&&from!==to?[{name,from,to}]:[];
 }).sort((a,b)=>Math.abs(b.to-b.from)-Math.abs(a.to-a.from)||a.name.localeCompare(b.name));
 const market=current.market&&previous.market&&current.market!==previous.market?{from:previous.market,to:current.market}:null;
 return {newlyEligible,breaks,foreign,ranks,market};
}
