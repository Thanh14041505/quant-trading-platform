import {isIsoDay} from './catalog.mjs';
import {vnDateFromUnix} from '../quant/dates';

interface CashPacket {rows:unknown[];stamp:number;asOf:string;quote?:{date:string;price:number;basis:string;unit:string}}

// asOf là ngày kiểm tra lịch. stamp là thời điểm thực sự nhận dữ liệu.
// Có thể đọc lịch sáng hôm sau, nhưng quyền và mẫu số yield vẫn chốt theo phiên giá.
export function validPacket(packet:unknown,day:string,clock=Date.now()):packet is CashPacket {
  const p=packet as Partial<CashPacket>|undefined;
  return !!p&&isIsoDay(day)&&typeof p.asOf==='string'&&isIsoDay(p.asOf)&&p.asOf>=day&&
    typeof p.stamp==='number'&&Number.isFinite(p.stamp)&&p.stamp>0&&p.stamp<=clock&&
    p.asOf<=vnDateFromUnix(p.stamp/1000)&&Array.isArray(p.rows)&&
    p.rows.every(row=>!!row&&typeof row==='object'&&!Array.isArray(row));
}
