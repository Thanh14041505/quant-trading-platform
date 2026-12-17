import {existsSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import type {Feed} from '../src/model';
import {LIQUIDITY} from '../src/liquidity';
import {closedDaily} from '../src/money-flow/pack';
import {vnDateFromUnix as day} from '../src/quant/dates';
import {usable} from '../src/desk/forward-window';
import {DEFAULT_COSTS} from '../src/trading-costs';

export const config={version:'IC-1',horizons:[5,10,20,40],minBars:250,duplicate:.7,
 bars:3000,stride:5,minValue:LIQUIDITY.entry,freeze:'2026-12-17',costs:DEFAULT_COSTS};
export function cache(args=process.argv.slice(2)){
 const option=(key:string,fallback:number)=>{
  const at=args.indexOf('--'+key),v=at<0?fallback:Number(args[at+1]);
  if(!Number.isSafeInteger(v)||v<1)throw Error('Sai tham số '+key);
  return v;
 };
 const settings={...config,bars:option('bars',config.bars),stride:option('stride',config.stride),minValue:option('min-value',config.minValue)};
 const dir=process.env.MARKET_CACHE_DIR||'.cache/market',feeds:Record<string,Feed>={};
 for(const file of existsSync(dir)?readdirSync(dir).sort():[]){
  const code=file.match(/^([A-Z][A-Z0-9]+)-(\d+)\.json$/);
  if(!code||+code[2]!==settings.bars||code[1]==='VN30')continue;
  const f:Feed=JSON.parse(readFileSync(dir+'/'+file,'utf8')),symbol=code[1];
  if(!Number.isFinite(f.fetchedAt)||!Array.isArray(f.candles)||/demo/i.test(f.source)||
     f.priceBasis!==(symbol==='VNINDEX'?'INDEX_RAW':'ADJUSTED_OHLC')||
     (symbol!=='VNINDEX'&&f.unit!=='VND')||f.candles.some((b,i)=>!usable(b)||!day(b.time)||i&&day(b.time)<=day(f.candles[i-1].time)))continue;
  // Niêm phong dữ liệu mới để không chọn tham số từ chính kỳ sẽ kiểm tra.
  const candles=closedDaily(f.candles,f.fetchedAt).filter(b=>day(b.time)<=settings.freeze&&day(b.time)<=day(f.fetchedAt/1000));
  if(candles.length>=config.minBars)feeds[symbol]={...f,candles,sessionDate:day(candles.at(-1)!.time)};
 }
 const dates=feeds.VNINDEX?.candles.map(b=>day(b.time))??[],symbols=Object.keys(feeds).filter(s=>s!=='VNINDEX');
 return {settings,feeds,dates,symbols};
}

export function publish(name:string,title:string,data:unknown,table:string){
 const note='Chỉ dùng cache giá đã xác minh. GTGD lịch sử ước tính bằng giá đóng × khối lượng. Rổ hiện tại có thiên lệch sống sót, thiếu mã hủy niêm yết. Đoạn test cũ đã được xem. Giữ riêng dữ liệu sau '+config.freeze+' cho kiểm định tương lai. Không phải khuyến nghị đầu tư.';
 writeFileSync('docs/'+name+'.json',JSON.stringify({note,data},null,2)+'\n');
 writeFileSync('docs/'+name+'.md','# '+title+'\n\n'+note+'\n\n'+table+'\n');
 console.log(name,table.slice(0,160));
}
