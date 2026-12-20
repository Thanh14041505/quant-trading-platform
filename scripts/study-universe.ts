import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {loadOne} from '../server/market.mjs';
import {loadFinfo} from '../server/finfo.mjs';
import {config,publish} from './study-cache';
import {FULL_WATCHLIST} from '../src/quant/config';
import type {Feed} from '../src/model';
import type {Exchange} from '../src/quant/fills';
import {vnDateFromUnix as day} from '../src/quant/dates';
import {closedDaily} from '../src/money-flow/pack';
import {usable} from '../src/desk/forward-window';

const dir=process.env.MARKET_CACHE_DIR||'.cache/study-universe';
const bars=1000;
const file=(s:string)=>dir+'/'+s+'-'+bars+'.json';
function read(name:string){
 try{return JSON.parse(readFileSync(name,'utf8'));}catch{return null;}
}
export function inspectFeed(f:Feed|undefined,index=false,calendar?:Set<string>){
 if(!f||f.source!=='VNDirect'||!Number.isFinite(f.fetchedAt)||!Array.isArray(f.candles)||
    f.frequency!=='D1'||f.priceBasis!==(index?'INDEX_RAW':'ADJUSTED_OHLC')||
    f.unit!==(index?'INDEX_POINTS':'VND'))return {reason:'SOURCE'};
 const c=f.candles;
 if(!c.length||c.length>bars||c.some((b,i)=>!b||!Number.isFinite(b.time)||!usable(b)||!day(b.time)||
    i>0&&day(b.time)<=day(c[i-1].time))||day(c.at(-1)!.time)!==f.sessionDate||
    f.sessionDate>day(f.fetchedAt/1000))return {reason:'INVALID'};
 const candles=closedDaily(c,f.fetchedAt).filter(b=>day(b.time)<=config.freeze&&(!calendar||calendar.has(day(b.time))));
 const count=candles.length;
 if(count<config.minBars)return {reason:'SHORT',count};
 return {count,feed:{...f,candles,sessionDate:day(candles.at(-1)!.time)}};
}

async function download(){
 mkdirSync(dir,{recursive:true});
 process.env.MARKET_CACHE_DIR=dir;
 const boardFile=dir+'/boards.json';
 if(!existsSync(boardFile)){
  const boards:Record<string,string>={};
  for(let page=1;page<=8;page++){
   const res=await loadFinfo({action:'universe',page});
   if(!res?.data?.length||res.rejected)throw Error('Danh sách sàn chưa đầy đủ.');
   for(const {code,floor} of res.data){
    if(boards[code]&&boards[code]!==floor)throw Error('Mâu thuẫn sàn '+code);
    boards[code]=floor;
   }
   if(page===(res.totalPages??page)||res.data.length<1000)break;
  }
  writeFileSync(boardFile,JSON.stringify(boards));
 }
 const queue=['VNINDEX',...FULL_WATCHLIST];
 async function worker(){
  for(let s=queue.shift();s;s=queue.shift()){
   const check=inspectFeed(read(file(s)),s==='VNINDEX');
   if(check.feed||check.reason==='SHORT')continue;
   try{await loadOne(s,bars);}catch{console.warn('Chưa tải được '+s);}
   await new Promise(resolve=>setTimeout(resolve,350));
  }
 }
 await Promise.all([worker(),worker()]);
}

export function studyUniverse(){
 const boards=read(dir+'/boards.json');
 const index=inspectFeed(read(file('VNINDEX')),true).feed;
 if(!index||!boards)throw Error('Cần VNINDEX và bảng sàn. Chạy npm run study:universe -- --download');
 const dates=index.candles.map(b=>day(b.time)),calendar=new Set(dates);
 const feeds:Record<string,Feed>={VNINDEX:index},exchanges:Record<string,Exchange>={};
 const fingerprint=(f:Feed)=>createHash('sha256').update(JSON.stringify(f.candles)).digest('hex');
 const rows=FULL_WATCHLIST.map(symbol=>{
  const board=boards[symbol],valid=['HOSE','HNX','UPCOM'].includes(board);
  const {feed,count,reason}=inspectFeed(read(file(symbol)),false,calendar);
  if(feed&&valid){feeds[symbol]=feed;exchanges[symbol]=board;}
  return {symbol,board:valid?board:null,count,reason:valid?reason:'BOARD',
    first:feed&&day(feed.candles[0].time),last:feed?.sessionDate,sha256:feed&&fingerprint(feed)};
 });
 const symbols=Object.keys(exchanges);
 if(!symbols.length)throw Error('Không có mã đủ dữ liệu.');
 const summary={version:'UNIVERSE-1',bars,freeze:config.freeze,first:dates[0],last:dates.at(-1),
  sessions:dates.length,indexHash:fingerprint(index),requested:rows.length,accepted:symbols.length,rows};
 return {feeds,exchanges,dates,symbols,summary};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv.includes('--download'))await download();
 const {summary:r}=studyUniverse();
 const excluded=r.rows.filter(row=>row.reason);
 publish('STUDY-UNIVERSE','Rổ nghiên cứu theo lịch VNINDEX',r,[
  'VNDirect · '+r.accepted+'/'+r.requested+' mã có sàn xác định, giá điều chỉnh và ít nhất '+config.minBars+' nến ngày đã đóng.',
  r.sessions+' phiên VNINDEX từ '+r.first+' đến '+r.last+'. Yêu cầu tối đa '+bars+' nến mỗi mã. Chỉ dùng ngày có trong lịch chỉ số, không điền giá thiếu. Sàn theo danh sách hiện tại, chưa có lịch sử chuyển sàn.',
  'Tải và kiểm tra bằng `npm run study:universe -- --download`. Chạy lại không kèm cờ để đọc ngoại tuyến. Mặc định lưu riêng trong `.cache/study-universe`. Dùng MARKET_CACHE_DIR mới để tải bộ khác. So sánh SHA-256 trong JSON trước khi đối chiếu vì dữ liệu điều chỉnh và cửa sổ nhà cung cấp có thể thay đổi.',
  'Các mã loại do thiếu dữ liệu (SHORT), nguồn (SOURCE), phiên lỗi (INVALID) hoặc thiếu sàn (BOARD)',
  '| Mã | Sàn | Số phiên | Lý do |\n|---|---|---:|---|\n'+excluded.map(x=>'| '+[x.symbol,x.board??'—',x.count??'—',x.reason].join(' | ')+' |').join('\n'),
 ].join('\n\n'));
}
