import type {Feed} from '../model';
import {closedDaily} from '../money-flow/pack';
import {sessionIndex,vnDateFromUnix as day} from '../quant/dates';
import type {Candle} from '../quant/types';

export const windowLabels={
 MISSING:'Thiếu lịch sử hoặc khác nguồn thực/demo',
 NO_TRADE:'Có phiên không ghi nhận giao dịch',
 PENDING:'Chưa đủ phiên VNINDEX đã đóng',
 COMPLETE:'Đủ kỳ đánh giá',
};

export function usable(b:Candle){
 return [b.open,b.close,b.high,b.low,b.volume].every(Number.isFinite)&&b.low>0&&b.volume>=0
   &&b.low<=Math.min(b.open,b.close)&&b.high>=Math.max(b.open,b.close);
}

/** Require the recorded date and the exact next N market sessions. Never slide an event past a gap. */
export function forwardWindow(feed:Feed|undefined,bm:Feed|undefined,mode:string,origin:string,recorded:string,horizon:number,allowSuspended=false){
 const missing={state:'MISSING'} as const;
 if(!feed||!bm||[feed,bm].some(f=>/DEMO/i.test(f.source)!==(mode==='demo')||!Number.isFinite(f.fetchedAt))
   ||!Number.isInteger(horizon)||horizon<1||origin>recorded)return missing;
 const stocks=closedDaily(feed.candles,feed.fetchedAt),market=closedDaily(bm.candles,bm.fetchedAt);
 const from=sessionIndex(stocks,origin),anchor=sessionIndex(market,origin);
 if(from<0||anchor<0)return missing;
 let i=from+1,k=anchor+1;
 while(i<stocks.length&&day(stocks[i].time)<=recorded)i++;
 while(k<market.length&&day(market[k].time)<=recorded)k++;
 if(k+horizon>market.length)return {state:'PENDING'} as const;
 const bars=stocks.slice(i,i+horizon),benchmark=market.slice(k,k+horizon);
 if(benchmark.some((b,j)=>!bars[j]||day(bars[j].time)!==day(b.time)||!usable(bars[j])||!usable(b)
  ||day(b.time)<=(j?day(benchmark[j-1].time):recorded)
  ||day(b.time)>day(bm.fetchedAt/1000)||day(b.time)>day(feed.fetchedAt/1000)))return missing;
 if(!allowSuspended&&bars.some(b=>b.volume===0))return {state:'NO_TRADE'} as const;
 return {state:'COMPLETE',bars,benchmark} as const;
}
