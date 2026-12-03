import {closedFrameSeries} from '../hold/technical.mjs';
import {closedDaily} from '../money-flow/pack';
import type {Frame} from '../technical';
import {vnDateFromUnix} from './dates';
import {significantZigZag} from './smc';
import type {Candle} from './types';

type Side='tăng'|'giảm';
type Kind='OB'|'FVG';
export interface ChartZone {kind:Kind;side:Side;low:number;high:number;origin:number;known:number;touched:boolean}

export function chartZones(input:Candle[],frame:Frame,clock:number,swing:number):ChartZone[]{
  const asOf=vnDateFromUnix(clock/1000);
  const daily=closedDaily(input.filter(b=>vnDateFromUnix(b.time)<=asOf),clock);
  const grouped=frame==='D'?null:closedFrameSeries(daily,frame,clock);
  const bars:Candle[]=grouped?.bars??daily;
  const pivots=significantZigZag(bars,swing);
  let nextPivot=0,high:number|null=null,low:number|null=null;
  let active:ChartZone[]=[];
  const used=new Set<string>();
  for(let i=0;i<bars.length;i++){
    const b=bars[i],known=grouped?daily[grouped.available[i]].time:b.time;
    active=active.filter(z=>{
      const bull=z.side==='tăng';
      if(z.kind==='OB'?(bull?b.close<z.low:b.close>z.high):(bull?b.low<=z.low:b.high>=z.high))return false;
      if(b.low<=z.high&&b.high>=z.low)z.touched=true;
      return true;
    });
    if(i>=2){
      const old=bars[i-2];
      if(b.low>old.high&&b.low-old.high>=.012*old.high)
        active.push({kind:'FVG',side:'tăng',low:old.high,high:b.low,origin:old.time,known,touched:false});
      if(b.high<old.low&&old.low-b.high>=.012*old.low)
        active.push({kind:'FVG',side:'giảm',low:b.high,high:old.low,origin:old.time,known,touched:false});
    }
    // The swing engine needs eight bars. Only use levels known before the break.
    if(i>=8){
      while(nextPivot<pivots.length&&pivots[nextPivot].confirmedI<i){
        const p=pivots[nextPivot++];if(p.kind==='H')high=p.price;else low=p.price;
      }
    }
    let side:Side;
    if(high!==null&&b.close>high&&bars[i-1].close<=high){side='tăng';high=null;}
    else if(low!==null&&b.close<low&&bars[i-1].close>=low){side='giảm';low=null;}
    else continue;
    const bull=side==='tăng';
    for(let j=i-1;j>=Math.max(0,i-60);j--){
      const seed=bars[j];
      if((bull?seed.close>=seed.open:seed.close<=seed.open)||seed.high-seed.low<.012*seed.close)continue;
      const key=side+seed.time;
      if(!used.has(key)&&!bars.slice(j+1,i+1).some(v=>bull?v.close<seed.low:v.close>seed.high)){
        used.add(key);
        active.push({kind:'OB',side,low:seed.low,high:seed.high,origin:seed.time,known,touched:false});
      }
      break;
    }
  }
  const counts=new Map<string,number>();
  return active.reverse().filter(z=>{
    const key=z.kind+z.side,n=counts.get(key)??0;
    counts.set(key,n+1);return n<3;
  });
}
