import {isIsoDay,today} from './catalog.mjs';
const isIndex=s=>s==='VNINDEX'||s==='VN30';
const tuple=r=>[r.open,r.high,r.low,r.close,r.volume];
/** No row-by-row mixing between adjusted stock OHLC and raw OHLC. */
export function normalizeHoldPrices(symbol,rows,asOf=today()){
 const index=isIndex(symbol),factor=index?1:1000,days=new Map();let rejected=0;
 for(const r of rows){
  if(r.code!==symbol)throw Error('Price history trả sai mã.');
  if(!isIsoDay(r.date)||r.date>asOf){rejected++;continue;}
  const fields=index?[r.open,r.high,r.low,r.close]:[r.adOpen,r.adHigh,r.adLow,r.adClose];
  if(!fields.every(v=>typeof v==='number'&&Number.isFinite(v)&&v>0))throw Error(index?'Thiếu OHLC chỉ số hợp lệ.':'Thiếu adjusted OHLC: không trộn giá thô với giá điều chỉnh để backtest.');
  const [open,high,low,close]=fields.map(v=>v*factor),volume=r.nmVolume??r.accumulatedVol;
  if(typeof volume!=='number'||!Number.isFinite(volume)||volume<0||high<Math.max(open,close,low)||low>Math.min(open,close)){rejected++;continue;}
  const candle={time:Date.parse(r.date+'T07:00:00+07:00')/1000,open,high,low,close,volume};
  const previous=days.get(r.date);if(previous&&tuple(previous).some((v,i)=>v!==tuple(candle)[i]))throw Error(`OHLCV xung đột tại ${r.date}; cần tải lại dữ liệu nhất quán.`);
  days.set(r.date,candle);
 }
 const candles=[...days.values()].sort((a,b)=>a.time-b.time);
 if(candles.length<60)throw Error(`Chỉ có ${candles.length} nến OHLCV hợp lệ, cần ít nhất 60.`);
 const lastDate=new Date(candles.at(-1).time*1000).toLocaleDateString('en-CA',{timeZone:'Asia/Ho_Chi_Minh'}),age=(Date.parse(asOf+'T12:00:00Z')-Date.parse(lastDate+'T12:00:00Z'))/86400000;
 if(age>10||age<0)throw Error(`Giá ${symbol} không còn mới: ${lastDate}.`);
 return {candles,rejected,sessionDate:lastDate,priceBasis:index?'INDEX_RAW':'ADJUSTED_OHLC',unit:index?'INDEX_POINTS':'VND',volumeUnit:'shares'};
}
export function hasRequestedHistory(feed,bars,now=Date.now()){
 return !!feed&&Array.isArray(feed.candles)&&feed.candles.length>0&&Number.isFinite(feed.fetchedAt)&&now>=feed.fetchedAt&&now-feed.fetchedAt<6*3600000&&!/DEMO/i.test(feed.source)&&(feed.candles.length>=bars||(feed.requestedBars===bars&&feed.requestComplete===true));
}
/** Sequential page reader; transport is injected so cancellation/cache/limits remain centralized. */
export async function readHoldPriceHistory(symbol,bars,readPage,onPage=()=>{},signal){
 if(!/^[A-Z][A-Z0-9]{1,7}$/.test(symbol)||![400,800,1000,2000,3000].includes(bars))throw Error('Mã hoặc lịch sử Hold không hợp lệ.');
 const rows=[],evidence=[];let oldest=null,sourceHistoryComplete=false,failure=null;
 for(let page=1;page<=Math.ceil(bars/400);page++){
  signal?.throwIfAborted();let response;
  try{response=await readPage({action:'pricehistory',symbols:symbol,page:String(page)});}catch(e){if(signal?.aborted||[401,403,429].includes(e.status))throw e;failure=e.message;break;}
  if(!Array.isArray(response.data)||Number(response.currentPage)!==page)throw Error('Sai trang price history.');
  const valid=response.data.filter(r=>isIsoDay(r.date));
  if(valid.length){const dates=valid.map(r=>r.date).sort(),newest=dates.at(-1);if(oldest!=null&&newest>=oldest)throw Error('Price history lặp/chồng trang; không công bố đủ lịch sử.');oldest=dates[0];}
  rows.push(...response.data);evidence.push({sourceUrl:response.sourceUrl,fetchedAt:response.fetchedAt,currentPage:page,totalElements:response.totalElements??null,totalPages:response.totalPages??null,rejected:response.rejected||0,cached:response.cached||response.clientCached||false});
  onPage({symbol,page,maxPages:Math.ceil(bars/400),received:rows.length});
  if(response.complete===true){sourceHistoryComplete=true;break;}
  if(rows.length>=bars)break;
 }
 signal?.throwIfAborted();
 const normalized=normalizeHoldPrices(symbol,rows),candles=normalized.candles.slice(-bars),requestComplete=!failure&&(candles.length>=bars||sourceHistoryComplete);
 return {...normalized,candles,source:'VNDirect Finfo · Hold OHLCV',fetchedAt:Math.min(...evidence.map(r=>r.fetchedAt)),cached:evidence.every(r=>r.cached),frequency:'D1',requestedBars:bars,receivedBars:candles.length,historyPartial:candles.length<bars,requestComplete,sourceHistoryComplete,historyError:failure,provenance:evidence,warnings:[...(failure?[`Lịch sử bị ngắt: ${failure}. Không dùng phần cache này thay cho yêu cầu lịch sử sâu.`]:[]),...(normalized.rejected?[`Loại ${normalized.rejected} nến không hợp lệ.`]:[])]};
}
