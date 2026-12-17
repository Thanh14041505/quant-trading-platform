import type {Candle} from '../quant/types';
import {fillPrice,type Exchange} from '../quant/fills';
import {closedDaily} from '../money-flow/pack';
import {vnDateFromUnix as day} from '../quant/dates';
import {dailyAtr} from '../risk-levels';
import type {Settings,Ticket} from '../model';
import {tradingCosts} from '../trading-costs';
import {sizeShares} from '../risk-sizing';

export const gapConfig={version:'GAP-1',window:3,history:250,minimum:120,quantile:.95,lower:.90,
 fallback:2.5,band:{HOSE:.07,HNX:.1,UPCOM:.15}};
export function adverseExcursion(bars:Candle[],lookback=gapConfig.history,window=gapConfig.window){
 const out:number[]=[];
 for(let i=Math.max(0,bars.length-lookback-1);i+window<bars.length;i++){
  const path=bars.slice(i+1,i+1+window);
  if(!path[0]?.volume||!path.every(b=>b.open>0&&b.low>0&&b.volume>0))continue;
  out.push(Math.max(0,1-Math.min(...path.map(b=>b.low))/path[0].open));
 }
 return out;
}
export function gapRisk(bars:Candle[],board:Exchange,clock:number){
 const c=closedDaily(bars.filter(b=>day(b.time)<=day(clock/1000)),clock);
 const x=adverseExcursion(c).sort((a,b)=>a-b);
 const cap=1-(1-gapConfig.band[board])**gapConfig.window;
 if(x.length<gapConfig.minimum){
  const atr=dailyAtr(c);
  if(!atr)return null;
  const stress=Math.min(cap,gapConfig.fallback*atr/c.at(-1)!.close);
  return {p90:stress,p95:stress,n:x.length,source:'ATR_ESTIMATE' as const};
 }
 const q=(p:number)=>Math.min(cap,x[Math.ceil(x.length*p)-1]);
 return {p90:q(gapConfig.lower),p95:q(gapConfig.quantile),n:x.length,source:'EMPIRICAL' as const};
}

export type Gap=NonNullable<ReturnType<typeof gapRisk>>;
export function sizeForGap(t:Ticket,s:Settings,gap:Gap){
 const p=t.pricing,e=p?.atCap;
 if(!e||!p?.zone)return t;
 const {slip,sellFeeRate}=tradingCosts(s);
 const stressPrice=p.zone.high*(1-gap.p95);
 // SL giữ nguyên. Trong thời gian chưa được bán, chỉ giảm số lượng nếu stress xấu hơn SL.
 const unitLoss=Math.max(e.risk,e.buy-fillPrice(stressPrice,'SELL',slip,p.rules.board)*(1-sellFeeRate));
 const shares=Math.min(t.shares,sizeShares({capital:s.capital,riskPct:s.risk,riskMultiplier:t.riskMultiplier,
  maxPositionPct:s.maxPosition,unitBuyCost:e.buy,unitLoss}));
 return {...t,shares,position:e.buy*shares,loss:unitLoss*shares,gapRisk:{...gap,stressPrice,p95Pct:100*gap.p95,
  reduction:t.shares?100*(1-shares/t.shares):0}};
}
