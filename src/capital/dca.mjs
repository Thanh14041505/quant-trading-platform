import {vnDateFromUnix} from '../quant/dates';
import {boardFor} from '../entry-pricing';
import {fillPrice,lockedSide} from '../quant/fills';
import {tradingCosts} from '../trading-costs';
import {closedFrameSeries} from '../hold/technical.mjs';
import {sessionClose} from '../session-clock.mjs';

export const spans=[3,6,12,24,36,60];
// Chỉ có các khoản mua và một giá trị thanh lý cuối kỳ nên hàm đơn điệu.
export function annualized(flows,final,end){
 if(!(final>0)||!flows.length||Date.parse(end)<=Date.parse(flows[0].day))return null;
 const gap=r=>flows.reduce((v,f)=>v+f.cash*(1+r)**((Date.parse(end)-Date.parse(f.day))/31557600000),0)-final;
 let lo=-.999999,hi=1000;
 if(gap(lo)>0||gap(hi)<0)return null;
 for(let i=0;i<64;i++){
  const mid=(lo+hi)/2;
  if(gap(mid)>0)hi=mid;else lo=mid;
 }
 return 100*(lo+hi)/2;
}
export function confirmation(a,frame){
 const {bars,available}=closedFrameSeries(a,frame);
 let last=-1;
 return a.map((_,i)=>{
  while(last+1<available.length&&available[last+1]<=i)last++;
  return last<19?null:bars[last].close>=bars.slice(last-19,last+1).reduce((s,b)=>s+b.close,0)/20;
 });
}

// Chỉ dùng bản thật đã quan sát giữa lúc chốt và trước giờ mở cửa phiên mua.
export function asKnown(runs,symbol,day,next){
 const close=sessionClose(day),open=Date.parse(next+'T09:00:00+07:00');
 const run=runs.filter(r=>r.observedAt>=close&&r.observedAt<open).sort((x,y)=>y.observedAt-x.observedAt)[0];
 const obs=run?.records.find(r=>r.symbol===symbol&&r.horizon==='HOLD_VALUE');
 const e=obs?.evidence;
 if(e?.session!==day||!e.financialObservedAt||e.financialObservedAt>run.observedAt||
    e.incomeObservedAt!=null&&e.incomeObservedAt>run.observedAt||typeof e.quality!=='boolean'||!(e.valuationRatio>0))return null;
 return e.quality&&e.valuationRatio<=1&&obs.study?.momentum>0&&!obs.study.incomeWarning&&!(e.yieldPct>=10);
}

export function backtest({a,index,symbol,settings,runs,budget,months,peers=[]}){
 if(!spans.includes(months)||!(budget>0)||a.length<3)return null;
 const days=a.map(b=>vnDateFromUnix(b.time)),offset=index.length-a.length;
 if(days.some((d,i)=>!index[i+offset]||vnDateFromUnix(index[i+offset].time)!==d))return null;
 const starts=days.flatMap((d,i)=>i&&d.slice(0,7)!==days[i-1].slice(0,7)?[i]:[]).slice(-months);
 const month=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7));
 // Không rút ngắn lịch đầu tư khi mất cả tháng hoặc nến đầu kỳ.
 if(starts.length!==months||starts.some(i=>month(days[i])-month(days[i-1])!==1))return null;
 if(a.slice(starts[0]-1).some(b=>!(b.open>0&&b.close>0&&Number.isFinite(b.volume))))return null;
 const w=confirmation(a,'W'),m=confirmation(a,'M');
 const {slip,buyFeeRate,sellFeeRate}=tradingCosts(settings);
 const board=i=>boardFor(settings,symbol,days[i]);
 const signals=new Map(starts.map(i=>[i,asKnown(runs,symbol,days[i-1],days[i])]));
 const last=a.length-1;
 // Rổ ngành hiện tại chỉ là chuẩn giá chéo, so cùng từng khoản mua.
 const refs=peers.filter(q=>q.symbol!==symbol&&q.sessions.length>=days.length-starts[0]&&
  starts.every(i=>vnDateFromUnix(q.sessions.at(i-days.length).time)===days[i]&&q.sessions.at(i-days.length).open>0)&&
  vnDateFromUnix(q.sessions.at(-1).time)===days.at(-1)&&q.sessions.at(-1).close>0);
 const cases=['Một lần','Đều tháng','Giữ MA20 W/M','Chất lượng đã lưu + W/M','Giá trị và chất lượng đã lưu'];
 return cases.map((label,variant)=>{
  const flows=[];let peerValue=0;let under=0,current=0;
  let cash=budget,shares=0,orders=0,available=0,spent=0,blocked=0,eligible=0,peak=budget,dd=0,bench=0;
  for(let i=starts[0];i<a.length;i++){
   const b=a[i];
   if(starts.includes(i)&&(variant||i===starts[0])){
    available++;
    const ready=variant===4?signals.get(i)!=null:variant<2||w[i-1]!=null&&m[i-1]!=null&&(variant!==3||signals.get(i)!=null);
    if(!ready)available--;
    const ok=variant===4?signals.get(i)===true:ready&&(variant<2||w[i-1]&&m[i-1]&&(variant!==3||signals.get(i)));
    if(ok){
     eligible++;
     if(lockedSide(b,a[i-1].close,board(i),'BUY'))blocked++;
     else{
      const debit=fillPrice(b.open,'BUY',slip,board(i))*(1+buyFeeRate);
      const qty=Math.floor(Math.min(cash,variant?budget/months:budget)/(100*debit))*100;
      if(qty>0){
       flows.push({day:days[i],cash:qty*debit});
       shares+=qty;cash-=qty*debit;spent+=qty*debit;orders++;
       if(refs.length>=3)peerValue+=qty*debit*refs.reduce((v,q)=>v+q.sessions.at(-1).close/q.sessions.at(i-days.length).open,0)/refs.length;
       bench+=qty*debit/index[i+offset].open;
      }
     }
    }
   }
   const nav=cash+shares*fillPrice(b.close,'SELL',slip,board(i))*(1-sellFeeRate);
   current=nav<peak?current+1:0;under=Math.max(under,current);
   peak=Math.max(peak,nav);dd=Math.min(dd,100*(nav/peak-1));
  }
  const final=cash+shares*fillPrice(a[last].close,'SELL',slip,board(last))*(1-sellFeeRate);
  const complete=available===(variant?months:1);
  return {label,peers:refs.length,vsPeers:complete&&refs.length>=3?100*(final-cash-peerValue)/budget:null,under:complete?under:null,
   cagr:complete?annualized([{cash:budget,day:days[starts[0]]}],final,days[last]):null,
   xirr:complete?annualized(flows,final-cash,days[last]):null,available,expected:variant?months:1,eligible,orders,blocked,cash,spent,dd:complete?dd:null,
   net:complete?100*(final/budget-1):null,excess:complete?100*(final-cash-bench*index.at(-1).close)/budget:null,
   start:days[starts[0]],end:days[last]};
 });
}
