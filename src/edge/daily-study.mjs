// Kiểm định cơ hội giá. Không truyền vé Scanner, điểm tổng hoặc dữ liệu doanh nghiệp hiện tại vào lịch sử.
import {regimeHistory,detectRegime} from '../quant/regime';
import {vnDateFromUnix} from '../quant/dates';
import {emaSeries} from '../quant/math';
import {tradingCosts} from '../trading-costs';
import {fillPrice,lockedSide} from '../quant/fills';
import {boardFor} from '../entry-pricing';
import {prepare,mean} from './signals.mjs';
import {dailySetups,reversalPlans,playReversal} from './reversal-model.mjs';
import {preparePhase,holding} from './phase-leaders.mjs';
import {readStage,routeReport,exitTrial} from './exit-paths.mjs';
import {median} from '../research/market.mjs';
import {cutsFor} from './selection.mjs';

import {recoveryTape} from './recovery.mjs';

export const edition='DIEM-3';
export const terms=[3,5,10,20],longTerms=[60,126,252,504,756,'trend'];
export const styles={open:'Mở trong vùng',pullback:'Chờ lùi trong phiên',confirm:'Xác nhận thêm 1 phiên'};
const wanted=new Set(Object.values(dailySetups).flatMap(s=>s.ids));
const date=b=>vnDateFromUnix(b.time);
const band=(a,n)=>{
 if(a.length<n)return null;
 const bars=a.slice(-n),low=Math.min(...bars.map(b=>b.low)),high=Math.max(...bars.map(b=>b.high));
 return high>low?{low,high,n,position:100*(a.at(-1).close-low)/(high-low)}:null;
};

export function locationOf({a,f}){
 const b=a.at(-1),i=a.length-1;
 const ranges=[252,504,756].map(n=>band(a,n));
 const range=ranges[2]??ranges[1];
 const support=Math.min(...f.low.slice(-21,-1)),previous=Math.min(...f.low.slice(-41,-21));
 const atr=f.atr14[i],ma=f.ma20[i],old=f.ma20[i-5],base=f.ma50[i];
 const rising=ma>old&&ma>base&&base>f.ma50[i-10];
 const regain=b.close>f.ma9[i]&&b.close>a[i-1].close&&b.low>=support&&b.close>=(b.high+b.low)/2;
 const nearLow=!!range&&range.position<=25,high=!!range&&range.position>=80;
 const momentum=b.close>ma&&ma>old&&b.close>a[i-20].close;
 return {ranges,range,nearLow,high,momentum,rising,regain,support,previous,atr,ma,base,
  stable:support>=previous&&b.low>=support,ma9:f.ma9[i],change20:100*(b.close/a[i-20].close-1),
  value:mean(a.slice(-20).map(x=>x.close*x.volume)),volume:b.volume};
}

// Xác nhận sau một phiên chỉ dùng để đặt lệnh vào phiên tiếp theo.
export function confirms(b,plan){
 return !!(b?.volume>0&&b.close>=plan.price&&b.close>b.open&&b.low>plan.stop&&b.high<plan.target);
}

export function summarize(sample){
 const n=sample.length,net=mean(sample.map(t=>t.net)),blocks=new Set(sample.map(t=>Math.floor(t.start/20))).size;
 const stress=mean(sample.map(t=>t.stress)),excess=mean(sample.map(t=>t.excess));
 const trimmed=n>1?(n*net-Math.max(...sample.map(t=>t.net)))/(n-1):null;
 const won=sample.filter(t=>t.net>0).length,hit=sample.filter(t=>t.breach).length;
 return {n,blocks,net,stress,excess,trimmed,won,hit,rate:n?100*hit/n:null,
  pass:n>=12&&blocks>=4&&trimmed>0&&stress>0&&excess>0};
}

const bin=p=>(p.zone.high-p.stop)/p.atr<1?'tight':'wide';
const groupKeys=r=>[r.symbol,r.industry,'*'].map((key,i)=>key&&[i,key,r.phase,r.family].join('|'));
const add=(map,k,v)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(v);};

