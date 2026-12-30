import {readRecord,writeRecord} from '../hold/storage.mjs';

export const VERSION='fit-3';
const key=VERSION+':latest';
export const order=['Chính (thử nghiệm)','Bổ trợ','Tham khảo','Thiếu mẫu','Loại'];
export const sortRows=(a,b)=>order.indexOf(a.role)-order.indexOf(b.role)||(b.adjusted??-Infinity)-(a.adjusted??-Infinity)||b.n-a.n;
export const fmt=(n,unit='%')=>Number.isFinite(n)?n.toFixed(2)+unit:'—';

export async function publish(result,parent,labels){
 if(!parent||result.config.pit||result.failed.length)return;
 const people=Object.fromEntries(result.people.map(p=>{
  const ranked=[...p.rows].sort(sortRows);
  const items=[...new Set([...ranked.filter(r=>r.id===p.candidate),...ranked.filter(r=>r.today).slice(0,3),...ranked.slice(0,3)])];
  return [p.symbol,items.map(({id,n,role,net,today,plan,recent})=>({id,label:labels[id],n,role,net,today,plan,recent}))];
 }));
 await writeRecord(key,{parent,people,preferred:Object.fromEntries(result.people.map(p=>[p.symbol,p.candidate])),config:result.config,day:result.day});
 window.dispatchEvent(new Event('quantlens.fit'));
}
let pending;
export function readFit(){
 if(!pending)pending=readRecord(key).finally(()=>{pending=null;});
 return pending;
}
