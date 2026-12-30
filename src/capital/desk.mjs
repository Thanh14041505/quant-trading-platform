import {risk} from '../research/portfolio.mjs';
import {holdingVerdict} from '../research/holding-verdict';
import {boardFor} from '../entry-pricing';
import {horizonView,HORIZONS} from '../overview/horizons';
import {median} from '../hold/engine.mjs';
import {isIsoDay} from '../hold/catalog.mjs';
import {scorePick} from '../journal/picks';

const sum=a=>a.reduce((x,y)=>x+y,0);
export function rotation(index,quotes){
 const views=HORIZONS.map(h=>{
  const view=horizonView(index,quotes,h);
  const values=quotes.filter(q=>q.sessions.length>=h+Math.max(20,h)).map(q=>100*(q.price/q.sessions.at(-1-h).close-1));
  return {...view,median:median(values)};
 });
 const names=new Set(views.flatMap(v=>v.sectors.map(s=>s.name)));
 const sectors=[...names].map(name=>{
  const cells=views.map(v=>{
   const s=v.sectors.find(r=>r.name===name);
   if(!s||v.indexChange==null)return null;
   return {...s,rs:s.change-v.indexChange,leader:v.leaders.find(l=>l.industry===name)?.symbol};
  });
  const strong=cells.filter(c=>c&&c.rs>0&&c.breadth>=50&&c.shareDelta>0).length;
  return {name,cells,strong};
 });
 return {views,sectors:sectors.sort((a,b)=>b.strong-a.strong||(b.cells[1]?.rs??-Infinity)-(a.cells[1]?.rs??-Infinity))};
}

export function concentration({held,index,quotes,settings,feeds,day,forms,splits}){
 const rows=[],missing=[];
 for(const p of held){
  const q=quotes.find(x=>x.symbol===p.symbol),s=p.symbol;
  if(!q||!p.verified||p.adjusted||feeds[s]?.sessionDate!==day){missing.push(s);continue;}
  const a=q.sessions.slice(-253),value=p.qty*q.price;
  const returns=a.slice(1).map((b,i)=>100*(b.close/a[i].close-1));
  const verdict=holdingVerdict(p,forms[s]??{},feeds[s],settings);
  const assigned=splits[s];
  const known=assigned?.opened===p.opened&&assigned.qty===p.qty&&Number.isSafeInteger(assigned.short)&&assigned.short>=0&&assigned.short<=p.qty;
  const short=known?assigned.short*q.price:null;
  const limit={HOSE:.07,HNX:.1,UPCOM:.15}[boardFor(settings,s,day)];
  rows.push({...p,value,returns,short,long:known?value-short:null,industry:q.industry,
   loss:verdict.stop?Math.max(0,q.price-verdict.stop)*p.qty:null,action:verdict.action,
   exitDays:q.avgValue20>0?value/(.05*q.avgValue20):null,twoDays:value*(1-(1-limit)**2)});
 }
 const total=sum(rows.map(x=>x.value));
 const sector=new Map();
 for(const p of rows)sector.set(p.industry,(sector.get(p.industry)??0)+p.value);
 const largest=[...sector.entries()].sort((a,b)=>b[1]-a[1])[0];
 const short=sum(rows.map(r=>r.short??0)),long=sum(rows.map(r=>r.long??0));
 const stats=missing.length?null:risk(rows,index);
 return {rows,total,short,long,unknown:total-short-long,stats,missing,largest,
  stopRisk:missing.length||rows.some(r=>r.loss==null)?null:sum(rows.map(r=>r.loss)),
  shock:sum(rows.map(r=>r.twoDays)),industryShock:largest?.[1]*.1};
}

export function nearPlans(book){
 return book.short.flatMap(p=>{
  if(!['PRICE','TRIGGER'].includes(p.tier)||p.frozen||p.distanceSL<=0)return [];
  const gates=book.profiles.get(p.symbol)?.decision.gates??[];
  const fails=gates.filter(g=>g.scope==='FINAL'&&g.severity==='BLOCKER'&&g.result!=='PASS');
  if(fails.length!==1||fails[0].result!=='FAIL')return [];
  return [{...p,why:fails[0].reason}];
 }).sort((a,b)=>Math.abs(a.gap)-Math.abs(b.gap));
}

