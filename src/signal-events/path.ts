import type {ForwardSignal,Outcome} from './forward';
import {fillPrice,lockedSide} from '../quant/fills';
import type {Candle} from '../quant/types';
import {tradingCosts} from '../trading-costs';

export function unitRisk(t:ForwardSignal,entry:number){
 const {slip,buyFeeRate,sellFeeRate}=tradingCosts(t.costs);
 const cost=entry*(1+buyFeeRate);
 const proceeds=(v:number)=>fillPrice(v,'SELL',slip,t.exchange)*(1-sellFeeRate);
 const risk=cost-proceeds(t.stop);
 return {pct:100*risk/cost,netR:(v:number)=>(proceeds(v)-cost)/risk};
}

// Đợi hết kỳ để tránh dùng giá sau TP1 khi ước lượng trước lệnh.
export function pricePath(t:ForwardSignal,entry:number,bars:Candle[]){
 const risk=unitRisk(t,entry);
 let best=0,first=-1,second=false,broken=false;
 for(const [i,b] of bars.entries()){
  if(b.low<=t.stop)break;
  if(i<t.minSellSessions||lockedSide(b,i?bars[i-1].close:t.close,t.exchange,'SELL'))continue;
  best=Math.max(best,risk.netR(b.high));
  if(first<0&&b.high>=t.target)first=i;
  if(first>=0&&i>first&&t.target2&&t.target2>t.target&&b.high>=t.target2)second=true;
  if(b.close>(t.zoneHigh??t.target))broken=true;
 }
 return {best,first:first>=0,second:t.target2&&t.target2>t.target&&first>=0?second:null,broken};
}

export type Row={ticket:ForwardSignal;result:Outcome};
export function quantile(values:number[],p:number){
 if(!values.length)return null;
 const a=values.slice().sort((x,y)=>x-y),i=(a.length-1)*p,k=Math.floor(i);
 return a[k]+(i-k)*(a[Math.ceil(i)]-a[k]);
}

export function wilson(values:boolean[]){
 const n=values.length;
 if(n<30)return {n,rate:null};
 const rate=values.filter(Boolean).length/n,z=1.96,d=1+z*z/n;
 const center=(rate+z*z/(2*n))/d,delta=z*Math.sqrt((rate*(1-rate)+z*z/(4*n))/n)/d;
 return {n,rate,low:Math.max(0,center-delta),high:Math.min(1,center+delta)};
}

export function pathStats(rows:Row[],before?:string){
 const sample=rows.flatMap(({ticket:t,result:r})=>{
  if(r.state!=='CLOSED'||!r.path||r.mae==null||r.mfe==null||
    (before&&(!r.knownOn||r.knownOn>=before||t.session>=before)))return [];
  return [{...r.path,mae:-r.mae,mfe:r.mfe,r:r.netPct/unitRisk(t,r.entry).pct,
    atrMae:t.atr?-r.mae*r.entry/(100*t.atr):null}];
 });
 const n=sample.length,dist=(key:'mae'|'mfe')=>[.25,.5,.75,.9].map(p=>quantile(sample.map(x=>x[key]),p));
 const atr=sample.flatMap(x=>x.atrMae==null?[]:[x.atrMae]);
 return {n,expectancy:n>=30?sample.reduce((s,x)=>s+x.r,0)/n:null,mae:dist('mae'),mfe:dist('mfe'),
  atr75:atr.length>=30?quantile(atr,.75):null,
  rates:[wilson(sample.map(x=>x.first)),wilson(sample.flatMap(x=>x.second==null?[]:[x.second])),
   ...[1,1.5,2,3].map(r=>wilson(sample.map(x=>x.best>=r))),wilson(sample.map(x=>x.broken))]};
}
