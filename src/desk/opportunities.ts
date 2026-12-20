import type {Analysis} from '../model';
import type {DecisionRecord,OpportunityGroup} from '../decision/record';
import {ticketEntry} from '../execution';
export type {OpportunityGroup} from '../decision/record';
export interface Opportunity {symbol:string;group:OpportunityGroup;low:number|null;cap:number|null;distancePct:number|null;reason:string;record:DecisionRecord}
/** Current Desk reads canonical decisions; no independent playbook selection. */
export function opportunityRows(_analyses:readonly Analysis[],records:readonly DecisionRecord[]=[]):Opportunity[]{
 return records.map(record=>{
  const zone=ticketEntry(record.finalTicket);
  return {symbol:record.symbol,group:record.group,low:zone?.low??null,cap:zone?.high??null,
   distancePct:zone&&record.price!=null?(record.price/zone.high-1)*100:null,reason:record.nextCondition,record};
 });
}