// Mẫu có đủ 22 phiên sau ngày báo, cùng thời gian quan sát cho các lựa chọn ngắn.
// Cùng mã × họ × cách mua, chỉ lấy cơ hội kế tiếp sau cửa sổ 20 phiên của lần khớp trước.
export function collectTrades(plan,d,i,index,symbol,settings,until,phase,industry){
 const start=i+d.off,rows=[],{a}=d;
 for(const style of Object.keys(styles)){
  const delay=style==='confirm'?1:0;
  if(delay&&!confirms(a[i+1],plan))continue;
  const id=plan.family+style;
  if(start<(until[id]??0))continue;
  const tests=terms.map(h=>playReversal(plan,d,i+delay,index,symbol,settings,style==='pullback',h));
  if(tests.some(t=>t.state!=='done'))continue;
  const end=Math.max(...tests.map(t=>t.end),start+22);
  until[id]=Math.max(start+delay+21,...tests.map(t=>t.end));
  if(end>=index.length)continue;
  /** @type {Record<string,{net:number,start:number,stress?:number,excess?:number,breach?:boolean,end?:number}>} */
  const out={};
  const row={start,end,symbol,industry,phase,family:plan.family,style,bin:bin(plan),out};
  for(const [j,h] of terms.entries()){
   const {net,stress,excess,breach}=tests[j];
   row.out[h]={net,stress,excess,breach,start};
  }
  {
   // Cùng giá mua, giữ không SL/TP làm đối chứng với T+ hoặc thoát theo xu hướng.
   const entry=i+1+delay,price=tests[0].priceIn,cost=tradingCosts(settings);
   const debit=fillPrice(price,'BUY',cost.slip,plan.board)*(1+cost.buyFeeRate);
   for(const h of longTerms){
    const max=h==='trend'?252:h;
    if(entry+max>=a.length)continue;
    let k=entry+max;
    if(h==='trend')for(let x=entry+3;x<k;x++){
     if(a[x-1].close<d.f.ma50[x-1]&&a[x-2].close<d.f.ma50[x-2]){k=x;break;}
    }
    while(k<a.length&&lockedSide(a[k],a[k-1].close,boardFor(settings,symbol,date(a[k])),'SELL'))k++;
    if(k>=a.length)continue;
    const credit=fillPrice(a[k].open,'SELL',cost.slip,boardFor(settings,symbol,date(a[k])))*(1-cost.sellFeeRate);
    row.out[h]={start,end:k+d.off,net:100*(credit/debit-1)};
   }
  }
  rows.push(row);
 }
 return rows;
}

function candidates(rows){
 const choices=[];
 for(const style of Object.keys(styles)){
  const own=rows.filter(t=>t.style===style);
  for(const h of terms){
   const s=summarize(own.map(t=>t.out[h]));
   choices.push({style,h,...s});
  }
 }
 return choices;
}
const best=choices=>choices.filter(t=>t.pass).sort((a,b)=>b.trimmed-a.trimmed||a.h-b.h)[0];
const valid=(rows,start,end)=>rows.filter(t=>t.start>=start&&t.end<end);
function paired(rows,style,h){
 const own=rows.filter(r=>r.style===style);
 return longTerms.map(term=>{
  const both=own.filter(t=>t.out[term]);
  const values=both.map(t=>t.out[term].net),n=values.length,avg=mean(values);
  return {term,n,blocks:new Set(both.map(t=>Math.floor(t.start/20))).size,
   short:mean(both.map(t=>t.out[h].net)),long:avg,median:median(values),
   trimmed:n>1?(n*avg-Math.max(...values))/(n-1):null,won:n?100*values.filter(v=>v>0).length/n:null};
 });
}

// Phải chọn cách mua và kỳ hạn bằng dữ liệu trước đoạn. Rủi ro dùng khoảng cách SL đã biết khi đặt kế hoạch.
export function validate(rows,cuts){
 const tests=[],predicted=[],folds=[];
 for(let k=1;k<cuts.length;k++){
  const start=cuts[k-1],prior=valid(rows,0,start),next=valid(rows,start,Math.min(cuts[k],cuts.at(-1)-1));
  const pick=best(candidates(prior));
  const orders=pick?next.filter(r=>r.style===pick.style).map(r=>r.out[pick.h]):[];
  tests.push(...orders);
  folds.push({style:pick?.style,h:pick?.h,...summarize(orders)});
  for(const style of Object.keys(styles)){
   for(const bucket of ['tight','wide']){
    const match=t=>t.style===style&&t.bin===bucket;
    const past=summarize(prior.filter(match).map(t=>t.out[3]));
    if(past.n<12||past.blocks<4)continue;
    for(const t of next.filter(match))predicted.push({style,bucket,rate:past.rate,hit:+t.out[3].breach});
   }
  }
 }
 const fit=summarize(tests),positive=folds.filter(s=>s.net>0).length;
 const complete=valid(rows,0,cuts.at(-1)-1),next=best(candidates(complete));
 const outside=rows.filter(t=>t.start>=cuts[0]&&t.end<cuts.at(-1)-1);
 const grid=candidates(outside);
 const pick=next&&grid.find(s=>s.style===next.style&&s.h===next.h);
 const passed=!!(fit.pass&&positive>=2&&pick?.pass);
 return {folds,fit,grid,passed,next,positive,predicted,outside};
}

