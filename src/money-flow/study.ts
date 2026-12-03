import type {Candle} from '../quant/types';
import type {Settings} from '../model';
import {computeFeatures} from '../quant/indicators';
import {vnDateFromUnix as day} from '../quant/dates';
import {flowAt} from './engine';
import type {FlowTag} from './engine';
export interface Observation {signal:number;entry:number;end:number;horizon:number;segment:'train'|'test';net:number;mfe:number;mae:number;drawdown:number;benchmark:number|null;control:boolean}
export interface StudyConfig {tag:FlowTag;horizon:20|60|120;capital:number;maxPosition:number;participation:number;buyFee:number;sellFee:number;sellTax:number;slippage:number;split:number}
export const studyConfig=(s:Settings):StudyConfig=>({tag:'ABSORPTION',horizon:60,capital:s.capital,maxPosition:s.maxPosition,participation:5,buyFee:s.buyFee,sellFee:s.sellFee,sellTax:s.sellTax,slippage:s.slippage,split:.7});
const avg=(v:number[])=>v.length?v.reduce((a,b)=>a+b,0)/v.length:null;
export function eventStudy(c:Candle[],bench:Candle[],cfg:StudyConfig,onProgress?:(done:number,total:number)=>void){
 if(![20,60,120].includes(cfg.horizon)||cfg.split<=.2||cfg.split>=.9||![cfg.capital,cfg.maxPosition,cfg.participation,cfg.buyFee,cfg.sellFee,cfg.sellTax,cfg.slippage].every(Number.isFinite)||cfg.capital<=0||cfg.maxPosition<=0||cfg.maxPosition>100||cfg.participation<=0||cfg.participation>10||Math.min(cfg.buyFee,cfg.sellFee,cfg.sellTax,cfg.slippage)<0||Math.max(cfg.buyFee,cfg.sellFee,cfg.sellTax,cfg.slippage)>5)throw Error('Cấu hình nghiên cứu không hợp lệ');
 const splitIndex=Math.floor(c.length*cfg.split),f=computeFeatures(c),bm=new Map(bench.map(b=>[day(b.time),b])),observations:Observation[]=[],skipped={liquidity:0,zeroVolume:0,splitPurged:0,censored:0};
 let lastSignal=-100,lastControl=-100,signals=0;
 const buyFactor=1+(cfg.buyFee+cfg.slippage)/100,sellFactor=1-(cfg.sellFee+cfg.sellTax+cfg.slippage)/100;
 for(let i=Math.max(60,cfg.horizon+5);i<c.length-1;i++){
  if(i%25===0)onProgress?.(i,c.length);
  const read=flowAt(c,bench,cfg.horizon,cfg.horizon===20?'SHORT':cfg.horizon===60?'MEDIUM':'LARGE',i,f),signal=read.tags.includes(cfg.tag);
  if(signal)signals++;
  // Decluster each arm by 40 sessions to avoid counting one episode repeatedly.
  if(signal&&i-lastSignal<40||!signal&&i-lastControl<40)continue;
  if(signal)lastSignal=i;else lastControl=i;
  const e=i+1,rawEntry=c[e].open,notional=cfg.capital*cfg.maxPosition/100,shares=Math.floor(notional/(rawEntry*buyFactor)/100)*100;
  const v20=c.slice(i-19,i+1).reduce((s,b)=>s+b.volume,0)/20;
  if(c[e].volume<=0||c[i].volume<=0){skipped.zeroVolume++;continue;}
  if(shares<100||shares>v20*cfg.participation/100||shares>c[e].volume*cfg.participation/100){skipped.liquidity++;continue;}
  for(const h of [5,10,20,40]){
   const end=e+h-1;if(end>=c.length){skipped.censored++;continue;}
   if(c[end].volume<=0||shares>c[end].volume*cfg.participation/100){skipped.liquidity++;continue;}
   if(i<splitIndex&&end>=splitIndex){skipped.splitPurged++;continue;}
   const path=c.slice(e,end+1),entry=rawEntry*buyFactor,net=(c[end].close*sellFactor/entry-1)*100;
   let peak=entry,dd=0;for(const b of path){const value=b.close*sellFactor;peak=Math.max(peak,value);dd=Math.min(dd,(value/peak-1)*100);}
   const b0=bm.get(day(c[e].time)),b1=bm.get(day(c[end].time));
   observations.push({signal:c[i].time,entry:c[e].time,end:c[end].time,horizon:h,segment:i<splitIndex?'train':'test',net,mfe:(Math.max(...path.map(b=>b.high))*sellFactor/entry-1)*100,mae:(Math.min(...path.map(b=>b.low))*sellFactor/entry-1)*100,drawdown:dd,benchmark:b0&&b1?(b1.close*sellFactor/(b0.open*buyFactor)-1)*100:null,control:!signal});
  }
 }
 const summaries=[];for(const segment of ['train','test'] as const)for(const h of [5,10,20,40]){
  const a=observations.filter(o=>o.segment===segment&&o.horizon===h&&!o.control),controls=observations.filter(o=>o.segment===segment&&o.horizon===h&&o.control),paired=a.filter(o=>o.benchmark!=null);
  summaries.push({segment,horizon:h,n:a.length,controlN:controls.length,net:avg(a.map(o=>o.net)),mfe:avg(a.map(o=>o.mfe)),mae:avg(a.map(o=>o.mae)),drawdown:avg(a.map(o=>o.drawdown)),controlNet:avg(controls.map(o=>o.net)),excessVNIndex:avg(paired.map(o=>o.net-o.benchmark!)),benchmarkN:paired.length,enough:a.length>=30&&controls.length>=30});
 }
 return {cfg,splitDate:c[splitIndex]?day(c[splitIndex].time):null,signals,observations,summaries,skipped,ruleVersion:'MF-1.0',warnings:['Event study long giả định mua open phiên kế, giữ đến close 5/10/20/40 phiên; không phải portfolio backtest hoặc mô hình khớp lệnh hoàn chỉnh.','Capacity entry/exit dùng volume phiên thực thi sau tín hiệu (lọc khả thi ex-post); không dùng để phát tín hiệu. Phí, thuế và trượt giá cố định; giới hạn 5% volume là giả định có thể đổi, không bảo đảm khớp khi trần/sàn.','Mỗi nhánh cách ≥40 phiên; đối chứng cùng mã không có tín hiệu nhưng khác ngày, không phải nhóm nhân quả tương đương.','Split 70/30 theo thời gian, loại đường đi qua split; chưa phải tập holdout chưa từng xem và chưa đủ kết luận lợi thế.','MFE/MAE theo high/low không bảo đảm thực thi; drawdown trung bình đường close trong từng sự kiện, không phải drawdown danh mục.','Không tối ưu ngưỡng hoặc chọn nhãn tốt nhất trên tập test; cần mẫu rộng hơn, xử lý survivorship và corporate actions.']};
}
