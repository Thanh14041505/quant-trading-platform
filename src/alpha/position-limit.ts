import {exposureConfig} from './exposure-config';
import type {Ticket} from '../model';
import type {ExposureRead} from './exposure';

export function isLeader(rank:number|null,state?:string,grade?:string,d?:string,w?:string){
 return rank!=null&&rank>=exposureConfig.leader&&['EARLY','CONFIRMED'].includes(state??'')&&['A','B'].includes(grade??'')&&
  [d,w].every(x=>x==='UPTREND'||x==='PULLBACK');
}
export function applyExposure(t:Ticket,level:ExposureRead['level'],leader:boolean){
 // Không sửa ticket dùng chung với tín hiệu nguyên bản trong cùng lần quét.
 const reason=level===0?'Thị trường · tỷ trọng tối đa 0%':
   level===25&&!leader?'Thị trường 25% · chỉ xét leader RS, dòng tiền, ngành, ngày và tuần.':null;
 if(level===100)return {ticket:t,reason};
 const factor=reason?0:level/100;
 const shares=100*Math.floor(t.shares*factor/100),scale=t.shares?shares/t.shares:0;
 return {ticket:{...t,shares,riskMultiplier:t.riskMultiplier*factor,position:t.position*scale,loss:t.loss*scale},
  reason:reason??(shares<100?'Ngân sách theo thị trường không đủ một lô.':null)};
}
