import type {Comparison,Metrics} from './backtest';
export type RankKey='netReturnPct'|'trades'|'winRate'|'wilsonLow'|'maxDrawdownPct'|'expectancy'|'sharpe';
export function compareMetric(a:Metrics,b:Metrics,key:RankKey,descending=true){const x=a[key],y=b[key];if(x==null||!Number.isFinite(x))return y==null||!Number.isFinite(y)?0:1;if(y==null||!Number.isFinite(y))return -1;return descending?y-x:x-y;}
export function rankedComparisons(rows:Comparison[],key:RankKey='netReturnPct',descending=true){
 return [...rows].sort((a,b)=>Number(b.qualified)-Number(a.qualified)
  ||compareMetric(a.train.metrics,b.train.metrics,key,descending)
  ||b.train.metrics.trades-a.train.metrics.trades||a.family.localeCompare(b.family))
  // Keep even lazy holdout fields opaque while assigning ranks.
  .map((r,i):Comparison=>Object.defineProperties({rank:i+1} as Comparison,
    {...Object.getOwnPropertyDescriptors(r),rank:{value:i+1,enumerable:true,writable:true}}));
}
