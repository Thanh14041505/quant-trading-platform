import type {DecisionRecord} from '../decision/record';
import type {HorizonRecord} from '../decision/horizons';
import type {Pick} from '../recommend/engine';
import {ticketEntry} from '../execution';

export interface CandidatePlan {
  zone:readonly [number,number]|null;
  confirmation:string;
  stop:number|null;
  research:boolean;
}

export function scannerPlan(row:DecisionRecord):CandidatePlan{
  // Ticket thô giúp biết vùng cần chờ. Cổng mua và điều kiện kế tiếp vẫn lấy từ quyết định cuối.
  const ticket=row.finalTicket??row.rawTicket;
  const zone=ticketEntry(ticket);
  return {zone:zone?[zone.low,zone.high]:null,confirmation:row.nextCondition,
    stop:ticket?.sl??null,research:row.finalStatus!=='READY'&&row.finalStatus!=='PROBE'};
}

export function pickPlan(pick:Pick):CandidatePlan{
  return {zone:pick.rangeEntry?pick.rangeEntry.entry:pick.buyZone,
    confirmation:[pick.label,pick.structure?.trigger].filter(Boolean).join(' · ')||
      'Chờ xác nhận lại cấu trúc và điều kiện ở phiên kế tiếp.',
    stop:pick.stop,research:true};
}

export function horizonPlan(row:HorizonRecord):CandidatePlan{
  return {zone:row.zone,confirmation:row.reason,stop:row.stop,research:true};
}
