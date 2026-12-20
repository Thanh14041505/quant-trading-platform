import {frozenCosts} from '../trading-costs';
import {price,type Feed,type Settings} from '../model';
import {vnDateFromUnix} from '../quant/dates';
import {closedDaily} from '../money-flow/pack';

export type Zone = [number,number];
export interface DecisionRow {
 decisionId?: string; rawStatus?:import('../execution').DecisionCode|null; finalStatus?:import('../decision/record').FinalStatus; finalSource?:'SCANNER'|'STRUCTURE'|null;
 symbol:string; sector:string; price:number; eligible:boolean; buy:string; held:string; entry:string;
 planId?:string; fundReceivedAt?:number; tech:boolean; combined:boolean; fund:string; valuation:number|null; base:string;
 holdZone:Zone|null; gom:Zone|null; ticket:Zone|null; stop:number|null; target:number|null; rr:number|null;
}
export interface Day {day:string; rows:DecisionRow[]; observed:number; rules:string; costs:[number,number];}
export interface Signal {row:DecisionRow; kind:'T+'|'Gom'|'Hold PTKT'|'Hold kết hợp'; at:number;}
export interface SavedDay extends Day {signals:Record<string,Signal>}
export function observe(previous:SavedDay|undefined, next:Day):SavedDay {
 const signals={...previous?.signals};
 for(const row of next.rows){
  const add=(kind:Signal['kind'])=>{
   const key=row.symbol+'/'+kind;
   if(!signals[key] || next.observed<signals[key].at) signals[key]={row,kind,at:next.observed};
  };
  if(row.ticket)add('T+'); if(row.gom)add('Gom'); if(row.tech)add('Hold PTKT'); if(row.combined)add('Hold kết hợp');
 }
 if(previous && previous.observed>next.observed)return {...previous,signals};
 return {...next,signals};
}

