import {correlationGroups} from './groups.mjs';
import {buildMarketMap,correlationMatrix} from './engine.mjs';
self.onmessage=e=>{
 const {job,feeds,symbols,membership,options,correlation}=e.data;
 try{const map=buildMarketMap(feeds,symbols,membership,options),stocks=correlation.sector==='all'?map.stocks:map.stocks.filter(s=>s.industry?.id===correlation.sector),corr=map.asOf&&map.stocks.length?correlationMatrix(stocks,feeds.VNINDEX?.candles,{window:correlation.window,selected:correlation.selected,limit:24}):{labels:[],cells:[],reason:'Cần OHLCV hợp lệ trong mẫu đang xem.'};
  const groups=map.asOf&&stocks.length&&!corr.reason?correlationGroups(correlationMatrix(stocks,feeds.VNINDEX?.candles,{window:correlation.window,selected:correlation.selected,limit:1000}),correlation.threshold):null;
  self.postMessage({job,groups,map:{...map,stocks:map.stocks.map(({candles,...s})=>s)},corr});
 }catch(error){self.postMessage({job,error:error instanceof Error?error.message:String(error)});}
};
