import type {Comparison,Metrics} from './backtest';
export type RankKey='netReturnPct'|'trades'|'winRate'|'wilsonLow'|'maxDrawdownPct'|'expectancy'|'sharpe';
export function compareMetric(a:Metrics,b:Metrics,key:RankKey,descending=true){const x=a[key],y=b[key];if(x==null||!Number.isFinite(x))return y==null||!Number.isFinite(y)?0:1;if(y==null||!Number.isFinite(y))return -1;return descending?y-x:x-y;}
export function rankedComparisons(rows:Comparison[],key:RankKey='netReturnPct',descending=true){return [...rows].sort((a,b)=>compareMetric(a.test.metrics,b.test.metrics,key,descending)||b.test.metrics.trades-a.test.metrics.trades||a.family.localeCompare(b.family)).map((r,i)=>({...r,rank:i+1}));}
