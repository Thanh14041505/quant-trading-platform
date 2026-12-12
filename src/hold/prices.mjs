import {needsCloseRefresh} from '../session-clock.mjs';
import {isIsoDay,today} from './catalog.mjs';
import {normalizeProviderPrices} from '../provider-prices.mjs';

export function normalizeHoldPrices(symbol, rows, asOf=today()) {
 return normalizeProviderPrices(symbol, rows, asOf);
}
export function hasRequestedHistory(feed,bars,now=Date.now()){
 return !!feed&&Array.isArray(feed.candles)&&feed.candles.length>0&&Number.isFinite(feed.fetchedAt)&&!needsCloseRefresh(feed,now)&&now>=feed.fetchedAt&&now-feed.fetchedAt<6*3600000&&!/DEMO/i.test(feed.source)&&(feed.candles.length>=bars||(feed.requestedBars===bars&&feed.requestComplete===true));
}
/** Sequential page reader; transport is injected so cancellation/cache/limits remain centralized. */
export async function readPricePages(symbol,bars,readPage,onPage=()=>{},signal,allowPartial=false){
 if(!/^[A-Z][A-Z0-9]{1,7}$/.test(symbol)||![400,800,1000,2000,3000].includes(bars))throw Error('Mã hoặc số phiên không hợp lệ.');
 const rows=[],evidence=[];let oldest=null,sourceHistoryComplete=false,failure=null;
 for(let page=1;page<=Math.ceil(bars/400);page++){
  signal?.throwIfAborted();let response;
  try{response=await readPage({action:'pricehistory',symbols:symbol,bars:String(bars),page:String(page)});}catch(e){if(!allowPartial||signal?.aborted||[401,403,429].includes(e.status))throw e;failure=e.message;break;}
  if(!Array.isArray(response.data)||Number(response.currentPage)!==page)throw Error('Sai trang price history.');
  const valid=response.data.filter(r=>isIsoDay(r.date));
  if(valid.length){const dates=valid.map(r=>r.date).sort(),newest=dates.at(-1);if(oldest!=null&&newest>=oldest)throw Error('Price history lặp/chồng trang; không công bố đủ lịch sử.');oldest=dates[0];}
  rows.push(...response.data);evidence.push({sourceUrl:response.sourceUrl,fetchedAt:response.fetchedAt,currentPage:page,totalElements:response.totalElements??null,totalPages:response.totalPages??null,rejected:response.rejected||0,cached:response.cached||response.clientCached||false});
  onPage({symbol,page,maxPages:Math.min(response.totalPages??8,Math.ceil(bars/(response.size||400))),received:rows.length});
  if(response.complete===true){sourceHistoryComplete=true;break;}
  if(rows.length>=bars)break;
 }
 signal?.throwIfAborted();
 return {rows,evidence,sourceHistoryComplete,failure};
}
export async function readHoldPriceHistory(symbol,bars,readPage,onPage=()=>{},signal){
 const {rows,evidence,sourceHistoryComplete,failure}=await readPricePages(symbol,bars,readPage,onPage,signal,true);
 const normalized=normalizeHoldPrices(symbol,rows),candles=normalized.candles.slice(-bars),requestComplete=!failure&&(candles.length>=bars||sourceHistoryComplete);
 return {...normalized,candles,source:'VNDirect Finfo · Hold OHLCV',fetchedAt:Math.min(...evidence.map(r=>r.fetchedAt)),cached:evidence.every(r=>r.cached),frequency:'D1',requestedBars:bars,receivedBars:candles.length,historyPartial:candles.length<bars,requestComplete,sourceHistoryComplete,historyError:failure,provenance:evidence,warnings:[...(failure?[`Lịch sử bị ngắt: ${failure}. Không dùng phần cache này thay cho yêu cầu lịch sử sâu.`]:[]),...(normalized.rejected?[`Loại ${normalized.rejected} nến không hợp lệ.`]:[])]};
}
