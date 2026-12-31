import {ledger} from '../research/portfolio.mjs';
import {today} from '../hold/catalog.mjs';
import type {DailyState} from './DailyDashboard';
import type {Feed} from '../model';
import type {TradingMembership} from '../workspace/industries';
import {closeCoverage,hasDividendCalendar,sourceNames,type SupplementalSource} from './close-coverage';
import {readRecord,writeRecord} from '../hold/storage.mjs';


export function closeScope(symbols:string[],text:string,day:string){
 const book=ledger(text,day);
 if('error' in book)throw Error(book.error);
 const held=book.stocks.filter(x=>x.qty>0).map(x=>String(x.symbol));
 return {held,scope:[...new Set([...symbols,...held])]};
}
export async function supplement({run,research,participants}:DailyState,feeds:Record<string,Feed>,
 membership:TradingMembership,apiKey:string,signal:AbortSignal,progress:(v:string)=>void,source?:SupplementalSource){
 const day=run?.snapshot.asOf;
 if(!run||!day||run.snapshot.mode!=='live'||feeds.VNINDEX?.sessionDate!==day)throw Error('Chưa khớp phiên giá.');
 const stamp=today();
 const check=()=>{signal.throwIfAborted();if(stamp!==today())throw Error('Đã đổi ngày, cần quét lại.');};
 const scope=run.snapshot.scope;
 const options={apiKey,signal,retryRateLimit:false},issues:Partial<Record<SupplementalSource,string>>={};
 let companies=research.companies;
 const coverage=closeCoverage({scope,day,stamp,feeds,companies,packets:research.packets,rows:participants.rows});
 const missing=(kind:SupplementalSource)=>coverage.find(row=>row.source===kind)!.missing;
 async function attempt(kind:SupplementalSource,work:()=>Promise<void>){
  try{check();await work();}catch(error){check();issues[kind]=String(error);}
 }
 if(!source||source==='fundamental')await attempt('fundamental',async()=>{
  const codes=missing('fundamental');
  if(!codes.length)return;
  const {syncFundamentalBoard}=await import('../hold/fundamental-batch.mjs');
  for(let i=0;i<codes.length;i+=50){
   check();
   await syncFundamentalBoard(codes.slice(i,i+50),companies,{...options,feeds,membership,priceDay:day},(n,_total,done)=>{
    check();
    companies={...companies,...done};
    research.setCompanies(old=>({...old,...done}));
    progress('Cơ bản · '+(i+n)+'/'+codes.length+' mã cần kiểm tra');
   });
  }
 });
 if(!source||source==='dividends')await attempt('dividends',async()=>{
  // Đọc lại kho trước khi tải, kể cả khi một đợt vừa lưu xong mà giao diện chưa cập nhật.
  const packets=await Promise.all(scope.map(async symbol=>[symbol,await readRecord('income:'+symbol)] as const));
  check();
  const codes=packets.filter(([,packet])=>!hasDividendCalendar(packet,day,stamp)).map(([symbol])=>symbol);
  if(!codes.length)return;
  progress('Lịch cổ tức · '+codes.length+' mã cần tải');
  const {loadDividends}=await import('../hold/dividends.mjs');
  check();
  await loadDividends(codes,companies,{...options,quoteDay:day},async (data:Record<string,unknown>)=>{
   check();
   await Promise.all(Object.entries(data).map(([symbol,packet])=>writeRecord('income:'+symbol,packet)));
   check();
   window.dispatchEvent(new Event('tplus-income'));
  });
 });
 if(!source||source==='foreign'||source==='proprietary'){
  const codes=source?missing(source):[...new Set([...missing('foreign'),...missing('proprietary')])];
  if(codes.length){
   if(participants.ready&&!participants.loading&&!participants.retryAt){
    progress('Ngoại và tự doanh · '+codes.length+' mã cần tải');
    signal.addEventListener('abort',participants.stop,{once:true});
    try{await participants.load(codes,day,{refreshMissing:!!source});}finally{signal.removeEventListener('abort',participants.stop);}
   }else{
    const message='Nguồn tổ chức chưa sẵn sàng hoặc đang giới hạn.';
    if(source!=='proprietary')issues.foreign=message;
    if(source!=='foreign')issues.proprietary=message;
   }
  }
 }
 check();
 return {issues,message:Object.entries(issues).map(([kind,issue])=>sourceNames[kind as SupplementalSource]+' · '+issue).join(' ')
  ||'Đã kiểm tra dữ liệu của phiên.'};
}
