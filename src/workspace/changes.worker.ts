import {replaySymbol} from '../replay/engine';
import {compactChange,compareChange} from './changes';
import {turnover20} from '../scanner-sort';
let context:any;
self.onmessage=e=>{if(e.data.type==='configure'){context=e.data;return;}const {symbol,feed,job}=e.data;try{
 if(!context?.benchmark||!feed)throw Error('Thiếu giá/benchmark.');
 const before=replaySymbol(symbol,feed,context.benchmark,context.settings,context.from,false),after=replaySymbol(symbol,feed,context.benchmark,context.settings,context.to,false);
 if(before.feed.sessionDate!==context.from||after.feed.sessionDate!==context.to)throw Error('Thiếu phiên chung chính xác; không forward-fill.');
 self.postMessage({type:'result',job,row:compareChange(symbol,compactChange(before),compactChange(after),turnover20(after))});
 }catch(e){self.postMessage({type:'result',job,row:compareChange(symbol,null,null,0,String(e))});}};
