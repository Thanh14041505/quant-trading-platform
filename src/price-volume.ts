import {effortAt,type EffortResult} from './effort-result';
import type {Candle} from './quant/types';import type {Features} from './quant/indicators';import {sma,rmaSeries} from './quant/math';import {vnDateFromUnix as day} from './quant/dates';
export const PRICE_VOLUME_VERSION='PV-2';
export type PvTag='UP_PROGRESS'|'UP_STALL'|'UP_QUIET_TREND'|'UP_QUIET_UNCONFIRMED'|'DOWN_QUIET_RETEST'|'DOWN_QUIET_WEAK'|'DOWN_SUPPLY'|'DOWN_RECLAIM'|'EFFORT_NO_PROGRESS'|'DRY_HOLD';
export const PV_LABELS:Record<PvTag,string>={UP_PROGRESS:'Tăng có tiến triển / volume cao',UP_STALL:'Tăng ít, volume cao sát cản',UP_QUIET_TREND:'Nhích lên ít volume trong xu hướng',UP_QUIET_UNCONFIRMED:'Hồi / vượt cản ít volume · chờ xác nhận',DOWN_QUIET_RETEST:'Điều chỉnh ít volume · còn giữ hỗ trợ',DOWN_QUIET_WEAK:'Giảm ít volume nhưng cấu trúc yếu',DOWN_SUPPLY:'Giảm volume cao · mất mốc',DOWN_RECLAIM:'Giảm trong ngày nhưng rút lên lấy lại đáy',EFFORT_NO_PROGRESS:'Volume cao, ít tiến triển quanh mốc',DRY_HOLD:'Volume cạn · giá giữ mốc'};
export interface PvRead {effort?:EffortResult;version:string;ready:boolean;session:string|null;quadrant:'UP_HIGH'|'UP_LOW'|'DOWN_HIGH'|'DOWN_LOW'|'OTHER'|'NO_DATA';changePct:number|null;rvol:number|null;spreadAtr:number|null;progressAtr:number|null;closeLocation:number|null;stretchAtr:number|null;support:number|null;resistance:number|null;tags:PvTag[];constructive:string[];risks:string[];confirm:string;invalidate:string;reason:string}
// Respect Wilder's full history for ATR. Only the tail needs moving averages.
// With a current scanner snapshot this fallback runs only for historical rows.
export function priceVolumeFeatures(c:Candle[],from:number){
  const close=c.map(b=>b.close);
  const tr=c.map((b,i)=>i===0?b.high-b.low:Math.max(b.high-b.low,Math.abs(b.high-close[i-1]),Math.abs(b.low-close[i-1])));
  const ma20=[],ma50=[];
  for(let i=Math.max(0,from-3);i<c.length;i++){
    ma20[i]=sma(close,20,i);
    ma50[i]=sma(close,50,i);
  }
  return {ma20,ma50,atr14:rmaSeries(tr,14)};
}