export function observation(profile,form){
 const {symbol,day,decision,long}=profile;
 return {symbol,day,revision:decision.id,status:decision.finalStatus,tier:long?.tier??'',price:decision.price,
  zone:long?.zone??null,reason:long?.reason??profile.why,stop:long?.stop??null,
  note:form.note.trim(),below:Number(form.below),above:Number(form.above),at:Date.now()};
}

export function readJournal(value,mode){
 const data=JSON.parse(value);
 const validPrice=n=>Number.isFinite(n)&&n>=0&&n<=1e10;
 if(!data||data.version!==1||data.mode!==mode||!Array.isArray(data.notes)||data.notes.length>10000||
  !data.notes.every(r=>r&&/^[A-Z][A-Z0-9]{2,9}$/.test(r.symbol)&&isIsoDay(r.day)&&
   ['note','status','tier','reason','revision'].every(k=>typeof r[k]==='string'&&r[k].length<=2000)&&
   validPrice(r.below)&&validPrice(r.above)&&(!r.above||r.above>r.below)&&
   (r.price==null||validPrice(r.price))&&(r.stop==null||validPrice(r.stop))&&
   (r.zone==null||Array.isArray(r.zone)&&r.zone.length===2&&r.zone.every(validPrice))&&Number.isSafeInteger(r.at)&&r.at>0)||
   !Array.isArray(data.splits)||!data.splits.every(x=>x&&/^[A-Z][A-Z0-9]{2,9}$/.test(x.symbol)&&isIsoDay(x.opened)&&
     Number.isSafeInteger(x.qty)&&x.qty>0&&Number.isSafeInteger(x.short)&&x.short>=0&&x.short<=x.qty))throw Error('Kiểm tra tệp, chế độ, mốc và số lượng.');
 return data;
}

export function alerts(book,notes){
 const seen=new Set(),out=[];
 for(const row of [...notes].sort((a,b)=>b.at-a.at)){
  const p=book.profiles.get(row.symbol);
  if(!p||seen.has(row.symbol)||row.day>book.day)continue;
  seen.add(row.symbol);
  const x=p.decision.price;
  const changes=[];
  if(x>0){
   if(row.stop&&x<=row.stop)changes.push('Mất mốc dài hạn đã lưu');
   if(row.below&&x<=row.below)changes.push('Chạm mốc dưới');
   if(row.above&&x>=row.above)changes.push('Chạm mốc trên');
   if(row.zone&&x>=row.zone[0]&&x<=row.zone[1])changes.push('Trong vùng đã lưu');
  }
  if(row.status!==p.decision.finalStatus)changes.push('T+ '+row.status+' → '+p.decision.finalStatus);
  if(row.tier!==(p.long?.tier??''))changes.push('Nhóm tích sản thay đổi');
  if(row.reason!==(p.long?.reason??p.why))changes.push('Luận điểm thay đổi');
  if(changes.length)out.push({row,changes});
 }
 return out;
}

// Từng ngày một trọng số để một phiên có hàng trăm mã không chi phối cả giai đoạn.
export function drift(picks,feeds){
 const groups=new Map();
 for(const p of picks){
  if(p.source==='COHORT'&&p.bucket!=='PASS')continue;
  const score=scorePick(p,feeds,10);
  if(score.state!=='DONE')continue;
  const source=p.source==='COHORT'?'PASS':p.source;
  if(!groups.has(source))groups.set(source,new Map());
  const days=groups.get(source);
  if(!days.has(p.session))days.set(p.session,[]);
  days.get(p.session).push(score.excess);
 }
 const avg=a=>a.length?sum(a)/a.length:null;
 return [...groups].map(([source,map])=>{
  const daily=[...map].sort(([a],[b])=>a.localeCompare(b)).map(([,list])=>avg(list));
  const recent=daily.length>=10?avg(daily.slice(-10)):null;
  const prior=daily.length>=20?avg(daily.slice(-20,-10)):null;
  return {source,n:daily.length,recent,prior,flag:prior!=null&&recent<0&&recent<prior};
 });
}
