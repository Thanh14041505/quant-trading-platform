import {windows,phaseWatch} from './phase-leaders.mjs';
import {hasTicket} from './priorities.mjs';
import {timing} from './quality-timing.mjs';

export const longWindows=windows.filter(h=>h>=60);
export function baseline(phase,report){
 if(!phase?.current||phase.current!==report.current||phase.day!==report.day||report.failed.length)return null;
 const plans={},active={};
 for(const h of longWindows){
  for(const [state,data] of Object.entries(phase.horizons[h])){
   const leaders=new Set(data.sectors.filter(r=>r.stats?.pass).map(r=>r.name));
   for(const {name,industry,stats:s} of data.stocks){
    if(!s?.pass)continue;
    plans[[state,h,name]]={industry,net:s.net,excess:s.excess,n:s.independent.n,
     separate:s.independent.net,without:s.without,prob:s.prob,leader:leaders.has(industry)};
   }
  }
  for(const {name,stock} of phaseWatch(phase,report,h))active[[phase.current,h,name]]=stock.latest.ids;
 }
 return {day:phase.day,current:phase.current,plans,active};
}

// Bản nghiên cứu đầu phiên được giữ nguyên. Không dùng phiên tương lai khi tải bản lưu cũ.
export function retain(history=[],now){
 if(history.some(p=>p.day===now.day))return history;
 return [...history,now].sort((a,b)=>a.day.localeCompare(b.day)).slice(-10);
}
export function prior(history,day,previous){
 return history.find(p=>p.day===previous&&p.day<day);
}

export function connect({now,before,stocks,book,facts,settings}){
 const byCode=new Map();
 const get=symbol=>{
  if(!byCode.has(symbol))byCode.set(symbol,{symbol,matches:[],past:[]});
  return byCode.get(symbol);
 };
 for(const [key,ids] of Object.entries(now.active)){
  const [,h,symbol]=key.split(','),plan=now.plans[key],old=before?.plans[key];
  const confirmed=!!old&&old.industry===plan.industry;
  const fresh=confirmed&&ids.some(id=>!before.active[key]?.includes(id));
  get(symbol).matches.push({h:+h,...plan,confirmed,fresh,old:confirmed?old:null});
 }
 for(const key of Object.keys(before?.active??{})){
  const [,h,symbol]=key.split(',');
  get(symbol).past.push(+h);
 }
 const map=new Map(stocks.map(s=>[s.symbol,s]));
 for(const row of byCode.values()){
  const s=map.get(row.symbol),profile=book?.day===now.day?book.profiles.get(row.symbol):null;
  const risk=!s?'Thiếu giá khớp phiên':s.latest.warnings.join(' · ')||
   (before&&before.current!==now.current&&row.past.length?'Thị trường đổi pha, xem lại luận điểm':'');
  const confirmed=row.matches.some(r=>r.confirmed);
  const fresh=row.matches.some(r=>r.fresh);
  const ticket=!!(!risk&&confirmed&&hasTicket(profile)&&['READY','PROBE'].includes(profile.decision.finalStatus));
  Object.assign(row,{s,risk,confirmed,fresh,profile,ticket,quality:s?timing(s,facts?.[row.symbol],settings):null});
 }
 // Không chọn kỳ có ròng cao nhất sau khi xem dữ liệu. Ưu tiên kỳ ngắn nhất đã xác nhận.
 const score=r=>r.matches.find(m=>m.confirmed)??r.matches[0];
 return [...byCode.values()].sort((a,b)=>Number(b.ticket)-Number(a.ticket)||Number(!a.risk)-Number(!b.risk)||
  Number(b.fresh)-Number(a.fresh)||Number(b.confirmed)-Number(a.confirmed)||
  Number(!!b.matches.length)-Number(!!a.matches.length)||Number(b.quality?.rank===3)-Number(a.quality?.rank===3)||
  Number(!!score(b)?.leader)-Number(!!score(a)?.leader)||(score(b)?.without??0)-(score(a)?.without??0)||a.symbol.localeCompare(b.symbol));
}
