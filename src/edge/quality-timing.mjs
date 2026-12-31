import {sectorFacts} from '../capital/automatic.mjs';
import {valuation,fundamentalScore} from '../hold/engine.mjs';
import {livePolicy,sectorEvidence} from '../hold/sector-evidence.mjs';
import {atRatioDate,alignedValuation} from '../hold/fresh.mjs';
import {vnDateFromUnix} from '../quant/dates';
import {liquidityFloor} from '../liquidity';
import {mean} from './signals.mjs';

// Chỉ gọi sau khi đã cắt nến chưa đóng. Tách hoàn toàn khỏi phần phát lại lịch sử.
export function qualityFacts(quotes,companies,feeds,day){
 const closed={};
 for(const q of quotes){
  const f=feeds[q.symbol];
  if(!f||!q.sessions?.length||vnDateFromUnix(q.sessions.at(-1).time)!==day)continue;
  // Feed có thể đã chứa nến ngày kế tiếp. Giá gốc vẫn phải khớp đúng ngày và duy nhất.
  closed[q.symbol]={...f,candles:q.sessions,sessionDate:day};
 }
 const facts=sectorFacts(quotes,companies,closed,day);
 for(const q of quotes){
  const {symbol,industry}=q,f=facts[symbol],feed=closed[symbol];
  if(!f||!feed||!industry||!companies[symbol])continue;
  const policy=livePolicy(symbol,industry,f.form);
  if(!policy)continue;
  const key=policy.metric,bundle=atRatioDate(companies[symbol],feed,day,key);
  const date=bundle.ratios?.[key]?.date;
  if(!date||date>day||!bundle.fiscalDetails||bundle.fiscalDetails.date!==f.date)continue;
  const val=valuation(bundle,[],date);
  const fund=fundamentalScore(bundle,val,f.form,day);
  const ref=[val.stats[key][5],val.stats[key][3]].find(r=>r.ready&&Number.isFinite(r.percentile));
  const ev=sectorEvidence(policy,{symbol,bundle,val,fund},day,ref?.percentile);
  const aligned=val[key+'Check'].ready&&alignedValuation(feed,day,date,val.price);
  const reasons=[...ev.failures];
  if(!Number.isFinite(ev.signal.m))reasons.push('Thiếu động lượng kinh doanh');
  if(!aligned)reasons.push('Giá và hệ số chưa khớp');
  if(!ref)reasons.push('Thiếu lịch sử định giá');
  else if(ref.percentile<10)reasons.push('Dưới P10, kiểm tra bẫy giá trị');
  else if(ref.percentile>=policy.playbook.entry||ev.cycle&&!(ref.p25>0&&val[key]<=ref.p25))reasons.push('Chưa về vùng định giá của ngành');
  const bars=q.sessions.slice(-252);
  const low=Math.min(...bars.map(b=>b.low)),high=Math.max(...bars.map(b=>b.high));
  const position=bars.length===252&&high>low?100*(q.price-low)/(high-low):null;
  const ma=n=>bars.length>=n?mean(bars.slice(-n).map(b=>b.close)):null;
  f.screen={key,date,metric:val[key],percentile:ref?.percentile,years:ref?.years,threshold:policy.playbook.entry,
   aligned,quality:ev.quality&&ev.signal.m>0,ready:!reasons.length,reasons,momentum:ev.signal.m,
   basis:ev.basis,position,ma100:ma(100),ma200:ma(200)};
 }
 return facts;
}

export function timing(stock,fact,settings){
 const s=fact?.screen;
 if(!s)return {rank:0,reason:'Chưa đủ hồ sơ ngành hoặc báo cáo'};
 if(!s.ready)return {rank:1,reason:s.reasons.join(' · ')};
 const hold=[];
 if(!(stock.avgValue20>=liquidityFloor('shortlist',settings.minValue*1e6)))hold.push('Chưa đạt thanh khoản');
 if(!(stock.price>=settings.minPrice))hold.push('Dưới ngưỡng giá');
 if(!Number.isFinite(s.position))hold.push('Thiếu biên 252 phiên');
 else if(s.position>50)hold.push('Đang ở nửa trên biên năm');
 if(!(s.ma100>0&&stock.price>=s.ma100))hold.push('Chưa giữ MA100');
 if(!stock.latest.ids.length)hold.push('Chờ tín hiệu phiên chốt');
 hold.push(...stock.latest.warnings);
 return {rank:hold.length?2:3,reason:hold.join(' · ')||'Nửa dưới biên năm, giữ MA100 và có tín hiệu'};
}
