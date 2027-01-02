import {vnDateFromUnix} from '../quant/dates';
import {liquidityFloor} from '../liquidity';
import {prepare,mean} from './signals.mjs';
import {methods,opportunityAt,radarRules,sectorContext} from './radar-rules.mjs';
import {scannerPhases} from './daily-study.mjs';
import {cutsFor} from './selection.mjs';
import {simulator} from './replay.mjs';
import {holding,preparePhase} from './phase-leaders.mjs';

// Các kỳ dùng để chọn trước chia sẻ cùng điểm vào và cùng cửa sổ chờ 60 phiên.
// Các phép giữ dài chỉ mô tả, không tham gia chọn cách bán.
export const rulesVersion='RULE-1';
export const paths=[
 ['T+3',3,'BASE'],['T+5',5,'BASE'],['T+10',10,'BASE'],['T+20',20,'BASE'],
 ['T+60',60,'BASE'],['Mất MA20',60,'MA'],['Bám đỉnh 3 ATR',60,'TRAIL'],['Giữ 60',60,'TIME'],
];
export const years=[126,252,504,756];
const names=paths.map(p=>p[0]);
const control=2;

export function sampleQuote(q,index,settings,context,phases,dates){
 const data=prepare(q,index,settings),{a,off}=data;
 const read=radarRules(data,q.industry,context),sim=simulator(data,index,q.symbol,settings);
 const long=preparePhase(q,dates,settings),after=new Map(),events=[];
 let ids=[],signals=0,miss=0,unready=0,screened=0;
 const floor=liquidityFloor('entry',settings.minValue*1e6);
 let value=0,liquid=false;
 for(let i=0;i<a.length;i++){
  const b=a[i],start=i+off;
  value+=b.close*b.volume;
  if(i>=20)value-=a[i-20].close*a[i-20].volume;
  if(i<60||!b.volume||q.active?.[i]===false)continue;
  const raw=opportunityAt(read,data,i).ids;
  const ok=value/20>=floor&&b.close>=settings.minPrice;
  if(start===index.length-1){ids=raw;liquid=ok;break;}
  if(!raw.length)continue;
  signals++;
  if(!ok){screened++;continue;}
  const ready=raw.filter(id=>!(start<=after.get(id)));
  if(!ready.length)continue;
  if(start+61>=index.length-1){unready++;continue;}
  if(!long.buy[i]){miss++;continue;}
  const plays=paths.map(([,h,mode])=>sim.trade(i,'OPEN',mode,h,b.close,true));
  if(plays.some(t=>t.state==='miss')){miss++;continue;}
  if(plays.some(t=>t.state!=='done'||t.end>=index.length-1)){unready++;continue;}
  const end=Math.max(start+61,...plays.map(t=>t.end));
  for(const id of ready)after.set(id,end);
  const extended=years.map(h=>{
   const held=holding(long,start,h,index);
   if(!held||held.end>=index.length-1)return null;
   return [held.net,held.heavy,held.excess,held.end];
  });
  // Véc-tơ theo thứ tự paths để không lưu nến trong bộ nhớ đệm.
  events.push({start,end,phase:phases[start],ids:ready,extended,
   net:plays.map(t=>t.net),heavy:plays.map(t=>t.heavy),excess:plays.map(t=>t.excess),
   mae:plays.map(t=>t.mae),days:plays.map(t=>t.end-start-1),breach:plays[control].breach});
 }
 return {symbol:q.symbol,industry:q.industry,ids,liquid,events,signals,screened,miss,unready};
}

export function ruleStudy({quotes,index,settings},progress=()=>{}){
 const dates=index.map(b=>vnDateFromUnix(b.time)),phases=scannerPhases(index,settings);
 const context=sectorContext(quotes,index),stocks=[],issues=[];
 let failed=false;
 for(const [i,q] of quotes.entries()){
  try{
   if(q.sessions.length<61||q.sessions.at(-1).time!==index.at(-1).time)issues.push(q.symbol+' · Thiếu nến cùng lịch');
   else stocks.push(sampleQuote(q,index,settings,context,phases,dates));
  }catch(e){failed=true;issues.push(q.symbol+' · '+String(e));}
  if((i+1)%10===0)progress(i+1,quotes.length);
 }
 return {version:rulesVersion,failed,day:dates.at(-1),phase:phases.at(-1),stocks,issues,dates,cuts:cutsFor(index.length)};
}

