import {ledger} from '../research/portfolio.mjs';
import {ticketEntry} from '../execution';
import {modelLimits} from '../portfolio/desktop-risk';
import {tradingCosts} from '../trading-costs';
import {vnDateFromUnix} from '../quant/dates';
import {fillPrice} from '../quant/fills';
import {boardFor} from '../entry-pricing';

const valid=d=>d?.finalTicket&&['READY','PROBE'].includes(d.finalStatus);
export function compete(book,portfolio,quotes,settings,available){
 const limits=modelLimits,rows=portfolio?.rows??[],reserved=portfolio?.total??0;
 if(!(available>=0&&Number.isFinite(available))||portfolio&&(portfolio.missing.length||portfolio.stopRisk==null||rows.some(p=>!p.industry)))return null;
 const nav=reserved+available;
 const costs=tradingCosts(settings);
 let cash=available,room=Math.min(limits.maxInvestedVnd,nav*limits.grossPct/100)-reserved;
 let risk=nav*limits.totalRiskPct/100-(portfolio?.stopRisk??0);
 const exposure=new Map(),orders=[],skips=[];
 const add=(industry,value)=>exposure.set(industry,(exposure.get(industry)??0)+value);
 for(const p of rows)add(p.industry,p.value);
 const tickets=book.short.filter(t=>t.tier==='BUY'&&!t.frozen).sort((a,b)=>b.rr-a.rr||a.symbol.localeCompare(b.symbol));
 for(const p of tickets){
  const d=book.profiles.get(p.symbol)?.decision,s=p.symbol;
  if(!valid(d)||d.runId!==book.parent)continue;
  const q=quotes.find(q=>q.symbol===s),zone=ticketEntry(d.finalTicket);
  if(!q?.industry||!zone||q.price<zone.low||q.price>zone.high||rows.some(r=>r.symbol===s)){
   skips.push(s+' · đang giữ, thiếu ngành hoặc ngoài vùng');continue;
  }
  const board=boardFor(settings,s,book.day);
  const buy=fillPrice(zone.high,'BUY',costs.slip,board)*(1+costs.buyFeeRate);
  const loss=buy-fillPrice(p.stop,'SELL',costs.slip,board)*(1-costs.sellFeeRate);
  const budget=Math.min(room,cash,nav*limits.symbolPct/100,nav*limits.sectorPct/100-(exposure.get(q.industry)??0));
  const qty=100*Math.floor(Math.min(d.finalTicket.shares,budget/buy,risk/loss)/100);
  if(!(loss>0&&qty>=100&&Number.isSafeInteger(qty))){skips.push(s+' · không đủ một lô trong giới hạn');continue;}
  const amount=qty*buy;
  orders.push({s,qty,amount,loss:qty*loss,industry:q.industry});
  risk-=qty*loss;room-=amount;cash-=amount;add(q.industry,amount);
 }
 return {cash,risk,orders,skips};
}

// Quy chiếu về vé gần nhất đã chốt trước giờ mở cửa. Ghép nhiều lần mua
// theo giá vốn bình quân, chỉ quy về phương pháp khi cùng nguồn.
export function attribution(text,day,history,index,mode,quotes){
 const checked=ledger(text,day);
 if(checked.error)return {error:checked.error};
 const days=index.map(b=>vnDateFromUnix(b.time)),lots=new Map(),out=[],counts=new Map();
 let chases=0,matched=0,unknown=0,below=0,early=0;
 const runs=history.filter(r=>r.snapshot.mode===mode&&r.snapshot.cutoffICT&&r.observedAt>=Date.parse(r.snapshot.cutoffICT)).sort((a,b)=>b.observedAt-a.observedAt);
 for(const line of text.trim().split(/\r?\n/)){
  if(!line.trim())continue;
  const [date,s,kind,n,p,f='0']=line.toUpperCase().split(',').map(s=>s.trim());
  const qty=+n,price=+p,fee=+f;
  const lot=lots.get(s)??{qty:0,basis:0};
  if(kind==='CT')continue;
  if(kind==='BAN'){
   const cost=lot.basis*qty/lot.qty;
   const pnl=qty*price-fee-cost;
   if(lot.sl&&price<lot.sl)below++;
   if(lot.tp&&price>lot.basis/lot.qty&&price<lot.tp)early++;
   out.push({s,date,pnl,cost,method:lot.method,industry:quotes.find(q=>q.symbol===s)?.industry??'Thiếu ngành'});
   lot.basis-=cost;lot.qty-=qty;
   if(!lot.qty)lots.delete(s);
   continue;
  }
  if(kind==='TANG'){lot.qty+=qty;lot.tp=lot.sl=null;continue;}
  counts.set(date,1+(counts.get(date)??0));
  const prior=days[days.indexOf(date)-1];
  const run=prior&&runs.find(r=>r.snapshot.asOf===prior&&r.observedAt<Date.parse(date+'T09:00:00+07:00')&&r.snapshot.scope.includes(s));
  const d=run?.records?.find(r=>r.symbol===s&&r.runId===run.id);
  const zone=valid(d)&&ticketEntry(d.finalTicket);
  const method=zone?d.candidates.find(c=>c.id===d.selectedId)?.name??'Vé thiếu tên':'Không ghép được vé';
  if(zone){matched++;if(price>zone.high)chases++;}else unknown++;
  lot.method=lot.qty&&lot.method!==method?'Nhiều nguồn':method;
  lot.sl=!lot.qty&&zone?d.finalTicket.sl:null;
  lot.tp=!lot.qty&&zone?d.finalTicket.tp1:null;
  lot.qty+=qty;lot.basis+=qty*price+fee;lots.set(s,lot);
 }
 const groups=key=>[...new Set(out.map(r=>r[key]))].map(label=>{
  const trades=out.filter(r=>r[key]===label);
  const sum=k=>trades.reduce((v,t)=>v+t[k],0);
  return {label,n:trades.length,pnl:sum('pnl'),pct:sum('cost')>0?100*sum('pnl')/sum('cost'):null};
 });
 return {matched,unknown,chases,below,early,busy:[...counts].filter(([,n])=>n>=4),out,methods:groups('method'),sectors:groups('industry'),symbols:groups('s'),realized:checked.realized};
}