function evidence(study,plan){
 const {folds,fit,grid,passed,next,positive,predicted,outside}=study;
 const style=plan.delayed?'confirm':next?.style??'open',h=next?.style===style?next.h:10;
 const own=outside.filter(r=>r.style===style),bucket=bin(plan);
 const risk=summarize(own.filter(r=>r.bin===bucket).map(t=>t.out[3]));
 const matches=predicted.filter(t=>t.style===style&&t.bucket===bucket);
 const ready=risk.n>=12&&risk.blocks>=4;
 const forecast=ready?{...risk,bucket,checked:matches.length,expected:mean(matches.map(x=>x.rate)),
  observed:matches.length?100*mean(matches.map(x=>x.hit)):null}:null;
 return {folds,fit,grid,passed:passed&&next?.style===style,next,positive,style,h,forecast,paired:paired(outside,style,h)};
}

function indexByGroup(rows){
 const groups=new Map();
 for(const row of rows)for(const k of groupKeys(row))if(k)add(groups,k,row);
 return groups;
}
export function enrich(current,events,cuts){
 const groups=indexByGroup(events),cache=new Map();
 for(const r of current)for(const plan of r.plans){
  if(!plan.eligible)continue;
  const keys=groupKeys({...r,family:plan.family,phase:plan.signalPhase??r.phase});
  const levels=keys.map(k=>k&&groups.get(k)||[]);
  const stats=levels.map(list=>summarize(list.filter(t=>t.style==='open'&&t.start>=cuts[0]&&t.end<cuts.at(-1)-1).map(t=>t.out[10])));
  // Chọn mức chi tiết theo độ phủ, không tìm nhóm nào có lãi nhất.
  const source=stats.findIndex(s=>s.n>=12&&s.blocks>=4);
  const level=source<0?2:source,key=keys[level];
  if(!cache.has(key))cache.set(key,validate(levels[level],cuts));
  plan.study={...evidence(cache.get(key),plan),level,stats};
 }
}

export function scannerPhases(index,settings,quick=false){
 const phases=regimeHistory(index);
 if(settings.bars<index.length)for(let j=quick?Math.max(settings.bars,index.length-2):settings.bars;j<index.length;j++){
  phases[j]=detectRegime(index.slice(j+1-settings.bars,j+1)).regime;
 }
 return phases;
}

export function dailyStudy({index,quotes,settings,quick=false},progress=()=>{}){
 const phases=scannerPhases(index,settings,quick),cuts=cutsFor(index.length),day=date(index.at(-1));
 const current=[],events=[],issues=[],history=[],trials=[],dates=index.map(date);
 const recovery={windows:[],events:[],limit:index.length-1,cut:cuts[0]};
 for(const [pos,q] of quotes.entries()){
  try{
   const a=q.sessions,i=a.length-1;
   if(i<60||date(a[i])!==day||a[i].close!==q.price){issues.push(q.symbol+' · thiếu nến cùng lịch');continue;}
   const d=prepare(q,index,settings,wanted);
   d.ema21=emaSeries(d.f.close,21);
   const plansAt=k=>reversalPlans(d,k,q.symbol,d.triggers(k),settings,index);
   const plans=plansAt(i);
   const yesterday=plansAt(i-1);
   for(const p of yesterday){
    if(p.eligible&&confirms(a[i],p))plans.push({...p,delayed:true,origin:date(a[i-1]),signalPhase:phases.at(-2)});
   }
   const tape=recoveryTape(q,d,index,phases,settings,quick);
   recovery.windows.push(...tape.windows);
   recovery.events.push(...tape.events);
   const rebound=tape.events.filter(e=>e.signal===recovery.limit);
   const row={symbol:q.symbol,industry:q.industry,price:q.price,rebound,phase:phases.at(-1),stage:readStage(d,i,index),location:locationOf(d),plans};
   if(a[i].volume>0)current.push(row);else issues.push(q.symbol+' · phiên chốt không có khối lượng');
   if(!quick){
    history.push(...structureEvents(q,d,index,dates,settings,phases));
    const until={};
    let free=60;
    for(let k=60;k+22<i;k++){
     const daily=plansAt(k);
     if(k>=free&&k+61<i&&daily.length){
      const trial=exitTrial(daily,d,k,index,q.symbol,q.industry,phases[k+d.off],settings);
      if(trial){trials.push(trial);free=k+21;}
     }
     for(const p of daily)if(p.eligible)
      events.push(...collectTrades(p,d,k,index,q.symbol,settings,until,phases[k+d.off],q.industry));
    }
   }
  }catch(e){issues.push(q.symbol+' · '+String(e));}
  if((pos+1)%15===0)progress(pos+1,quotes.length);
 }
 if(!quick){enrich(current,events,cuts);compareStructure(current,history);}
 return {day,phase:phases.at(-1),current,issues,recovery,quick,version:edition,total:quotes.length,
  routes:quick?null:routeReport(trials,cuts,current),
  recoveries:history.map(t=>({symbol:t.symbol,industry:t.industry,phase:t.phase,family:t.family,start:t.start,day:dates[t.start],
   net:Object.fromEntries(Object.entries(t.out).map(([key,value])=>[key,value.net]))})),
  review:quick?null:phaseReview(events,history,cuts),
  validation:cuts.slice(0,3).map(i=>date(index[i])),events:events.length};
}