// Đếm theo cụm để một đợt hồi cùng ngày không được tính như nhiều lần xác nhận độc lập.
export function measurePath(list,path){
 const groups=new Map(),n=list.length;
 let sum=0,excess=0,heavy=0,mae=0,days=0,breach=0,wins=0;
 for(const t of list){
  const i=path??t.pick,v=t.net[i],block=Math.floor(t.start/20);
  sum+=v;heavy+=t.heavy[i];excess+=t.excess[i];mae+=t.mae[i];days+=t.days[i];breach+=t.breach;
  wins+=Number(v>0);
  const g=groups.get(block)??{value:0,lift:0,size:0};
  g.value+=v;g.lift+=v-t.net[control];g.size++;
  groups.set(block,g);
 }
 const group=[...groups.values()],blocks=group.length;
 const gains=group.map(g=>g.value/g.size),lift=group.map(g=>g.lift/g.size);
 const omit=xs=>blocks>1?(mean(xs)*blocks-Math.max(...xs))/(blocks-1):null;
 const avg=x=>n?x/n:null;
 const trimmed=omit(gains),robust=omit(lift);
 const base=path===control||path==null&&list.every(t=>t.pick===control);
 return {path,n,blocks,net:avg(sum),equal:mean(gains),trimmed,lift:mean(lift),robust,heavy:avg(heavy),excess:avg(excess),
  mae:avg(mae),days:avg(days),hit:avg(100*breach),win:avg(100*wins),
  pass:n>=12&&blocks>=4&&sum>0&&heavy>0&&excess>0&&trimmed>0&&(base||robust>0)};
}
const compare=list=>names.map((_,k)=>measurePath(list,k));
const strongest=grid=>grid.filter(r=>r.pass).sort((a,b)=>b.trimmed-a.trimmed||a.path-b.path)[0];
export function testPaths(events,cuts){
 const trials=[],folds=[];
 for(let k=0;k<cuts.length-1;k++){
  const start=cuts[k],end=cuts[k+1],earlier=events.filter(t=>t.end<start);
  const pick=strongest(compare(earlier))?.path;
  const next=pick==null?[]:events.filter(t=>t.start>=start&&t.end<end);
  trials.push(...next.map(t=>({...t,pick})));
  folds.push({pick,train:earlier.length,n:next.length,net:mean(next.map(t=>t.net[pick]))});
 }
 const fit=measurePath(trials,null),grid=compare(events),candidate=strongest(grid)?.path;
 const later=events.filter(t=>t.start>=cuts[0]);
 const valid=fit.pass&&folds.filter(f=>f.net>0).length>=2&&candidate!=null&&measurePath(later,candidate).pass;
 return {n:events.length,grid,fit,folds,candidate,choice:valid?candidate:null};
}

// Một mã không góp hai lần chồng nhau cho cùng một kỳ giữ dài.
export function longComparison(list){
 return years.map((h,i)=>{
  const free=new Map(),sample=[];
  for(const row of list){
   const t=row.extended[i];
   if(!t||row.start<=free.get(row.symbol))continue;
   sample.push(row);free.set(row.symbol,t[3]);
  }
  const nums=sample.map(row=>row.extended[i][0]);
  return {h,n:sample.length,blocks:new Set(sample.map(t=>Math.floor(t.start/h))).size,
   net:mean(nums),base:mean(sample.map(t=>t.net[control])),heavy:mean(sample.map(t=>t.extended[i][1])),
   excess:mean(sample.map(t=>t.extended[i][2])),win:mean(nums.map(v=>Number(v>0)*100))};
 });
}

export function ruleTable(report,{phase='',industry='',query='',family='',active=false}={}){
 const terms=query.toUpperCase().split(/[,\s]+/).filter(Boolean);
 const stocks=report.stocks.filter(s=>(!industry||s.industry===industry)&&(!terms.length||terms.includes(s.symbol)));
 const groups=new Map(methods.filter(m=>!family||m.family===family).map(m=>[m.id,{...m,events:[],live:[]}]));
 for(const stock of stocks){
  for(const id of stock.ids)groups.get(id)?.live.push(stock);
  for(const e of stock.events){
   if(phase&&phase!==e.phase)continue;
   for(const id of e.ids)groups.get(id)?.events.push({...e,symbol:stock.symbol,industry:stock.industry});
  }
 }
 return [...groups.values()].filter(g=>!active||g.live.length).map(g=>({...g,...testPaths(g.events,report.cuts)}))
  .sort((a,b)=>Number(b.choice!=null)-Number(a.choice!=null)||Number(b.candidate!=null)-Number(a.candidate!=null)||
   Number(!!b.live.length)-Number(!!a.live.length)||b.fit.n-a.fit.n||b.n-a.n||a.id.localeCompare(b.id));
}

// Một quy tắc tốt ở toàn ngành hoặc một pha khác không chuyển thành lợi thế của mã hôm nay.
export function matchedNow(report,table){
 if(!report.phase||report.phase==='UNKNOWN')return [];
 const matches=[];
 for(const method of table)for(const stock of method.live){
  if(!stock.liquid)continue;
  const rows=stock.events.filter(t=>t.phase===report.phase&&t.ids.includes(method.id));
  if(rows.length<12)continue;
  const result=testPaths(rows,report.cuts);
  if(result.choice!=null)matches.push({symbol:stock.symbol,id:method.id,choice:result.choice,fit:result.fit});
 }
 return matches.sort((a,b)=>b.fit.blocks-a.fit.blocks||b.fit.n-a.fit.n||a.symbol.localeCompare(b.symbol));
}
