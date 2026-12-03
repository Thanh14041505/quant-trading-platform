import type {FramePack,RuleSignal} from '../research';
import {vnDateFromUnix} from '../quant/dates';
import {priorRvol} from './quiet-base';

export function supplyTest(p:FramePack,i:number):RuleSignal{
  const c=p.candles,b=c[i];
  const empty={ready:false,buy:false,sell:false,anchor:null,stop:null,reason:'Cần 20 phiên D có giao dịch trước nến test cung.'};
  if(p.frame!=='D'||i<20||!b||b.volume<=0)return empty;
  const window=c.slice(i-20,i);
  if(window.some(v=>v.volume<=0))return empty;
  const meanSpread=window.reduce((sum,v)=>sum+v.high-v.low,0)/20;
  const spread=b.high-b.low,rv=priorRvol(p,i);
  if(meanSpread<=0||spread<=0||rv==null)return empty;
  const support=Math.min(...window.slice(-10).map(v=>v.low));
  const sell=b.close<support;
  const buy=b.low<=support*1.01&&b.low<c[i-1].low&&b.close>=support&&
    spread<=meanSpread*.8&&rv<=.8&&(b.close-b.low)/spread>=.6;
  return {ready:true,buy,sell,anchor:buy?b.high:null,stop:buy?b.low:null,
    reason:`VSA · RVOL ${rv.toFixed(2)}× · biên nến ${(spread/meanSpread).toFixed(2)}× TB20 · hỗ trợ 10 phiên ${support.toFixed(0)}. ${buy?'Đã test cung, chờ đóng vượt đỉnh '+b.high.toFixed(0)+' trong 3 phiên.':'Chưa có test cung đạt điều kiện.'}`};
}

export function confirmSupplyTest(p:FramePack,i:number,current=supplyTest(p,i)):RuleSignal{
  const c=p.candles,b=c[i],none={...current,buy:false};
  if(!current.ready||current.sell||b.close<=b.open||b.close<=c[i-1].close||
    (b.close-b.low)/(b.high-b.low)<.65||(priorRvol(p,i)??0)<1.2)return none;
  for(let k=i-1;k>=Math.max(20,i-3);k--){
    const test=supplyTest(p,k),floor=c[k].low,top=c[k].high;
    if(!test.buy||b.close<=top||c.slice(k+1,i+1).some(v=>v.low<=floor||v.volume<=0)||
      c.slice(k+1,i).some(v=>v.close>top))continue;
    return {...current,buy:true,anchor:top,stop:floor,
      reason:`VSA · test cung ngày ${vnDateFromUnix(c[k].time)}. Đóng vượt đỉnh test ${top.toFixed(0)}, RVOL ${priorRvol(p,i)!.toFixed(2)}×. SL tại đáy test ${floor.toFixed(0)}.`};
  }
  return none;
}
