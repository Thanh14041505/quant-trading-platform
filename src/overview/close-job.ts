import {ledger} from '../research/portfolio.mjs';
import {today} from '../hold/catalog.mjs';
import type {DailyState} from './DailyDashboard';
import type {Feed} from '../model';
import type {TradingMembership} from '../workspace/industries';
import {readRecord,writeRecord} from '../hold/storage.mjs';


export function closeScope(symbols:string[],text:string,day:string){
 const book=ledger(text,day);
 if('error' in book)throw Error(book.error);
 const held=book.stocks.filter(x=>x.qty>0).map(x=>String(x.symbol));
 return {held,scope:[...new Set([...symbols,...held])]};
}
export async function supplement({run,research,participants}:DailyState,held:string[],feeds:Record<string,Feed>,
 membership:TradingMembership,apiKey:string,signal:AbortSignal,progress:(v:string)=>void){
 const day=run?.snapshot.asOf;
 if(!run||!day||run.snapshot.mode!=='live'||feeds.VNINDEX?.sessionDate!==day)throw Error('Chưa khớp phiên giá.');
 const stamp=today();
 const check=()=>{signal.throwIfAborted();if(stamp!==today())throw Error('Đã đổi ngày, cần quét lại.');};
 const codes=[...new Set([...held,...run.records.filter(x=>x.setup||x.finalStatus==='WAIT'||x.finalStatus==='READY'||x.finalStatus==='PROBE').map(x=>x.symbol)])];
 const options={apiKey,signal,retryRateLimit:false},issues:string[]=[];
 for(let i=0;i<codes.length;i+=50){
  check();
  const batch=codes.slice(i,i+50);
  const pending=batch.filter(s=>{
   const c=research.companies[s];
   return !(c?.quote?.date===day&&!c.partial&&c.fiscalDate&&[c.ratios?.pe,c.ratios?.pb].some(r=>r?.date===day));
  });
  try{
   const {syncFundamentalBoard}=await import("../hold/fundamental-batch.mjs");
   check();
   if(pending.length)await syncFundamentalBoard(pending,research.companies,{...options,feeds,membership},(n,total,done)=>{
    check();research.setCompanies(old=>({...old,...done}));
    progress('Cơ bản · lô '+(1+i/50)+' · '+n+'/'+total);
   });
   check();
   const income:string[]=[];
   for(const s of batch){
    const packet=await readRecord('income:'+s) as {asOf:string;stamp:number;rows:unknown[]}|undefined;
    if(packet?.asOf!==stamp||!Number.isFinite(packet?.stamp)||!Array.isArray(packet?.rows))income.push(s);
   }
   check();progress('Lịch cổ tức · '+income.length+' mã cần tải');
   const {loadDividends}=await import("../hold/dividends.mjs");
   check();
   if(income.length)await loadDividends(income,research.companies,{...options,quoteDay:day},async (data:Record<string,unknown>)=>{
    check();await Promise.all(Object.entries(data).map(([s,v])=>writeRecord('income:'+s,v)));
    check();window.dispatchEvent(new Event('tplus-income'));
   });
  }catch(e){
   check();issues.push('Dữ liệu bổ sung chưa đủ · '+String(e));
   // Không tự lặp khi nguồn từ chối hoặc hết hạn mức. Giá và kết luận độc lập vẫn còn.
   break;
  }
 }
 check();
 if(participants.ready&&!participants.loading&&!participants.retryAt){
  progress('Ngoại và tự doanh · '+run.snapshot.scope.length+' mã');
  signal.addEventListener('abort',participants.stop,{once:true});
  try{await participants.load(run.snapshot.scope,day);}finally{signal.removeEventListener('abort',participants.stop);}
 }else issues.push('Nguồn tổ chức chưa sẵn sàng hoặc đang giới hạn.');
 check();
 return issues.join(' ')||'Đã chạy các nguồn. Kiểm tra độ phủ và trạng thái lưu phiên.';
}
