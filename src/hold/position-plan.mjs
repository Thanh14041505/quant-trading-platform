import {closedChartFrame} from '../quant/chart-structure';
import {vnDateFromUnix} from '../quant/dates';
import {dailyAtr,supportStop} from '../risk-levels';
import {today} from './catalog.mjs';

// The maximum valuation price limits the technical retest band. A ceiling
// below support never turns into an instruction to buy a breakdown.
export function intersectZone(support,ceiling){
  const low=Math.ceil(support),high=Math.floor(Math.min(support*1.02,ceiling));
  return low>0&&high>=low?[low,high]:null;
}

export function positionPlan(feed,evidence,asOf=today()){
  const age=(Date.parse(asOf)-Date.parse(evidence?.day))/864e5;
  if(!feed?.candles?.length||!Number.isFinite(feed.fetchedAt)||feed.sessionDate!==evidence?.day||!(age>=0&&age<=10))
    return {reason:'Giá thiếu, lệch phiên hoặc quá hạn'};
  const recent=feed.candles.slice(-760);
  const daily=closedChartFrame(recent,'D',feed.fetchedAt).bars;
  if(!daily.length||vnDateFromUnix(daily.at(-1).time)!==evidence.day)return {reason:'Chờ giá chốt phiên'};
  const price=daily.at(-1).close;
  const atr=dailyAtr(daily);
  const frame=key=>{
    const bars=closedChartFrame(daily,key,feed.fetchedAt).bars;
    if(bars.length<20)return {reason:key==='W'?'Cần 20 tuần':'Cần 20 tháng'};
    const support=bars.slice(-20).reduce((a,b)=>a+b.close,0)/20;
    if(bars.at(-1).close<support||price<support)return {support,reason:'Chưa giữ MA20'};
    if(!evidence.quality||!(evidence.valueCeiling>0))return {support,reason:'Chờ điều kiện cơ bản'};
    const zone=intersectZone(support,evidence.valueCeiling);
    if(!zone)return {support,reason:'Trần định giá dưới MA20'};
    const stop=supportStop(support,atr);
    if(!(atr>0&&stop>0))return {support,reason:'Chưa xác định được rủi ro'};
    return {support,zone,stop,reason:price>zone[1]?'Chờ kiểm định hỗ trợ':'Trong vùng · chờ xác nhận cầu'};
  };
  return {W:frame('W'),M:frame('M')};
}
