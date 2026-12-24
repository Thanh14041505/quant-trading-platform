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

export const contractionConfig={version:'CONTRACTION-3',risePct:3,minRatio:1.5,minDropPct:30} as const;

type Surge={index:number;rise:number;ratio:number;total:number};
export function contraction({symbol,sessions,price}:Quote){
  const {risePct,minRatio,minDropPct}=contractionConfig;
  const pending:Surge[]=[];
  let active:(Surge&{confirmedAt:number;confirmedDrop:number;count:number})|undefined;
  // Phát lại từng phiên đã chốt. Một lần vượt biên kết thúc tín hiệu vĩnh viễn,
  // kể cả khi giá đã quay vào biên lúc mở bảng Tổng quan.
  for(let i=20;i<sessions.length;i++){
    const {close,volume}=sessions[i];
    const traded=Number.isFinite(volume)&&volume>0;
    if(active){
      const origin=sessions[active.index];
      if(!traded)continue;
      // KL vượt cây nổ thanh khoản cũng kết thúc pha co: nguồn cung hoặc cầu mới đã vào.
      if(close>=origin.low&&close<=origin.high&&volume<=origin.volume){
        active.total+=volume;
        active.count++;
        continue;
      }
      active=undefined;
    }
    if(!traded){
      pending.length=0;
      continue;
    }
    // Nếu nhiều nến cùng xác nhận hôm nay, ưu tiên nến gần nhất. Sau đó
    // giữ nguyên mốc gốc và mức co lúc xác nhận, không lọc lại theo KL mỗi ngày.
    for(let k=pending.length-1;k>=0;k--){
      const candidate=pending[k],origin=sessions[candidate.index];
      if(close<origin.low||close>origin.high||volume>origin.volume){
        pending.splice(k,1);
        continue;
      }
      candidate.total+=volume;
      const average=candidate.total/(i-candidate.index);
      if(volume<sessions[candidate.index+1].volume&&average<=origin.volume*(100-minDropPct)/100){
        active={...candidate,count:i-candidate.index,confirmedAt:sessions[i].time,confirmedDrop:100*(1-average/origin.volume)};
        pending.length=0;
        break;
      }
    }
    if(active)continue;
    // Phiên vượt đỉnh có thể tự mở một chu kỳ mới nếu đạt cả hai ngưỡng.
    const rise=(close/sessions[i-1].close-1)*100;
    if(rise<risePct-1e-9)continue;
    const {high,low}=sessions[i];
    if(!(Number.isFinite(high)&&low>0&&low<=close&&close<=high))continue;
    const ratio=relativeVolume20(sessions.slice(i-20,i+1));
    if(ratio!=null&&ratio>=minRatio)pending.push({index:i,rise,ratio,total:0});
  }
  if(!active)return null;
  const {index,ratio,rise,confirmedAt,confirmedDrop,total,count}=active;
  const {time,high,low,close,volume}=sessions[index];
  const drop=100*(1-total/count/volume);
  return {symbol,age:sessions.length-index-1,time,high,low,rise,ratio,confirmedAt,confirmedDrop,drop,change:(price/close-1)*100,
    origin:close,price,lastVolume:100*sessions.at(-1)!.volume/volume,position:high>low?100*(price-low)/(high-low):50};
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
