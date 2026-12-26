import {ledger} from '../research/portfolio.mjs';
import {isIsoDay} from '../hold/catalog.mjs';

type Goal='HOLD'|'INCOME'|'TPLUS'|'UNASSIGNED';
type Mode='live'|'demo';
type EventBase={id:string;day:string;symbol:string;qty:number;price:number;fee:number};
export type LotEvent=EventBase&(
 {kind:'MUA';goal:Goal;decisionId?:string;setupId?:string;stop?:number;planVersion?:string}|
 {kind:'BAN';parts?:{id:string;qty:number}[]}|{kind:'TANG'|'CT'});
type Lot=Extract<LotEvent,{kind:'MUA'}>&{remaining:number;sold:number};

// Chỉ đối soát. Tiền và số lượng theo chứng từ được giữ cả khi chưa rõ lô.
export function lotPreview(events:LotEvent[],mode:Mode){
 const lots=new Map<string,Lot>(),seen=new Map<string,string>(),balance=new Map<string,number>();
 const pending:LotEvent[]=[];
 let cash=0,last='';
 for(const e of events){
  const raw=JSON.stringify(e);
  if(seen.has(e.id)){
   if(seen.get(e.id)!==raw)throw Error('Xung đột mã giao dịch '+e.id);
   continue;
  }
  if(!e.id||!isIsoDay(e.day)||e.day<last||!e.symbol||!Number.isSafeInteger(e.qty)||e.qty<=0||
   !Number.isFinite(e.fee)||e.fee<0||!Number.isFinite(e.price)||(e.kind==='TANG'?e.price!==0||e.fee!==0:e.price<=0))
   throw Error('Chứng từ không hợp lệ');
  last=e.day;seen.set(e.id,raw);
  const delta=e.kind==='CT'?0:e.kind==='BAN'?-e.qty:e.qty;
  const qty=(balance.get(e.symbol)??0)+delta;
  if(qty<0||!Number.isSafeInteger(qty))throw Error('Sai số dư '+e.symbol);
  balance.set(e.symbol,qty);
  cash+=(e.kind==='MUA'?-1:1)*e.qty*e.price-e.fee;
  if(!Number.isFinite(cash)||Math.abs(cash)>Number.MAX_SAFE_INTEGER)throw Error('Vượt giới hạn tiền');
  if(e.kind==='MUA')lots.set(e.id,{...e,remaining:e.qty,sold:0});
  else if(e.kind==='BAN'&&e.parts){
   if(e.parts.reduce((n,p)=>n+p.qty,0)!==e.qty)throw Error('Sai tổng phân bổ');
   for(const p of e.parts){
    const l=lots.get(p.id);
    if(!l||l.symbol!==e.symbol||!Number.isSafeInteger(p.qty)||p.qty<=0||p.qty>l.remaining)
     throw Error('Sai phân bổ lô '+p.id);
    l.remaining-=p.qty;l.sold+=p.qty;
   }
  }else if(e.kind!=='CT')pending.push(e);
 }
 return {schema:2,mode,lots:[...lots.values()],pending,cash,balance};
}

// ID dòng chỉ ổn định trong bản xem trước này. Không ghi đè sổ v1.
export function legacyPreview(text:string,mode:Mode,asOf:string){
 const book=ledger(text,asOf);
 if('error' in book)throw Error(book.error);
 const events=text.split(/\r?\n/).flatMap((line,i):LotEvent[]=>{
  if(!line.trim())return [];
  const [day,symbol,kind,q,p,f='0']=line.toUpperCase().split(',').map(x=>x.trim());
  const base={day,symbol,id:mode+'-v1-'+(i+1),qty:Number(q),price:Number(p),fee:Number(f)};
  if(kind==='MUA')return [{...base,kind,goal:'UNASSIGNED'}];
  if(kind==='CT'||kind==='TANG'||kind==='BAN')return [{...base,kind}];
  throw Error('Sai loại giao dịch');
 });
 return lotPreview(events,mode);
}
