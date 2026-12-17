import type {Candle} from '../quant/types';
import {sma} from '../quant/math';
import {confirmedPivots} from '../quant/pivots';
import {dailyAtr} from '../risk-levels';
import {closedWeekly} from '../money-flow/pack';

export const holdConfig={version:'WEEK-1',minWeeks:8,maxWeeks:52,atrStop:1,stopFloor:.01,atrStage:1.5,
 width:.25,ma:30,slope:10,volume:1.5,location:.6,rank:70,extension:.05,chase:.03,zone:.5,
 trail:3,tranches:[40,30,30],allowedBelow:1,exitWeeks:2};
type Relative={rating:number|null;newHigh60?:boolean;grade?:string};
type Zone=[number,number];
export function weeklyAtr(daily:Candle[]){
 // Cùng RMA 14 kỳ, nhưng thước đo rủi ro phải khớp với khung luận điểm.
 return dailyAtr(closedWeekly(daily));
}

export function stage2Read(w:Candle[],daily:Candle[],rs:Relative){
 const cfg=holdConfig,n=w.length,closes=w.map(b=>b.close),last=w.at(-1),atr=dailyAtr(w);
 const ma=(i:number)=>sma(closes,cfg.ma,i);
 const empty={state:'NONE' as const,reasons:['Chưa đủ xu hướng hoặc nền tuần.'],ceiling:null,floor:null,
  zone:null,stop:null,weeksInBase:0,volumeRatio:null};
 if(!last||!atr||n<cfg.ma+cfg.slope||last.close<=ma(n-1)!||ma(n-1)!<=ma(n-1-cfg.slope)!)return empty;
 let ceiling=0,floor=Infinity,below=0,weeksInBase=0;
 // Tuần phát tín hiệu không được tự đặt đỉnh của nền.
 for(let i=n-2;i>=Math.max(cfg.ma-1,n-1-cfg.maxWeeks);i--){
  const hi=Math.max(ceiling,w[i].high),lo=Math.min(floor,w[i].low);
  if(w[i].close<ma(i)!)below++;
  if(hi/lo-1>cfg.width||below>cfg.allowedBelow)break;
  ceiling=hi;floor=lo;weeksInBase++;
 }
 if(weeksInBase<cfg.minWeeks)return empty;
 const mean=w.slice(-cfg.slope-1,-1).reduce((sum,b)=>sum+b.volume,0)/cfg.slope;
 const volumeRatio=mean>0?last.volume/mean:null;
 const location=(last.close-last.low)/(last.high-last.low);
 const strong=(rs.rating??-1)>=cfg.rank||!!rs.newHigh60;
 const breakout=last.close>ceiling&&volumeRatio!=null&&volumeRatio>=cfg.volume&&location>=cfg.location&&strong;
 const price=daily.at(-1)?.close??last.close;
 const state=price>ceiling*(1+cfg.extension)?'EXTENDED':breakout?'BREAKOUT':'BASE';
 const zone:Zone|null=state==='BREAKOUT'?[ceiling,Math.min(ceiling+cfg.zone*atr,ceiling*(1+cfg.chase))]:null;
 const reasons=['Nền '+weeksInBase+' tuần · MA30 tuần tăng.',
  'Khối lượng tuần '+(volumeRatio?.toFixed(2)??'thiếu')+'× · '+(strong?'RS dẫn dắt':'chờ RS'),
  state==='EXTENDED'?'Đã đi xa, không đuổi.':zone?'Chỉ xét đến 3% trên đỉnh nền.':'Chờ tuần phá nền đủ điều kiện.'];
 return {state,ceiling,floor,weeksInBase,volumeRatio,reasons,zone,stop:Math.max(floor,ceiling-cfg.atrStage*atr)};
}

export function stageExit(weekly:Candle[],entry:number){
 const cfg=holdConfig,closes=weekly.map(b=>b.close),n=closes.length;
 if(entry<0||entry>=n||n<=cfg.ma)return null;
 const ma=(i:number)=>sma(closes,cfg.ma,i)!;
 const weak=n-entry>=cfg.exitWeeks&&ma(n-1)<=ma(n-2)&&closes[n-1]<ma(n-1)&&closes[n-2]<ma(n-2);
 let peak=0,stop=0;
 for(let i=entry;i<n;i++){
  if(closes[i]<stop)return 'Đóng dưới Chandelier tuần.';
  peak=Math.max(peak,weekly[i].high);
  const atr=dailyAtr(weekly.slice(0,i+1));
  if(atr)stop=Math.max(stop,peak-cfg.trail*atr);
 }
 return weak?'Hai tuần dưới MA30 phẳng hoặc giảm.':null;
}

export interface Tranche {id:'T1'|'T2'|'T3';pct:number;trigger:string;zone:Zone|null;invalidation:string;ready:boolean}
export function tranches(w:Candle[],zone:Zone|null,stop:number|null,rs:Relative,inside:boolean):Tranche[]{
 const last=w.at(-1),cfg=holdConfig,atr=dailyAtr(w);
 const ma=sma(w.map(b=>b.close),cfg.slope,w.length-1);
 const high=confirmedPivots(w.slice(0,-1)).filter(p=>p.kind==='H').at(-1)?.price;
 const invalidation='Hủy khi tuần đóng dưới SL '+(stop?.toFixed(0)??'chưa có');
 const valid=!!(last&&zone&&stop&&last.close>=stop);
 const test=zone?w.slice(0,-1).map(b=>b.low<=zone[1]&&b.high>=zone[0]).lastIndexOf(true):-1;
 // Một tuần mất SL hủy lần test cũ. Muốn xem lại các phần sau cần một lần test mới.
 const tested=test>=0&&!!stop&&w.slice(test).every(b=>b.close>=stop);
 const [a,b,c]=cfg.tranches;
 return [
  {id:'T1',pct:a,trigger:'Kiểm định MA20 tuần trong vùng đạt biên.',zone,ready:valid&&inside,invalidation},
  {id:'T2',pct:b,trigger:'Sau T1, tuần đóng lại trên MA10 tuần.',zone:ma&&atr?[ma,ma+cfg.zone*atr]:null,
   ready:valid&&tested&&!!ma&&!!atr&&last!.close>ma,invalidation},
  {id:'T3',pct:c,trigger:'Sau T1, tuần vượt đỉnh '+(high??'chưa xác nhận')+', RS ≥ 70 và ngành ngoài D.',
   zone:null,ready:valid&&tested&&!!high&&last!.close>high&&(rs.rating??-1)>=cfg.rank&&rs.grade!=='D',invalidation}
 ];
}
