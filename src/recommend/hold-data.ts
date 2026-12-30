export {cashScreen} from './cash-structure';
import {incomeCoverage} from '../hold/income-coverage.mjs';
import {dividendEvents,dividendRead,usableQuote} from '../hold/dividends.mjs';
import {isIsoDay} from '../hold/catalog.mjs';
import {vnDateFromUnix} from '../quant/dates';
import type {Income} from './income';
export {holdEvidence} from './fundamentals.mjs';

interface CashPacket {rows:unknown[];stamp:number;asOf:string}
function validPacket(packet:unknown,day:string,clock:number):packet is CashPacket{
  const p=packet as Partial<CashPacket>|undefined;
  return !!p&&Array.isArray(p.rows)&&p.rows.every(r=>r&&typeof r==='object')&&
    typeof p.stamp==='number'&&p.stamp>0&&p.stamp<=clock&&typeof p.asOf==='string'&&
    isIsoDay(p.asOf)&&p.asOf>=day&&p.asOf<=vnDateFromUnix(p.stamp/1000);
}

export function incomeAt(packet:unknown,symbol:string,quote:{date:string;basis:string;unit:string;price:number}|undefined,day:string,clock=Date.now(),bundle?:unknown,industry?:unknown):Income|undefined{
  if(!validPacket(packet,day,clock)||!usableQuote(quote,day)||quote?.date!==day)return;
  const d=dividendRead(packet.rows,symbol,quote,day);
  if(d.day!==day||d.cash12==null||d.yieldPct==null||!Number.isFinite(d.yieldPct))return;
  const coverage=incomeCoverage(bundle,d,industry);
  return {yieldPct:d.yieldPct,cash12:d.cash12,regular:d.recurring,coverage:coverage.text,
    warning:!!d.warnings.length||coverage.caution||Number(d.special12)>0};
}

export function researchIncomes(scope:string,packets:Record<string,unknown>,companies:Record<string,any>,
 industryMap:Record<string,unknown>,day:string,clock:number,financials:Record<string,import('./engine').HoldEvidence>){
 const incomes:Record<string,Income>={},incomeObservedAt:Record<string,number>={};
 for(const symbol of scope.split(',')){
  const packet=packets[symbol] as {quote?:any;stamp?:number}|undefined;
  const legacy=incomeAt(packet,symbol,companies[symbol]?.quote,day,clock,companies[symbol],industryMap[symbol]);
  const income=legacy??incomeAt(packet,symbol,packet?.quote,day,clock,companies[symbol],industryMap[symbol]);
  // Cơ bản trễ phiên thì quote của nó không tính lợi suất được: lấy lợi suất theo giá đúng phiên trong gói cổ tức.
  if(financials[symbol])financials[symbol].income=companies[symbol]?.quote?.date===day?legacy:income;
  if(income){incomes[symbol]=income;if(typeof packet?.stamp==='number')incomeObservedAt[symbol]=packet.stamp;}
 }
 return {incomes,incomeObservedAt};
}

// Sau phiên quét, năm ngày làm việc là cửa sổ ước tính. Kiểm tra lịch nghỉ từ Sở trước khi dùng.
export function dividendNotices(packets:Record<string,unknown>,symbols:readonly string[],day:string,clock:number){
  const last=new Date(day+'T00:00:00Z');
  if(!Number.isFinite(last.valueOf()))return {};
  for(let left=5;left>0;){
    last.setUTCDate(last.getUTCDate()+1);
    if(last.getUTCDay()!==0&&last.getUTCDay()!==6)left--;
  }
  const through=last.toISOString().slice(0,10);
  const notices:Record<string,string[]>={};
  for(const symbol of symbols){
    const packet=packets[symbol];
    if(!validPacket(packet,day,clock))continue;
    const {events,incomplete}=dividendEvents(packet.rows,symbol,day);
    const dates=[...new Set(events.filter(event=>event.date>day&&event.date<=through).map(event=>event.date))].sort();
    if(dates.length||!incomplete)notices[symbol]=dates;
  }
  return notices;
}
