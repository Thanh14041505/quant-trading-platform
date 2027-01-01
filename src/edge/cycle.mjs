// Một sự kiện khi nhãn đã xác nhận thay đổi. Không lùi điểm mua về đáy/đỉnh sau khi biết kết quả.
import {regimeSeries,REGIMES} from '../overview/regime-lab';
import {computeFeatures} from '../quant/indicators';
import {vnDateFromUnix} from '../quant/dates';
import {preparePhase,holding} from './phase-leaders.mjs';
import {simulator} from './replay.mjs';

const order=Object.keys(REGIMES);
export function changes(states){
 const events=[];
 let anchor=null,visited=new Set();
 for(let start=0;start<states.length;start++){
  const to=states[start],from=states[start-1];
  if(!to){anchor=null;continue;}
  if(to===from)continue;
  // Đếm đích đầu tiên sau cực gần nhất, kể cả khi ở giữa có pha khác.
  if(from)events.push({start,from,to,via:anchor&&!visited.has(to)?anchor:null});
  if(to==='STRONG_BEAR'||to==='STRONG_BULL'){
   anchor=to;visited=new Set();
  }
  visited.add(to);
 }
 return events;
}

// Biết nhãn lúc đóng cửa, bán từ mở cửa kế tiếp. Bull mạnh về Bull vẫn giữ.
export function exitDays(states,start,h){
 let change=h,weak=h;
 for(let i=start+1;i<start+h;i++){
  if(!states[i])return null;
  if(states[i]===states[i-1])continue;
  change=Math.min(change,i-start);
  if(order.indexOf(states[i])>Math.max(1,order.indexOf(states[i-1]))){
   weak=i-start;break;
  }
 }
 return {change:Math.max(3,change),weak:Math.max(3,weak)};
}

export function cycleStudy({index,quotes,settings},h){
 const dates=index.map(b=>vnDateFromUnix(b.time)),states=regimeSeries(index,quotes);
 const events=changes(states).map(e=>({...e,day:dates[e.start],
  rows:/** @type {Array<{name:string,industry:string|null,start:number,end:number,net:number,heavy:number,excess:number,fast:number,change:number,weak:number,mae:number,weakDays:number,fastDays:number}>} */ ([]),
  exits:e.start+1+h<index.length?exitDays(states,e.start,h):null}));
 for(const q of quotes){
  const a=q.sessions;
  if(a.length<61)continue;
  const p=preparePhase(q,dates,settings);
  const sim=simulator({a,f:computeFeatures(a),off:p.offset},index,q.symbol,settings);
  for(const {start,exits,rows} of events){
   if(!exits)continue;
   const held=holding(p,start,h,index),i=start-p.offset;
   if(!held||i<19)continue;
   const fast=sim.trade(i),weak=holding(p,start,exits.weak,index),change=holding(p,start,exits.change,index);
   if(fast.state!=='done'||!weak||!change)continue;
   // Đáy trong lúc giữ so với giá mở mua. Chỉ dùng giá mở của ngày bán.
   const k=held.end-p.offset;
   let low=a[k].open;
   for(let j=i+1;j<k;j++)low=Math.min(low,a[j].low);
   rows.push({name:q.symbol,industry:q.industry,...held,fast:fast.net,weak:weak.net,change:change.net,
    mae:100*(low/a[i+1].open-1),weakDays:weak.end-start-1,fastDays:fast.end-start-1});
  }
 }
 return events;
}

function avg(rows){
 const mean=k=>rows.reduce((s,r)=>s+r[k],0)/rows.length;
 return {net:mean('net'),fast:mean('fast'),weak:mean('weak'),change:mean('change'),
  excess:mean('excess'),heavy:mean('heavy'),mae:mean('mae'),weakDays:mean('weakDays'),fastDays:mean('fastDays')};
}
function bucket(map,key,row){
 if(!map.has(key))map.set(key,[]);
 map.get(key).push(row);
}

export function summarizeTurns(events,from,to,via=false){
 const subset=events.filter(e=>e.to===to&&(!from||(via?e.via:e.from)===from));
 const stocks=new Map(),sectors=new Map(),basket=[];
 const combine=(rows,e)=>({...avg(rows),members:rows.length,day:e.day,start:e.start,
  end:Math.max(...rows.map(r=>r.end))});
 for(const e of subset){
  if(!e.rows.length)continue;
  basket.push(combine(e.rows,e));
  const groups=new Map();
  for(const r of e.rows){
   bucket(stocks,r.name,{...r,day:e.day});
   if(r.industry)bucket(groups,r.industry,r);
  }
  for(const [name,rows] of groups)if(rows.length>=3)bucket(sectors,name,combine(rows,e));
 }
 function stats(name,rows){
  let end=-1,separate=0;
  for(const r of rows)if(r.start>=end){end=r.end;separate++;}
  const m=avg(rows),n=rows.length;
  const without=n>1?(m.net*n-Math.max(...rows.map(r=>r.net)))/(n-1):null;
  return {name,industry:rows[0].industry,rows,n,separate,...m,without,
   prob:100*rows.filter(r=>r.net>0).length/n,worst:Math.min(...rows.map(r=>r.net))};
 }
 const rank=map=>Array.from(map,([key,rows])=>stats(key,rows)).sort((a,b)=>
  Number(b.separate>=5)-Number(a.separate>=5)||b.net-a.net||b.n-a.n||a.name.localeCompare(b.name,'vi'));
 return {total:subset.length,stocks:rank(stocks),sectors:rank(sectors),basket:basket.length?stats('Toàn rổ',basket):null};
}