let connection:Promise<IDBDatabase>|undefined;
function db(){
 if(!connection)connection=new Promise<IDBDatabase>((resolve,reject)=>{
  const req=indexedDB.open('tplus-recommend-sessions',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('days',{keyPath:['rules','day']});
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 }).catch(e=>{connection=undefined;throw e;});
 return connection;
}
export async function saveSession(next:Day){
 const database=await db();
 await new Promise<void>((resolve,reject)=>{
  const tx=database.transaction('days','readwrite'),store=tx.objectStore('days'),req=store.get([next.rules,next.day]);
  req.onsuccess=()=>store.put(observe(req.result,next));tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);
 });
}
export async function history(rules:string,day:string):Promise<SavedDay[]>{
 const database=await db();
 return new Promise((resolve,reject)=>{
  const req=database.transaction('days').objectStore('days').getAll(IDBKeyRange.bound([rules,''],[rules,day]));
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
}

export function changes(rows:DecisionRow[],prior:DecisionRow[],held:Set<string>){
 const before=new Map(prior.map(r=>[r.symbol,r]));
 const events:{symbol:string;reason:string;level:number;detail:string}[]=[];
 for(const r of rows){
  const p=before.get(r.symbol);
  const add=(reason:string,detail:string,level:number)=>events.push({symbol:r.symbol,reason,detail,level:level+(held.has(r.symbol)?10:0)});
  if(!p){add('Mới có dữ liệu',r.entry,0);continue;}
  if(!r.eligible||!p.eligible){if(r.eligible!==p.eligible)add('Độ phủ thay đổi',r.eligible?'Đủ dữ liệu trở lại':'Thiếu dữ liệu hoặc thanh khoản',1);continue;}
  if(p.buy===r.buy && r.ticket && p.ticket && r.planId && p.planId && r.planId!==p.planId)add('Ticket mới cùng trạng thái',r.entry,5);
  if(p.buy!==r.buy)add(p.buy+' → '+r.buy,r.entry+(r.ticket?' · vùng '+r.ticket.map(price).join('–')+' · R:R '+r.rr?.toFixed(2):''),5);
  if(p.tech!==r.tech)add(r.tech?'Mới đạt Hold PTKT':'Mất tiêu chí Hold PTKT',r.held,4);
  if(r.tech&&p.tech&&r.holdZone&&p.holdZone&&p.price>p.holdZone[1]&&r.price<=r.holdZone[1])add('Vừa về vùng test W/M',r.entry+' · '+r.holdZone.map(price).join('–'),4);
  if(r.combined!==p.combined)add(r.combined?'Mới đạt Hold kết hợp':'Rời nhóm Hold kết hợp',r.fund!==p.fund?'Dữ liệu hoặc tham chiếu cơ bản thay đổi':p.tech!==r.tech?'Trạng thái kỹ thuật thay đổi':'Giá hoặc điểm tại phiên thay đổi',3);
  if(p.base!==r.base)add(p.base+' → '+r.base,(r.gom||p.gom)?'Vùng nền '+(r.gom||p.gom)!.map(price).join('–')+' · đóng phiên '+price(r.price):r.entry,r.base==='Gãy nền'?6:2);
 }
 return events.sort((a,b)=>b.level-a.level||a.symbol.localeCompare(b.symbol));
}

export function outcomeRows(days:SavedDay[],feeds:Record<string,Feed>,kind:Signal['kind'],n:number){
 const calendar=feeds.VNINDEX?closedDaily(feeds.VNINDEX.candles,feeds.VNINDEX.fetchedAt):[];
 const indices=new Map(calendar.map((b,i)=>[vnDateFromUnix(b.time),i]));
 const lookup=new Map<string,Map<string,Feed['candles'][number]>>();
 const out:{day:string;symbol:string;sector:string;status:string;ret?:number;excess?:number;drawdown?:number}[]=[];
 for(const d of days)for(const s of Object.values(d.signals)){
  if(s.kind!==kind)continue;
  const r=s.row, meta={day:d.day,symbol:r.symbol,sector:r.sector};
  const i=indices.get(d.day),path=i==null?[]:calendar.slice(i+1,i+1+n),f=feeds[r.symbol];
  if(!path.length||path.length<n){out.push({...meta,status:'Chờ đủ phiên'});continue;}
  if(s.at>=Date.parse(vnDateFromUnix(path[0].time)+'T09:00:00+07:00')){out.push({...meta,status:'Quan sát muộn'});continue;}
  if(!lookup.has(r.symbol)&&f)lookup.set(r.symbol,new Map(closedDaily(f.candles,f.fetchedAt).map(b=>[vnDateFromUnix(b.time),b])));
  const byTime=lookup.get(r.symbol),bars=path.flatMap(b=>byTime?.get(vnDateFromUnix(b.time))??[]);
  const base=i!=null?byTime?.get(vnDateFromUnix(calendar[i].time)):null;
  if(!base||Math.abs(base.close/r.price-1)>.001||bars.length!==n||bars.some(b=>b.volume<=0)){out.push({...meta,status:'Thiếu giá hoặc đổi cơ sở'});continue;}
  if(kind==='Gom'&&r.gom){
   const [lo,hi]=r.gom,index=bars.findIndex(b=>b.low<=hi&&b.high>=lo);
   out.push({...meta,status:index<0?'Chưa chạm vùng':bars.slice(index).some(b=>b.close<lo)?'Chạm rồi mất nền':'Chạm và giữ nền'});continue;
  }
  let entry=bars[0].open,exit=bars[n-1].close,status='Đủ kỳ';
  if(kind==='T+'&&r.ticket&&r.stop!=null&&r.target!=null){
   const [lo,hi]=r.ticket,sl=r.stop,tp=r.target;
   if(entry<lo||entry>hi){out.push({...meta,status:bars[0].low<=hi&&bars[0].high>=lo?'Chạm trong phiên · chưa xác nhận khớp':'Không chạm vùng phiên kế'});continue;}
   for(const [j,b] of bars.entries()){
    if(j<3 && (b.low<=sl||b.high>=tp)){status='Chạm sớm · chưa mô phỏng thoát';break;}
    if(b.open<=sl||b.open>=tp){exit=b.open;status=b.open<=sl?'Qua SL tại open':'Qua TP tại open';break;}
    if(b.low<=sl&&b.high>=tp){status='Cùng nến TP/SL';break;}
    if(b.low<=sl||b.high>=tp){exit=b.low<=sl?sl:tp;status=b.low<=sl?'Chạm SL':'Chạm TP';break;}
   }
   if(status==='Cùng nến TP/SL'||status.startsWith('Chạm sớm')){out.push({...meta,status});continue;}
  }
  const ret=100*(exit*(1-d.costs[1])/(entry*(1+d.costs[0]))-1);
  let peak=entry,dd=0;
  for(const b of bars){peak=Math.max(peak,b.close);dd=Math.min(dd,b.close/peak-1);}
  out.push({...meta,status,ret,...(kind==='T+'?{}:{drawdown:100*dd,excess:ret-100*(path[n-1].close/path[0].open-1)})});
 }
 return out;
}
export function costs(s:Settings):[number,number]{const {buy,sell}=frozenCosts(s);return [buy,sell];}
