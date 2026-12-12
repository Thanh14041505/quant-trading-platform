import {isIsoDay} from './hold/catalog.mjs';
const isIndex=s=>s==='VNINDEX'||s==='VN30';
const tuple=r=>[r.open,r.high,r.low,r.close,r.volume];
/** No row-by-row mixing between adjusted stock OHLC and raw OHLC. */
export function normalizeProviderPrices(symbol,rows,asOf,{allowRaw=false,maxAge=10}={}){
 const index=isIndex(symbol),factor=index?1:1000,days=new Map();let rejected=0;
 const raw=!index && allowRaw && rows.every(r=>[r.adOpen,r.adHigh,r.adLow,r.adClose].every(v=>v==null));
 for(const r of rows){
  if(r.code!==symbol)throw Error('Price history trả sai mã.');
  if(!isIsoDay(r.date)||r.date>asOf){rejected++;continue;}
  const fields=index||raw?[r.open,r.high,r.low,r.close]:[r.adOpen,r.adHigh,r.adLow,r.adClose];
  if(!fields.every(v=>typeof v==='number'&&Number.isFinite(v)&&v>0))throw Error(index?'Thiếu OHLC chỉ số hợp lệ.':'Thiếu adjusted OHLC tại '+r.date+': không trộn giá thô với giá điều chỉnh để backtest.');
  const [open,high,low,close]=fields.map(v=>v*factor),volume=r.nmVolume??r.accumulatedVol;
  if(typeof volume!=='number'||!Number.isFinite(volume)||volume<0||high<Math.max(open,close,low)||low>Math.min(open,close)){rejected++;continue;}
  const candle={time:Date.parse(r.date+'T07:00:00+07:00')/1000,open,high,low,close,volume};
  const previous=days.get(r.date);if(previous&&tuple(previous).some((v,i)=>v!==tuple(candle)[i]))throw Error(`OHLCV xung đột tại ${r.date}; cần tải lại dữ liệu nhất quán.`);
  days.set(r.date,candle);
 }
 const candles=[...days.values()].sort((a,b)=>a.time-b.time);
 if(candles.length<60)throw Error(`Chỉ có ${candles.length} nến OHLCV hợp lệ, cần ít nhất 60.`);
 const lastDate=new Date(candles.at(-1).time*1000).toLocaleDateString('en-CA',{timeZone:'Asia/Ho_Chi_Minh'}),age=(Date.parse(asOf+'T12:00:00Z')-Date.parse(lastDate+'T12:00:00Z'))/86400000;
 if(age>maxAge||age<0)throw Error(`Giá ${symbol} không còn mới: ${lastDate}.`);
 return {candles,rejected,sessionDate:lastDate,priceBasis:index?'INDEX_RAW':raw?'RAW_OHLC':'ADJUSTED_OHLC',unit:index?'INDEX_POINTS':'VND',volumeUnit:'shares'};
}
