import {transferSource,transferred} from './hnx-transfer';
import type {Exchange} from './fills';

export const firstHose='2026-12-28';
// Quyết định chuyển sàn không chứng minh từng mã đã khớp hay hết hạn chế.
export function venueAt(instrumentId:string,day:string,options:{
 reported?:Exchange;holiday?:boolean;exDate?:boolean;suspended?:boolean
}={}){
 const date=new Date(day+'T00:00:00Z');
 const known=transferred.has(instrumentId)&&Number.isFinite(+date)&&date.toISOString().slice(0,10)===day
   &&day>='2026-12-22';
 const board:Exchange|null=!known?null:day<firstHose?'HNX':'HOSE';
 const state=!known?'UNVERIFIED':options.holiday||[0,6].includes(date.getUTCDay())?'CLOSED':
   options.suspended||day==='2026-12-24'||day==='2026-12-25'?'SUSPENDED':
   options.reported&&options.reported!==board?'CONFLICT':'SCHEDULED';
 const first=state==='SCHEDULED'&&day===firstHose;
 return {instrumentId,day,board,state,source:known?transferSource:null,
  effectiveFrom:!known?null:day<firstHose?'2026-12-22':firstHose,
  effectiveTo:board==='HNX'?'2026-12-27':null,
  referenceDay:first&&!options.exDate?'2026-12-23':null,roundLotOnly:first,
  lot:state==='SCHEDULED'?100:null};
}
