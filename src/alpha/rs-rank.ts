import {strengthRelative} from '../strength';
import type {Candle} from '../quant/types';
import {vnDateFromUnix as day} from '../quant/dates';

export const rankConfig={version:'RS-1',minimum:30,weights:{rs20:.25,rs60:.40,rs120:.35},line:60,cap:99};
type Metric=keyof typeof rankConfig.weights;
export type RankInput={symbol:string}&Record<Metric,number|null>;
export type RankRead={rating:number|null;p20:number|null;p60:number|null;p120:number|null;n:number;coverage:number};
const periods=Object.keys(rankConfig.weights) as Metric[];
export function relativeStrength(c:Candle[],bm:Candle[],period:number){
 return strengthRelative(c,bm,period)?.relative??null;
}

export function rsRating(rows:RankInput[],minimum=rankConfig.minimum){
 const result=new Map<string,RankRead>();
 const n=rows.filter(x=>periods.some(k=>Number.isFinite(x[k]))).length;
 for(const {symbol} of rows)result.set(symbol,{rating:null,p20:null,p60:null,p120:null,n,coverage:0});
 for(const key of periods){
  const sorted=rows.filter(x=>Number.isFinite(x[key])).sort((a,b)=>a[key]!-b[key]!);
  if(sorted.length<minimum)continue;
  // Hạng trung bình của nhóm đồng điểm loại chính mã đang xét khỏi mẫu số.
  for(let i=0,j;i<sorted.length;i=j){
   j=i+1;
   while(j<sorted.length&&sorted[i][key]===sorted[j][key])j++;
   const p=50*(i+j-1)/(sorted.length-1);
   for(let k=i;k<j;k++){
    const out=result.get(sorted[k].symbol)!;
    out[key==='rs20'?'p20':key==='rs60'?'p60':'p120']=p;
    out.coverage+=rankConfig.weights[key];
    out.rating=(out.rating??0)+p*rankConfig.weights[key];
   }
  }
 }
 for(const out of result.values())if(out.rating!=null)out.rating=Math.min(rankConfig.cap,out.rating/out.coverage);
 return result;
}

export function rsLineState(c:Candle[],bm:Candle[]){
 const a=c.slice(-rankConfig.line),b=bm.slice(-rankConfig.line);
 if(a.length!==rankConfig.line||a.length!==b.length||a.some((x,i)=>day(x.time)!==day(b[i].time)||!(x.close>0&&b[i].close>0)))return null;
 const line=a.map((x,i)=>x.close/b[i].close),newHigh60=line.at(-1)!>Math.max(...line.slice(0,-1));
 return {newHigh60,leadsPrice:newHigh60&&a.at(-1)!.close<=Math.max(...a.slice(0,-1).map(x=>x.close))};
}
