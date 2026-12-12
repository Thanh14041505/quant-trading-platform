import type {Feed} from './model';
import {resource} from './hold/client.mjs';
import {readPricePages} from './hold/prices.mjs';
import {needsVndirectBasis,scannerPrices} from './provider-prices.mjs';
import {vnToday,vnDateFromUnix} from './quant/dates';
import {needsCloseRefresh} from './session-clock.mjs';
import {validateLiveFeed} from './snapshots';

export const legacyApiHint='API /api/market thiếu cơ sở giá VNDirect. Nếu chạy local, hãy khởi động lại máy chủ Node sau khi cập nhật mã nguồn.';

// One reader per scan. Never guess the adjustment from the legacy candles, or
// splice them into a replacement history. Only the independent provider rows
// contain the original raw and adjusted columns needed to make that decision.
export function createMarketReader(bars:number,apiKey:string,signal:AbortSignal,onLegacy?:()=>void) {
  let notified=false;
  let unavailable:Error|undefined;
  return async (symbol:string,feed:Feed):Promise<Feed>=>{
    signal.throwIfAborted();
    validateLiveFeed(symbol,feed);
    if(!needsVndirectBasis(symbol,feed))return feed;
    if(!notified){notified=true;onLegacy?.();}
    if(unavailable)throw unavailable;
    try {
      const {rows,evidence,sourceHistoryComplete}=await readPricePages(symbol,bars,async (input:Record<string,string>)=>{
        // The scanner persists the normalized feed once, never the raw pages for every ticker.
        const page=await resource(input,{apiKey,signal,persist:false});
        if(page.source!=='VNDirect Finfo'||page.action!=='pricehistory'||!Number.isFinite(page.fetchedAt)||
           page.fetchedAt<=0||page.fetchedAt>Date.now())throw Error('Nguồn hoặc thời gian lấy lịch sử không hợp lệ.');
        return page;
      },undefined,signal);
      if(!evidence.length||(!sourceHistoryComplete&&rows.length<bars))throw Error('Thiếu trang lịch sử giá.');
      const fetchedAt=evidence[0].fetchedAt;
      const prices=scannerPrices(symbol,rows,bars,vnToday(),fetchedAt);
      const {candles,sessionDate}=prices;
      const result:Feed={
        ...prices,source:'VNDirect',frequency:'D1',fetchedAt,cached:evidence.some(p=>p.cached),
        fallbackReason:'Đã lấy lại lịch sử qua VNDirect Finfo do API thị trường thiếu cơ sở giá.',
        jumps:candles.filter((bar,i)=>i>0&&Math.abs(bar.close/candles[i-1].close-1)>.2)
          .map(bar=>vnDateFromUnix(bar.time)),
      };
      validateLiveFeed(symbol,result);
      if(sessionDate<feed.sessionDate||needsCloseRefresh(result,Date.now()))
        throw Error('Lịch sử thay thế cũ hơn phiên yêu cầu hoặc chưa chốt phiên.');
      return result;
    }catch(error){
      signal.throwIfAborted();
      const message=error instanceof Error?error.message:String(error);
      const status=(error as {status?:number})?.status;
      if(status===401||status===403||status===429)
        unavailable=Object.assign(Error(legacyApiHint+' '+message),{fatal:true});
      if(status===404||status===405||message==='Schema API không hợp lệ.')
        unavailable=Error('Máy chủ không hỗ trợ tải lại lịch sử. Hãy khởi động lại máy chủ sau khi cập nhật.');
      throw unavailable??Error('Không xác minh được lịch sử VNDirect qua Finfo. '+message);
    }
  };
}