/** One closed daily prefix. All reference highs/lows/volume exclude the current candle. */
export function priceVolumeAt(c:Candle[],i=c.length-1,f:Pick<Features,'atr14'|'ma20'|'ma50'>=priceVolumeFeatures(c,i)):PvRead{
 const b=c[i],p=c[i-1],none:PvRead={version:PRICE_VOLUME_VERSION,ready:false,session:b?day(b.time):null,quadrant:'NO_DATA',changePct:null,rvol:null,spreadAtr:null,progressAtr:null,closeLocation:null,stretchAtr:null,support:null,resistance:null,tags:[],constructive:[],risks:[],confirm:'Chờ đủ dữ liệu và phiên có giao dịch.',invalidate:'Chưa có luận điểm giá–volume.',reason:'Cần ít nhất 21 nến, ATR14 và volume dương. Không dùng phiên không giao dịch làm cạn cung.'};
 if(i<20||!b||!p||b.volume<=0||!(f.atr14[i]!>0))return none;
 const w=c.slice(i-20,i),avg=w.reduce((s,b)=>s+b.volume,0)/20;if(!(avg>0))return none;
 const atr=f.atr14[i]!,rvol=b.volume/avg,change=(b.close/p.close-1)*100,range=b.high-b.low,loc=range>0?(b.close-b.low)/range:.5,progress=(b.close-p.close)/atr,spread=range/atr,hi=Math.max(...w.map(b=>b.high)),lo=Math.min(...w.map(b=>b.low)),ma20=f.ma20[i],ma50=f.ma50[i],old20=f.ma20[i-3],old50=f.ma50[i-3];
 const up=change>.1,down=change<-.1,high=rvol>=1.3,low=rvol<=.8,quadrant:PvRead['quadrant']=up&&high?'UP_HIGH':up&&low?'UP_LOW':down&&high?'DOWN_HIGH':down&&low?'DOWN_LOW':'OTHER';
 const trend=ma20!=null&&ma50!=null&&old20!=null&&old50!=null&&b.close>=ma50&&ma20>=old20&&ma50>=old50,priorTrend=f.ma50[i-1]!=null&&old50!=null&&p.close>=f.ma50[i-1]!&&f.ma50[i-1]!>=old50;
 const supports=[lo,ma20].filter((v):v is number=>v!=null&&v<=b.close).sort((x,y)=>Math.abs(b.low-x)-Math.abs(b.low-y)),support=supports[0]??lo,nearSupport=Math.abs(b.low-support)<=atr*.5&&b.close>=support,nearResistance=Math.abs(b.high-hi)<=atr*.5,stretch=ma20!=null?(b.close-ma20)/atr:null,breakout=b.close>hi,upper=range>0?(b.high-Math.max(b.open,b.close))/range:0,lower=range>0?(Math.min(b.open,b.close)-b.low)/range:0;
 const tags:PvTag[]=[],constructive:string[]=[],risks:string[]=[];
 const add=(t:PvTag,tone:'good'|'risk'|'watch',text:string)=>{tags.push(t);(tone==='good'?constructive:risks).push(text);};
 if(up&&high&&loc>=.65&&b.close>b.open&&progress>=.5)add('UP_PROGRESS','good','Giá tăng≥0.5 ATR so close trước, đóng phần trên với RVOL≥1.3; quan sát giữ kết quả sau phiên tăng.');
 if(up&&high&&(progress<.35||loc<.5||upper>.4)&&(nearResistance||(stretch??0)>=2.5))add('UP_STALL','risk','Nỗ lực giao dịch cao nhưng tiến triển/đóng cửa chưa tương xứng gần cản hoặc khi đã giãn; chưa kết luận phân phối.');
 if(up&&low&&trend&&spread<=1.2&&loc>=.6&&!breakout&&(stretch??Infinity)<2.5)add('UP_QUIET_TREND','good','Giá nhích lên, biên vừa và xu hướng còn giữ dù RVOL≤0.8. Có thể ít cung hoặc cầu chưa mạnh; cần tiếp diễn.');
 if(up&&low&&(breakout||nearResistance||ma50!=null&&b.close<ma50))add('UP_QUIET_UNCONFIRMED','watch','Nhịp hồi/vượt mốc có ít volume; chưa đủ xác nhận sự tham gia cho breakout, không tự coi tăng ít volume là xấu.');
 if(down&&low&&priorTrend&&nearSupport&&spread<=1.2&&loc>=.4)add('DOWN_QUIET_RETEST','good','Điều chỉnh với RVOL≤0.8, hỗ trợ tham chiếu chưa mất; cần nến phục hồi, chưa xác nhận test cung thành công.');
 if(down&&low&&(b.close<lo||ma50!=null&&old20!=null&&ma20!=null&&b.close<ma50&&ma20<old20))add('DOWN_QUIET_WEAK','risk','Ít volume nhưng đã thủng đáy20 trước hoặc xu hướng còn yếu; không suy ra cạn cung/tạo đáy chỉ từ volume thấp.');
 if(down&&high&&(b.close<lo||ma50!=null&&b.close<ma50)&&loc<=.35&&progress<=-.5)add('DOWN_SUPPLY','risk','Giảm≥0.5 ATR, đóng phần dưới, mất mốc với RVOL≥1.3; có áp lực giá, không định danh bên bán.');
 if(down&&high&&b.low<lo&&b.close>=lo&&loc>=.65&&lower>=.35)add('DOWN_RECLAIM','watch','Xuyên low20 trước rồi đóng lấy lại, dù close vẫn giảm so phiên trước. Chỉ là ứng viên rũ bỏ/hấp thụ, chờ xác nhận.');
 if(high&&Math.abs(progress)<.35&&spread<=1.2&&(nearSupport||nearResistance))add('EFFORT_NO_PROGRESS','watch','Volume cao nhưng close tiến ít quanh mốc; có thể là hấp thụ hoặc cung chặn, cần đọc vị trí và các phiên sau.');
 if(low&&Math.abs(change)<=1&&spread<1&&nearSupport)add('DRY_HOLD','good','Volume thấp, biên co và close giữ hỗ trợ; cầu yếu vẫn là khả năng trái chiều, chưa tự là tích lũy.');
 const confirm=tags.includes('DOWN_RECLAIM')?`Chờ close vượt high nến này ${b.high.toFixed(0)} và giữ low ${b.low.toFixed(0)}; kiểm tra lại ticket.`:tags.includes('UP_STALL')||tags.includes('UP_QUIET_UNCONFIRMED')?`Chờ vượt/giữ mốc ${hi.toFixed(0)}, tiến triển giá rõ và retest hợp lệ; không mua chỉ vì một phiên tăng.`:`Theo dõi close tiếp theo giữ hỗ trợ ${support.toFixed(0)} và phản ứng quanh ${hi.toFixed(0)}; cần trigger riêng của chiến thuật.`;
 return {...none,effort:effortAt(c,i,tags),ready:true,quadrant,changePct:change,rvol,spreadAtr:spread,progressAtr:progress,closeLocation:loc,stretchAtr:stretch,support,resistance:hi,tags,constructive,risks,confirm,invalidate:`Đánh giá lại khi mất low nến ${b.low.toFixed(0)} hoặc hỗ trợ ${support.toFixed(0)} theo luận điểm; đây không phải SL tự động của lệnh.`,reason:tags.length?tags.map(t=>PV_LABELS[t]).join(' · '):'Đã mô tả hướng giá/volume nhưng chưa đủ bối cảnh để gán một diễn giải cụ thể.'};
}
