import type {Feed} from './model';
import {needsVndirectBasis,scannerPrices,vndirectPriceUrl} from './provider-prices.mjs';
import {vnToday,vnDateFromUnix} from './quant/dates';
import {needsCloseRefresh} from './session-clock.mjs';
import {validateLiveFeed} from './snapshots';

export const legacyApiHint='API /api/market thiếu cơ sở giá VNDirect. Hãy khởi động lại máy chủ Node sau khi cập nhật mã nguồn.';

// Only a stale local Node process needs this bridge. A hosted site should
// update its server, never send the viewer's watchlist to a third party.
export function localRecoveryAllowed() {
  return typeof location==='undefined'||['localhost','127.0.0.1','[::1]'].includes(location.hostname);
}

export function createMarketReader(bars:number,signal:AbortSignal,onLegacy?:()=>void) {
  let notified=false;
  let unavailable:Error|undefined;
  return async (symbol:string,feed?:Feed):Promise<Feed>=>{
    signal.throwIfAborted();
    if(feed){
      validateLiveFeed(symbol,feed);
      if(!needsVndirectBasis(symbol,feed))return feed;
    }
    if(!localRecoveryAllowed())throw Object.assign(Error(legacyApiHint),{fatal:true});
    if(!notified){notified=true;onLegacy?.();}
    if(unavailable)throw unavailable;
    const fetchedAt=Date.now();
    try {
      // No app credentials, referrer or cookies go to VNDirect. Never relabel
      // old candles or splice together two different adjustment bases.
      const response=await fetch(vndirectPriceUrl(symbol,bars),{
        credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
        signal:AbortSignal.any([signal,AbortSignal.timeout(16000)]),
      });
      if(!response.ok){
        const error=Error('VNDirect HTTP '+response.status+'. '+legacyApiHint);
        if([401,403,429].includes(response.status))unavailable=Object.assign(error,{fatal:true,status:response.status,retryAfter:response.headers.get('Retry-After')});
        if([404,405].includes(response.status))unavailable=error;
        throw error;
      }
      const page=await response.json();
      signal.throwIfAborted();
      if(!Array.isArray(page.data)||Number(page.currentPage)!==1||page.data.length>bars||
        (page.data.length<bars&&(Number(page.totalPages)>1||Number(page.totalElements)>page.data.length)))
        throw Error('Thiếu trang lịch sử VNDirect.');
      const prices=scannerPrices(symbol,page.data,bars,vnToday(),fetchedAt);
      const {candles,sessionDate}=prices;
      const result:Feed={
        ...prices,source:'VNDirect',frequency:'D1',fetchedAt,cached:false,
        fallbackReason:'Lấy trực tiếp từ VNDirect do máy chủ local thiếu cơ sở giá.',
        jumps:candles.filter((bar,i)=>i>0&&Math.abs(bar.close/candles[i-1].close-1)>.2)
          .map(bar=>vnDateFromUnix(bar.time)),
      };
      validateLiveFeed(symbol,result);
      if((feed&&sessionDate<feed.sessionDate)||needsCloseRefresh(result,Date.now()))
        throw Error('Lịch sử thay thế cũ hơn phiên yêu cầu hoặc chưa chốt phiên.');
      return result;
    }catch(error){
      signal.throwIfAborted();
      // A blocked browser transport must not fan out across the watchlist.
      if(error instanceof TypeError||error instanceof SyntaxError)
        unavailable=Object.assign(Error('Trình duyệt không tải được lịch sử VNDirect. '+legacyApiHint),{fatal:true});
      throw unavailable??error;
    }
  };
}
