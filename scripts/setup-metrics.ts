import {setupStudyConfig as config} from '../src/validation/setup-config';
import type {SetupEvent,Result} from './setup-events';
import type {Outcome} from '../src/signal-events/forward';
type Variant='legacy'|'trial';
type Filled=Result & {outcome:Extract<Outcome,{state:'CLOSED'}>};
function closed(r:Result):r is Filled{return r.outcome?.state==='CLOSED';}
function mean(values:(number|undefined)[]){
 if(!values.length||!values.every(Number.isFinite))return null;
 return (values as number[]).reduce((a,b)=>a+b,0)/values.length;
}
function counts(keys:string[]){
 const result:Record<string,number>={};
 for(const k of keys)result[k]=(result[k]??0)+1;
 return result;
}

// Một vị thế mỗi lần, ưu tiên mã theo thứ tự chữ cái ngay tại ngày phát tín hiệu.
// Không thử lại mã khác nếu mã đã chọn không khớp. Đo trên vốn sau từng lần bán.
function drawdown(rows:SetupEvent[],variant:Variant){
 let nav=1,peak=1,max=0,free=0,trades=0;
 for(const e of rows){
  const r=e[variant];
  if(e.index<free||!r.outcome)continue;
  if(r.outcome.state==='NO_FILL'){free=e.index+1;continue;}
  if(!closed(r)||!r.exposure)return {trades,maxDrawdown:null};
  free=e.index+1+r.outcome.held;
  nav*=1+r.exposure*r.outcome.netPct/100;
  peak=Math.max(peak,nav);
  max=Math.max(max,100*(1-nav/peak));
  trades++;
 }
 return {trades,maxDrawdown:trades?max:null};
}
function metrics(rows:SetupEvent[],variant:Variant){
 const results=rows.map(e=>e[variant]),fills=results.filter(closed);
 const issued=results.filter(r=>r.outcome),noFill=issued.filter(r=>r.outcome?.state==='NO_FILL').length;
 return {issued:issued.length,noFill,pending:issued.length-noFill-fills.length,n:fills.length,
  days:new Set(rows.filter(e=>closed(e[variant])).map(e=>e.date)).size,
  decisions:counts(results.map(r=>r.decision)),states:counts(issued.map(r=>r.outcome!.state)),
  barriers:counts(fills.map(r=>r.outcome.barrier)),
  netPct:mean(fills.map(r=>r.outcome.netPct)),expectancyR:mean(fills.map(r=>r.r)),
  plannedRR:mean(fills.map(r=>r.rr)),mfe:mean(fills.map(r=>r.outcome.mfe)),mae:mean(fills.map(r=>r.outcome.mae)),
  tpPct:mean(fills.map(r=>r.outcome.barrier==='TP1'?100:0)),
  ...drawdown(rows,variant)};
}
export function compareSetup(events:SetupEvent[],ids:readonly string[],dates:string[],horizon:number){
 const first=config.history-1,n=dates.length-first;
 if(n<=horizon)throw Error('Thiếu phiên sau giai đoạn khởi động.');
 const a=first+Math.floor(n*config.development),b=first+Math.floor(n*config.validationEnd);
 const ranges={all:[first,dates.length],development:[first,a],validation:[a,b],test:[b,dates.length]};
 return Object.entries(ranges).map(([segment,[start,end]])=>{
  // Dùng cùng tập tín hiệu ở cả hai nhánh, kể cả khi một nhánh phải hoãn bán.
  const raw=events.filter(e=>e.index>=start&&e.index<end);
  const within=raw.filter(e=>e.index+horizon<end&&[e.legacy,e.trial].every(r=>
   !closed(r)||!!r.outcome.knownOn&&r.outcome.knownOn<=dates[end-1]));
  const rows=ids.map(id=>{
   const signals=within.filter(e=>e.id===id).sort((x,y)=>x.index-y.index||x.symbol.localeCompare(y.symbol,'en'));
   const shared=signals.filter(e=>closed(e.legacy)&&closed(e.trial)).length;
   return {id,signals:signals.length,shared,legacy:metrics(signals,'legacy'),trial:metrics(signals,'trial')};
  });
  // Trọng số đều theo lệnh. Một mã có thể đồng thời xuất hiện ở nhiều quy tắc.
  const totals=(variant:Variant)=>{
   const fills=within.map(e=>e[variant]).filter(closed);
   return {n:fills.length,meanR:mean(fills.map(r=>r.r)),plannedRR:mean(fills.map(r=>r.rr))};
  };
  return {segment,first:dates[start],last:dates[end-1],excluded:raw.length-within.length,
   total:{signals:within.length,shared:rows.reduce((n,r)=>n+r.shared,0),legacy:totals('legacy'),trial:totals('trial')},rows};
 });
}
