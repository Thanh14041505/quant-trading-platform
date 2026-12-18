import {confirmedPivots} from '../quant/pivots';
import {computeFeatures} from '../quant/indicators';
import {closedChartFrame} from '../quant/chart-structure';
import {vnDateFromUnix as day} from '../quant/dates';
import type {Candle} from '../quant/types';
import {detectOscillatorDivergences} from '../research';
import type {Settings} from '../model';

/**
 * Ma trận xu hướng tốn khoảng 20 ms mỗi mã ở 400 nến và 100 ms ở 3000 nến (đo trên Node 22).
 * Với rổ 400 mã đó là hàng chục giây ở worker, nên chỉ tính khi thật sự có nơi dùng:
 * panel «Ma trận xu hướng» (cờ alphaTrend) hoặc việc chọn mã dẫn dắt của thang tỷ trọng (alphaExposure).
 */
export const wantsTrend=(s:Pick<Settings,'alphaTrend'|'alphaExposure'>)=>!!(s.alphaTrend||s.alphaExposure);

export const matrixConfig={version:'TREND-1',near:.9,retreat:.03,highWindow:20,pivot:3,
 D:{fast:20,mid:50,slow:200,k:5,eps:.005,peak:252,base:40,width:.20,prior:20,max:60,recent:5},
 W:{fast:10,mid:30,slow:50,k:4,eps:.01,peak:52,base:20,width:.25,prior:8,max:26,recent:2},
 M:{fast:6,mid:12,slow:24,k:3,eps:.02,peak:24,base:12,width:.35,prior:4,max:12,recent:1}};
export type TrendState='UPTREND'|'PULLBACK'|'BASE'|'TURNING_UP'|'TOP'|'DOWNTREND'|'UNCLEAR'|'NO_DATA';
export type TrendRead={state:TrendState;since:string|null;ageBars:number;changedRecently:boolean;evidence:string[];capped?:boolean};
type Frame='D'|'W'|'M';
export type TrendMatrixRead=Record<Frame,TrendRead>;

export function trendFrame(bars:Candle[],frame:Frame):TrendRead{
 const cfg=matrixConfig[frame],n=bars.length,first=cfg.slow+cfg.k-1;
 if(n<=first)return {state:'NO_DATA',since:null,ageBars:0,changedRecently:false,evidence:['Cần '+(first+1)+' nến đã chốt.']};
 const totals=[0];
 for(const b of bars)totals.push(totals.at(-1)!+b.close);
 const ma=(period:number,i:number)=>(totals[i+1]-totals[i+1-period])/period;
 const f=computeFeatures(bars),p=matrixConfig.pivot;
 const bearish=new Set(([['RSI',f.rsi14],['CMF',f.cmf20],['MFI',f.mfi14],['MACD',f.macd]] as const)
  .flatMap(([id,osc])=>detectOscillatorDivergences(bars,osc,id,frame,p,p,f).filter(x=>x.kind.startsWith('bear')).map(x=>x.confirmedAt)));
 const pivots=confirmedPivots(bars);
 function read(i:number,noPrior=false):{state:TrendState;evidence:string[]}{
  const fast=ma(cfg.fast,i),mid=ma(cfg.mid,i),price=bars[i].close;
  const slope=mid/ma(cfg.mid,i-cfg.k)-1,up=slope>cfg.eps,flat=Math.abs(slope)<=cfg.eps;
  // Xét theo thời điểm xác nhận để nhãn lịch sử không biết đỉnh đáy của tương lai.
  const last=(kind:'H'|'L')=>pivots.filter(x=>x.kind===kind&&x.confirmedI<=i).slice(-2);
  const [h0,h1]=last('H'),[l0,l1]=last('L');
  const lowUp=l1&&l1.price>l0.price,highDown=h1&&h1.price<h0.price;
  const hh=lowUp&&h1&&h1.price>h0.price,ll=highDown&&l1&&l1.price<l0.price;
  const slice=(k:number)=>bars.slice(Math.max(0,i+1-k),i+1);
  const peak=(k:number)=>Math.max(...slice(k).map(b=>b.high));
  const answer=(state:TrendState,why:string)=>({state,evidence:[why,
   'MA nhanh '+fast.toFixed(0)+' · MA giữa '+mid.toFixed(0)+' · dốc '+(slope*100).toFixed(2)+'%',
   hh?'Đỉnh và đáy cao dần':ll?'Đỉnh và đáy thấp dần':'Cấu trúc hỗn hợp']});
  if(price<mid&&fast<mid&&slope< -cfg.eps&&!hh)return answer('DOWNTREND','Giá và MA nhanh dưới MA giữa đang giảm.');
  if(i+1>=cfg.peak&&price>=matrixConfig.near*peak(cfg.peak)&&flat&&
     (highDown&&h1.confirmedI===i||bearish.has(i)))return answer('TOP','Gần đỉnh, MA phẳng và vừa xác nhận đỉnh thấp hơn hoặc phân kỳ âm.');
  if(price>fast&&fast>mid&&up&&!ll)return answer('UPTREND','Giá trên MA nhanh, MA nhanh trên MA giữa đang tăng.');
  if(up&&price>mid&&hh&&(price<fast||price<=peak(matrixConfig.highWindow)*(1-matrixConfig.retreat)))
   return answer('PULLBACK','Giá lùi nhưng giữ MA giữa và cấu trúc tăng.');
  if(!noPrior&&i-cfg.prior>=first&&lowUp&&price>fast&&fast>ma(cfg.fast,i-cfg.k)&&
    ['BASE','DOWNTREND'].includes(read(i-cfg.prior,true).state))return answer('TURNING_UP','Đáy cao hơn, lấy lại MA nhanh đang tăng sau nền hoặc xu hướng giảm.');
  if(flat&&peak(cfg.base)/Math.min(...slice(cfg.base).map(b=>b.low))-1<=cfg.width)return answer('BASE','MA giữa phẳng và biên giá hẹp.');
  return answer('UNCLEAR','Chưa đồng thuận về xu hướng.');
 }
 const now=read(n-1);
 let age=1;
 while(age<cfg.max&&n-1-age>=first&&read(n-1-age).state===now.state)age++;
 const capped=age===cfg.max||n-age===first;
 return {...now,ageBars:age,capped,since:day(bars[n-age].time),changedRecently:!capped&&age<=cfg.recent};
}
export function trendMatrix(c:Candle[],clock:number):TrendMatrixRead{
 const frame=(f:Frame)=>trendFrame(closedChartFrame(c,f,clock).bars,f);
 return {D:frame('D'),W:frame('W'),M:frame('M')};
}
