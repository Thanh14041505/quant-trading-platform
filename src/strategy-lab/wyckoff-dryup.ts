import type {Candle} from '../quant/types';
import type {RuleSignal} from '../research';
import {rangeAt,mean,SCALE_NAMES} from '../money-flow/range';
import type {TradingRange} from '../money-flow/range';

/** Fixed research hypothesis WD-1. Bars belong to the selected, already closed D/W frame.
 * No phase/participant identification. Only strict confirmed ranges, never chart envelopes.
 * Immutable history arrays are shared by the scanner and Strategy Lab; cache only causal reads.
 */
export const DRYUP_VERSION='WD-1';
export interface DryupRead extends RuleSignal {
 range:TradingRange|null; volume5:number|null; volumeRatio5:number|null; volumeRatio20:number|null;
 spreadRatio:number|null; drawdownPct:number|null; location:number|null; triggerLevel:number|null;
 invalidation:number|null; preparedAt:number|null;
}
const cache=new WeakMap<Candle[],Map<number,DryupRead>>();
const empty=(ready=false):DryupRead=>({ready,buy:false,sell:false,anchor:null,stop:null,range:null,volume5:null,volumeRatio5:null,volumeRatio20:null,spreadRatio:null,drawdownPct:null,location:null,triggerLevel:null,invalidation:null,preparedAt:null,reason:'Cần120 nến đã chốt của khung chọn; chưa có bằng chứng nền đáy/vol co.'});
const price=(n:number)=>n.toFixed(0);
function compute(c:Candle[],i:number):DryupRead {
 if(i<119||!c[i])return empty();
 const b=c[i],recent=c.slice(i-4,i+1),old5=c.slice(i-9,i-4),old20=c.slice(i-24,i-4);
 const v5=mean(recent.map(x=>x.volume)),vOld5=mean(old5.map(x=>x.volume)),vOld20=mean(old20.map(x=>x.volume));
 const spread=(xs:Candle[])=>mean(xs.map(x=>(x.high-x.low)/x.close));
 const oldSpread=spread(old20),ratio5=vOld5>0?v5/vOld5:null,ratio20=vOld20>0?v5/vOld20:null,spreadRatio=oldSpread>0?spread(recent)/oldSpread:null;
 const high120=Math.max(...c.slice(i-119,i+1).map(x=>x.high)),dd=(b.close/high120-1)*100;
 const sell=i>=12&&b.close<Math.min(...c.slice(i-10,i).map(x=>x.low));
 const out:DryupRead={...empty(true),sell,volume5:v5,volumeRatio5:ratio5,volumeRatio20:ratio20,spreadRatio,drawdownPct:dd};
 const observed=`Vol5/5 trước ${ratio5?.toFixed(2)??'N/A'}×; Vol5/20 trước ${ratio20?.toFixed(2)??'N/A'}×; spread ${spreadRatio?.toFixed(2)??'N/A'}×; cách đỉnh120 ${dd.toFixed(1)}%.`;
 out.reason=observed+' Chưa đủ điều kiện nền đáy + vol co. Không đồng nghĩa đang bị phân phối.';
 // Cheap gates precede swing reconstruction: avoid a range search for every bar of 300–400 stocks.
 if(c.slice(i-24,i+1).some(x=>!Number.isFinite(x.volume)||x.volume<=0)||ratio5==null||ratio20==null||spreadRatio==null||ratio5>.8||ratio20>.7||spreadRatio>.85||dd> -15||b.close<c[i-5].close*.99)return out;
 for(const scale of ['SHORT','MEDIUM'] as const){
  const r=rangeAt(c,i,scale);if(!r)continue;
  const width=r.high-r.low,location=(b.close-r.low)/width,invalid=r.low-r.tolerance*.3;
  if(width/r.low>.35||location<0||location>.35||recent.some(x=>x.low<invalid||x.close<r.low))continue;
  const loc=b.high>b.low?(b.close-b.low)/(b.high-b.low):.5;if(loc<.35)continue;
  const reaction=Math.max(...c.slice(i-2,i+1).map(x=>x.high));
  return {...out,buy:!sell,anchor:r.low,stop:Math.min(r.low,...recent.map(x=>x.low))-Math.max(r.tolerance*.5,r.low*.005),range:r,location,triggerLevel:reaction,invalidation:invalid,preparedAt:i,
   reason:`${SCALE_NAMES[scale]} có swing xác nhận: ${price(r.low)}–${price(r.high)}, ${r.bars} nến, test biên ${r.lowTouches}/${r.highTouches}. Giá ở ${(location*100).toFixed(0)}% dưới→trên nền. ${observed} Giữ đáy, spread co; CHUẨN BỊ, chưa xác nhận mua gom. Chờ đóng vượt ${price(reaction)} với RVOL≥1.2, trong10 nến và dưới giữa nền; hủy khi low<${price(invalid)}.`};
 }
 out.reason=observed+' Volume/biên đã co nhưng chưa có trading range swing hợp lệ ở vùng dưới35%, hoặc đáy chưa giữ. Vùng tham chiếu xám không thay thế bằng chứng.';
 return out;
}
export function dryupMembership(c:Candle[],i:number):DryupRead {
 let reads=cache.get(c);if(!reads){reads=new Map();cache.set(c,reads);}let r=reads.get(i);if(!r){r=compute(c,i);reads.set(i,r);}return r;
}
export function dryupExecution(c:Candle[],i:number):DryupRead {
 const current=dryupMembership(c,i),b=c[i],prev=c[i-1];
 const none={...current,buy:false,reason:current.reason+' Chỉ mua mô phỏng khi có phản ứng xác nhận sau nền; chưa kích hoạt.'};
 if(!b||!prev||i<120||current.sell)return none;
 const v=mean(c.slice(i-20,i).map(x=>x.volume)),rv=v>0?b.volume/v:0,loc=b.high>b.low?(b.close-b.low)/(b.high-b.low):.5;
 if(!(b.close>b.open&&b.close>prev.close&&rv>=1.2&&loc>=.65))return none;
 for(let k=i-1;k>=Math.max(119,i-10);k--){
  const past=dryupMembership(c,k);if(!past.buy||!past.range||past.triggerLevel==null||past.invalidation==null||past.stop==null)continue;
  const level=past.triggerLevel;
  // Freeze the preparation's range/level. Never redraw a lower floor after a failed test.
  if(b.close<=level||prev.close>level||c.slice(k+1,i).some(x=>x.close>level)||b.close>=(past.range.low+past.range.high)/2||c.slice(k+1,i+1).some(x=>x.low<past.invalidation!))continue;
  return {...past,ready:true,buy:true,sell:false,anchor:level,preparedAt:k,
   reason:`Nền đáy/vol co từ ${i-k} nến trước → đóng vượt đỉnh phản ứng ${price(level)}, RVOL ${rv.toFixed(2)}×, close ở ${(loc*100).toFixed(0)}% nến; còn dưới giữa nền. Biên gốc ${price(past.range.low)}–${price(past.range.high)}, SL gốc ${price(past.stop)}. Chỉ là phản ứng cầu sau nền, không xác định tổ chức hoặc pha Wyckoff; vẫn kiểm tra cản, phí và R:R.`};
 }
 return none;
}