// Đối chứng riêng cho tích sản. Không yêu cầu có tín hiệu T+ và không dùng báo cáo hiện tại để chọn quá khứ.
const positionKey=x=>x<=25?'low':x>=80?'high':'mid';
export function structureEvents(q,d,index,dates,settings,phases){
 const {a,f,off}=d,events=[];
 if(a.length<565)return events;
 const p=preparePhase(q,dates,settings);
 let allow=503;
 for(let i=503;i+61<a.length-1;i++){
  const b=a[i],start=i+off;
  if(i<allow||!p.buy[i]||b.close<=f.ma9[i]||b.close<=a[i-1].close||b.close<(b.high+b.low)/2)continue;
  const floor=Math.min(...f.low.slice(i-20,i));
  if(b.low<floor||floor<Math.min(...f.low.slice(i-40,i-20)))continue;
  const n=i>=755?756:504,low=Math.min(...f.low.slice(i-n+1,i+1)),high=Math.max(...f.high.slice(i-n+1,i+1));
  if(!(high>low))continue;
  const family=positionKey(100*(b.close-low)/(high-low));
  if(family!=='low'&&!(f.ma20[i]>f.ma20[i-5]&&f.ma20[i]>f.ma50[i]&&f.ma50[i]>f.ma50[i-10]))continue;
  const support=family==='low'?floor:f.ma20[i];
  if(b.close<support||b.close>Math.min(support+(family==='low'?1.5:1)*f.atr14[i],support*(family==='low'?1.05:1.03)))continue;
  allow=i+21;
  const out={};
  for(const h of [10,...longTerms]){
   let term=h;
   if(h==='trend'){
    if(i+253>=a.length-1)continue;
    term=252;
    for(let k=3;k<252;k++)if(f.close[i+k]<f.ma50[i+k]&&f.close[i+k-1]<f.ma50[i+k-1]){term=k;break;}
   }
   const trade=holding(p,start,term,index);
   if(trade&&trade.end<index.length-1)out[h]=trade;
  }
  if(out[10])events.push({symbol:q.symbol,industry:q.industry,phase:phases[start],family,start,out});
 }
 return events;
}

export function compareStructure(rows,past){
 const groups=indexByGroup(past);
 for(const r of rows){
  if(!r.location.range)continue;
  const family=positionKey(r.location.range.position),keys=groupKeys({...r,family});
  const samples=keys.map(k=>groups.get(k)??[]);
  const level=samples.findIndex(t=>t.length>=12&&new Set(t.map(v=>Math.floor(v.start/20))).size>=4);
  r.structure={level:level<0?2:level,paired:paired(samples[level<0?2:level],undefined,10)};
 }
}

// Tóm tắt cả những họ chưa có tín hiệu hôm nay. Chỉ gửi số liệu gộp về giao diện.
export function phaseReview(events,history,cuts){
 const phases=['STRONG_BULL','BULL','SIDEWAYS','BEAR','STRONG_BEAR'];
 const groups=indexByGroup(events),past=indexByGroup(history);
 return phases.map(phase=>{
  const basket=family=>groupKeys({phase,family})[2];
  const families=Object.entries(dailySetups).map(([family,s])=>{
   const {fit,passed,positive,next}=validate(groups.get(basket(family))??[],cuts);
   return {family,title:s.title,fit,passed,positive,style:next?.style,h:next?.h};
  });
  const structure=['low','mid','high'].map(family=>({family,pairs:paired(past.get(basket(family))??[],undefined,10)}));
  return {phase,families,structure};
 });
}
