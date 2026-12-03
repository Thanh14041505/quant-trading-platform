import {computeFeatures} from '../quant/indicators.ts';
import {vnDateFromUnix} from '../quant/dates.ts';
import {flowBoard} from './engine.mjs';
export const hypotheses=['Institutional Leader','Early Accumulation','Foreign Absorption','Distribution Risk','Foreign Reversal','Weak Bounce'];
export function priceContexts(candles,benchmark){
 const features=computeFeatures(candles),bm=new Map(benchmark.map((b,i)=>[vnDateFromUnix(b.time),i])),cache=[];
 return candles.map((b,i)=>{
  const day=vnDateFromUnix(b.time),j=bm.get(day),cmf=features.cmf20[i];
  let rs=null;
  if(i>=20&&j>=20&&candles.slice(i-20,i+1).every((bar,k)=>vnDateFromUnix(bar.time)===vnDateFromUnix(benchmark[j-20+k].time)))
   rs=b.close/candles[i-20].close/(benchmark[j].close/benchmark[j-20].close)-1;
  cache.push(rs);
  const recent=candles.slice(Math.max(0,i-5),i+1);
  const sma9=k=>candles.slice(k-8,k+1).reduce((v,c)=>v+c.close,0)/9;
  const base=i>=13&&Math.abs(sma9(i)/sma9(i-5)-1)<=.015&&Math.max(...recent.map(b=>b.high))/Math.min(...recent.map(b=>b.low))<=1.08;
  return {day,rs,cmf,base,rsChange:rs!=null&&cache[i-5]!=null?rs-cache[i-5]:null,
   cmfChange:cmf!=null&&features.cmf20[i-5]!=null?cmf-features.cmf20[i-5]:null,up:i>=5&&b.close>candles[i-5].close};
 });
}
export function classifyFlows({f,p},tech){
 const labels=[];
 if(f.t60<0&&f.t5>0&&f.t20>0)labels.push('Foreign Reversal');
 if(!tech)return labels;
 if(f.net>0&&p.net>0&&tech.rs>0&&tech.cmf>0)labels.push('Institutional Leader');
 if(f.improving&&p.improving&&tech.base)labels.push('Early Accumulation');
 if(f.net<0&&tech.base&&tech.rsChange>0&&tech.cmfChange>0)labels.push('Foreign Absorption');
 if(f.net<0&&p.net<0&&tech.cmf<0&&tech.rsChange<0)labels.push('Distribution Risk');
 if(f.net<0&&p.net<0&&tech.rs<0&&tech.up)labels.push('Weak Bounce');
 return labels;
}
// Fixed rules, chronological holdout. Compare all eligible non-overlapping signals with a periodic baseline.
export function hypothesisStudy(rows,calendar,bars,benchmark,n,name,asOf,costBps){
 const contexts=priceContexts(bars,benchmark),times=calendar.filter(d=>d<=asOf),byDay=new Map(rows.map(r=>[r.date,r])),index=new Map(contexts.map((t,i)=>[t.day,i]));
 const cut=Math.floor(times.length*.7);
 function period(lo,hi){
  const returns=[],baseline=[];let next=lo;
  for(let i=lo;i+5<hi;i++){
   const day=times[i],k=index.get(day);
   if(k==null||!bars[k+5]||!times.slice(i,i+6).every((d,j)=>contexts[k+j]?.day===d))continue;
   const last=bars[k+5].close,entry=bars[k+1].open;
   if(!(entry>0&&last>0))continue;
   const history=times.slice(Math.max(0,i-Math.max(n,61)+1),i+1);
   const r=flowBoard(history.map(d=>byDay.get(d)).filter(Boolean),history,n,day)[0];
   if(!r||r.f.count<n||r.p.count<n)continue;
   const change=last/entry-1-costBps/10000;
   if((i-lo)%5===0)baseline.push(change);
   if(i<next||!classifyFlows(r,contexts[k]).includes(name))continue;
   returns.push(change);next=i+5;
  }
  const avg=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
  return {count:returns.length,mean:avg(returns),baselineN:baseline.length,baseline:avg(baseline)};
 }
 return {cut:times[cut],first:period(0,cut),test:period(cut,times.length)};
}
