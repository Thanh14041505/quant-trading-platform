import {relativeVolume20} from '../quant/relative-volume';
import type {MarketCapObservation} from '../workspace/market-caps';
import type {Quote} from './market';

export function closeExtreme(q:Quote){
  const {high,low,open,close}=q.sessions.at(-1)!;
  if(!q.volume||![high,low,open].every(Number.isFinite)||low<=0||high<=low||
    Math.min(open,close)<low||Math.max(open,close)>high)return null;
  const position=(close-low)/(high-low);
  return (q.change>0&&position>=.9)||(q.change<0&&position<=.1)?position:null;
}

export function streak(q:Quote){
  const bars=q.sessions.slice(-11);
  let count=0;
  for(let i=bars.length-1;i>0;i--){
    if(!(bars[i].volume>0&&Number.isFinite(bars[i].volume))||
      (bars[i].close-bars[i-1].close)*q.change<=0)break;
    count++;
  }
  return count>=3?{count,change:(q.price/bars.at(-1-count)!.close-1)*100}:null;
}

export function contraction(q:Quote){
  for(const age of [3,5]){
    const before=q.sessions.slice(0,-age),after=q.sessions.slice(-age);
    const ratio=relativeVolume20(before.slice(-21));
    if(ratio==null||ratio<1.5)continue;
    const spike=before.at(-1)!;
    const rise=(spike.close/before.at(-2)!.close-1)*100;
    if(rise<3-1e-9||after.some(b=>!(b.volume>0&&Number.isFinite(b.volume))||b.close<.97*spike.close))continue;
    const avg=after.reduce((s,b)=>s+b.volume,0)/age;
    if(avg>.7*spike.volume||after.at(-1)!.volume>=after[0].volume)continue;
    return {symbol:q.symbol,age,rise,ratio,drop:100*(1-avg/spike.volume),change:(q.price/spike.close-1)*100};
  }
  return null;
}

// A listed-HOSE approximation only. Never scale the scanned subset to index points.
export function impact(quotes:Quote[],listed:string[],caps:MarketCapObservation[],previous:string,indexClose:number){
  const members=new Set(listed);
  const weights=new Map<string,number|null>();
  for(const {symbol,valueVnd,reportDate} of caps){
    if(!members.has(symbol)||reportDate!==previous||!Number.isFinite(valueVnd)||valueVnd<=0)continue;
    weights.set(symbol,weights.has(symbol)&&weights.get(symbol)!==valueVnd?null:valueVnd);
  }
  const valid=[...weights.values()].filter((v):v is number=>v!==null);
  const total=valid.reduce((sum,v)=>sum+v,0);
  if(!(total>0&&Number.isFinite(total)))return null;
  const points=valid.length===members.size;
  const rows=quotes.flatMap(q=>{
    const cap=weights.get(q.symbol);
    if(!cap||!q.volume||!Number.isFinite(q.change))return [];
    return [{symbol:q.symbol,change:q.change,value:cap/total*q.change*(points?indexClose/100:1)}];
  });
  return {points,covered:valid.length,listed:members.size,rows};
}
