import {vnDateFromUnix} from '../quant/dates';
import {regimeHistory,detectRegime} from '../quant/regime';
import {cutsFor} from './selection.mjs';
import {prepare,mean} from './signals.mjs';
import {opportunityAt,radarRules,sectorContext} from './radar-rules.mjs';
import {simulator} from './replay.mjs';
import {reversalPlans,playReversal,setups,reversalVersion} from './reversal-model.mjs';

const wanted=new Set(Object.values(setups).flatMap(f=>f.ids));
export const phaseNames={STRONG_BULL:'Bull mạnh',BULL:'Bull',SIDEWAYS:'Trung tính',BEAR:'Bear',STRONG_BEAR:'Bear mạnh',UNKNOWN:'Thiếu pha'};
const avg=(rows,key)=>mean(rows.map(t=>t.trade[key]));
export function statistics(rows){
 const done=rows.filter(r=>r.counted),paired=done.filter(r=>Number.isFinite(r.base));
 const n=done.length,net=avg(done,'net');
 const wins=done.filter(t=>t.trade.net>0).length;
 const blocks=new Set(done.map(t=>Math.floor(t.start/20))).size;
 const trimmed=n>1?(net*n-Math.max(...done.map(t=>t.trade.net)))/(n-1):null;
 const stress=avg(done,'stress'),excess=avg(done,'excess');
 return {n,net,blocks,stress,excess,wins,trimmed,breach:done.filter(r=>r.trade.breach).length,
  signals:rows.length,eligible:rows.filter(r=>r.eligible).length,miss:rows.filter(r=>r.trade.state==='miss').length,
  paired:paired.length,delta:mean(paired.map(r=>r.trade.net-r.base)),
  supported:n>=8&&blocks>=4&&trimmed>0&&stress>0&&excess>0};
}

// Chỉ chọn từ các lệnh đã đủ cửa sổ và có kết quả trước đầu đoạn đang xét.
const keys=r=>[r.symbol,r.industry,'*'].map((x,i)=>x&&[i,x,r.phase,r.family].join('|'));
function evidence(past){
 const groups=new Map();
 for(const row of past){
  if(!row.counted||row.phase==='UNKNOWN')continue;
  for(const key of keys(row)){
   if(!key)continue;
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(row);
  }
 }
 const stats=new Map([...groups].map(([k,rows])=>[k,statistics(rows)]));
 return row=>{
  const list=keys(row).map(k=>stats.get(k));
  const source=list.findIndex(s=>s?.supported);
  const level=source>=0?source:list.findIndex(Boolean);
  return {source,level,stats:list[level]};
 };
}

export function walkReversals(rows,cuts){
 const folds=[];
 for(let fold=1;fold<cuts.length;fold++){
  const read=evidence(rows.filter(r=>r.fold<fold&&r.trade.end<cuts[fold-1]));
  const sample=rows.filter(r=>r.fold===fold);
  for(const row of sample)row.source=read(row).source;
  folds.push({all:statistics(sample),chosen:statistics(sample.filter(r=>r.source>=0))});
 }
 const now=evidence(rows.filter(r=>r.trade.end<cuts.at(-1)-1));
 for(const r of rows)if(r.trade.state==='new'||r.start===cuts.at(-1)-1)r.prior=now(r);
 return folds;
}

// Hai cách khớp dùng một tập tín hiệu. Mỗi cách theo dõi các vị thế trùng và chọn trước riêng.
export function retestRows(rows){
 return rows.map(r=>({...r,...r.retest}));
}

export function studyReversals({quotes,index,settings,demo,latestOnly=false},progress=()=>{}){
 const dates=index.map(b=>vnDateFromUnix(b.time)),cuts=cutsFor(index.length),phases=regimeHistory(index);
 const context=sectorContext(quotes,index),rows=[],issues=[];
 // Cấu hình có thể yêu cầu ít nến hơn dữ liệu được tải. Không suy ngược pha từ ngày cuối.
 if(settings.bars<index.length)for(let j=latestOnly?index.length-1:settings.bars;j<index.length;j++){
  phases[j]=detectRegime(index.slice(j+1-settings.bars,j+1)).regime;
 }
 for(const [pos,q] of quotes.entries()){
  const events=[];
  try{
   if(q.sessions.length<61)issues.push(q.symbol+' · thiếu 61 nến');
   else{
    const data=prepare(q,index,settings,wanted),read=radarRules(data,q.industry,context);
    const base=latestOnly?null:simulator(data,index,q.symbol,settings),until=[{},{}];
    for(let i=latestOnly?data.a.length-1:60;i<data.a.length;i++){
     const start=data.off+i,phase=phases[start];
     const {ids,warnings}=opportunityAt(read,data,i);
     const plans=reversalPlans(data,i,q.symbol,ids,settings);
     if(!plans.length)continue;
     const fold=cuts.findIndex(end=>start<end);
     for(const plan of plans){
      const complete=start+1+Math.max(10,setups[plan.family].days)<cuts[fold];
      const event={...plan,day:dates[start],symbol:q.symbol,industry:q.industry,phase,start,warnings,fold,complete};
      const settle=(trade,variant)=>{
       const entered=trade.state==='done'||trade.state==='open';
       const holdings=until[variant];
       const overlap=entered&&start<(holdings[plan.family]??-1);
       if(entered&&!overlap)holdings[plan.family]=trade.end??Infinity;
       // Không nhận riêng lệnh chạm SL sớm ở cuối đoạn.
       const counted=!overlap&&complete&&trade.state==='done'&&trade.end<cuts[fold];
       const control=counted?base.trade(i,trade.pullback?'RETEST':'OPEN','BASE',10,plan.zone.high):null;
       const matched=control?.state==='done'&&control.end<cuts[fold];
       return {trade,overlap,counted,base:matched?control.net:null};
      };
      const trade=playReversal(plan,data,i,index,q.symbol,settings);
      Object.assign(event,settle(trade,0));
      if(plan.eligible){
       const alt=trade.reason==='Mở trên vùng'?playReversal(plan,data,i,index,q.symbol,settings,true):trade;
       event.retest=settle(alt,1);
      }
      events.push(event);
     }
    }
   }
   rows.push(...events);
  }catch(e){issues.push(q.symbol+' · '+String(e));}
  progress(pos+1,quotes.length);
 }
 const folds=walkReversals(rows,cuts);
 const alternative=retestRows(rows);
 const retestFolds=walkReversals(alternative,cuts);
 for(const [i,r] of rows.entries()){
  // Cả mẫu bị loại cũng có thể thuộc họ qua lọc trước đoạn.
  const {source,prior}=alternative[i];
  if(r.retest||source!==r.source||prior!==r.prior)r.retest={...r.retest,source,prior};
 }
 return {version:reversalVersion,latestOnly,demo:!!demo,day:dates.at(-1),phase:phases.at(-1),size:quotes.length,
  first:dates[0],validation:cuts.slice(0,3).map(i=>dates[i]),rows,folds,retestFolds,issues};
}
