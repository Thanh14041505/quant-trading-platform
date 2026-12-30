import {isIsoDay} from './catalog.mjs';
import {vnDateFromUnix} from '../quant/dates';

export const FUND_LAG_SESSIONS = 2;

// Không có lịch nghỉ lễ nên dùng số ngày làm việc, chặt hơn thực tế quanh lễ.
export function isFundFresh(date,day) {
  if(!isIsoDay(date)||!isIsoDay(day)||date>day)return false;
  const cursor=new Date(date+'T00:00:00Z');
  let lag=0;
  while(cursor.toISOString().slice(0,10)<day&&lag<=FUND_LAG_SESSIONS){
    cursor.setUTCDate(cursor.getUTCDate()+1);
    if(cursor.getUTCDay()%6!==0)lag++;
  }
  return lag<=FUND_LAG_SESSIONS;
}

// Chọn ngày theo multiple của ngành. Không gắn nhãn giá gốc cho nến điều chỉnh.
// Bản sao chỉ dùng để tính định giá, không đổi quote dùng cho cổ tức.
export function atRatioDate(bundle,feed,day,key){
  const date=bundle.ratios?.[key]?.date;
  if(!isFundFresh(date,day)||bundle.quote?.date===date)return bundle;
  const tape=feed?.activity;
  if(tape?.source!=='VNDirect stock_prices'||feed.sessionDate!==day)return bundle;
  const rows=tape.rows.filter(r=>r.date===date);
  const price=rows[0]?.rawCloseVnd;
  if(rows.length!==1||!(price>0&&Number.isFinite(price)))return bundle;
  return {...bundle,quote:{date,price,basis:'UNADJUSTED_CLOSE',unit:'VND',source:tape.source}};
}

export function alignedValuation(feed,day,date,price){
  if(!isFundFresh(date,day)||feed?.sessionDate!==day||!(price>0))return false;
  const bar=date===day?feed.candles.at(-1):feed.candles.find(c=>vnDateFromUnix(c.time)===date);
  return !!bar&&Math.abs(bar.close/price-1)<=.03;
}
