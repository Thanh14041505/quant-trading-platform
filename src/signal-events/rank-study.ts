import {marketLiquidity,rankIdeas,type Liquidity} from '../overview/impact';
import {overviewMarket} from '../overview/market';
import {parseWatchlist,type Feed,type Settings} from '../model';
import {strategyKey as settingsKey} from '../desk/settings-key';
import type {RecommendReport} from '../recommend/engine';
import type {ForwardSignal,Outcome} from './forward';

export const PAIRS='tplus-amihud-pairs-v1';
export function pairRanks(tickets:ForwardSignal[],liquidity:Liquidity){
  const {baseline,adjusted}=rankIdeas(tickets,liquidity);
  return {baseline:baseline.slice(0,2),adjusted:adjusted.slice(0,2)};
}
export function capturePair(tickets:ForwardSignal[],report:RecommendReport,feeds:Record<string,Feed>,settings:Settings){
  if(!tickets.length||report.provisional||tickets.length!==report.issued?.length)return;
  const scope=parseWatchlist(settings.watchlist).sort();
  const market=overviewMarket(feeds,scope,{},false);
  if(market.asOf!==report.asOf||scope.filter(s=>report.tplusExecution.has(s)).length<scope.length*.7||
     tickets.some(t=>!market.quotes.some(q=>q.symbol===t.symbol)))return;
  const liquidity=marketLiquidity(market,feeds,false);
  const session=report.asOf;
  return {id:JSON.stringify([session,scope,settingsKey(settings)]),session,observedAt:tickets[0].observedAt,
    ratio:liquidity.ratio,...pairRanks(tickets,liquidity)};
}
export type Pair=NonNullable<ReturnType<typeof capturePair>>;
export function summarize(results:Outcome[]){
  const closed=results.filter(r=>r.state==='CLOSED');
  const returns=closed.map(r=>r.netPct).sort((a,b)=>a-b);
  const complete=closed.length+results.filter(r=>r.state==='NO_FILL').length;
  return {complete,closed:closed.length,fill:complete?100*closed.length/complete:null,
    net:complete?returns.reduce((a,b)=>a+b,0)/complete:null,
    worst:returns[0]??null,deferred:closed.filter(r=>r.deferred).length};
}
export function comparePairs(pairs:Pair[],score:(t:ForwardSignal)=>Outcome){
  const baseline:Outcome[]=[],adjusted:Outcome[]=[];
  let complete=0,changed=0,locked=0;
  for(const pair of pairs){
    const a=pair.baseline.map(score),b=pair.adjusted.map(score);
    const outcomes=[...a,...b];
    if(outcomes.some(r=>r.state==='LOCKED'))locked++;
    if(outcomes.some(r=>r.state!=='CLOSED'&&r.state!=='NO_FILL'))continue;
    complete++;
    if(pair.baseline.some(t=>!pair.adjusted.some(other=>other.symbol===t.symbol)))changed++;
    baseline.push(...a);
    adjusted.push(...b);
  }
  return {complete,changed,locked,baseline:summarize(baseline),adjusted:summarize(adjusted)};
}
