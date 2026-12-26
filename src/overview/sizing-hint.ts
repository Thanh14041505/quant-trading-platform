import {modelLimits} from '../portfolio/desktop-risk';
import {sizeShares} from '../risk-sizing';
import type {DecisionRecord} from '../decision/record';
import type {Settings} from '../model';

export function sizingHint(record:DecisionRecord|undefined,settings:Pick<Settings,'capital'|'risk'|'maxPosition'>,exposure:number|null){
 if(!record||!['READY','PROBE'].includes(record.finalStatus)||!record.finalTicket||
   exposure==null||!Number.isFinite(exposure)||exposure<0||exposure>100)return null;
 const ticket=record.finalTicket;
 const atCap=ticket.pricing?.atCap;
 if(!atCap||!ticket.pricing?.zone||!Number.isFinite(ticket.shares)||ticket.shares<0)return null;
 const capital=Math.min(settings.capital,modelLimits.maxInvestedVnd);
 const maxPositionPct=Math.min(settings.maxPosition,modelLimits.symbolPct)*exposure/100;
 const shares=Math.min(ticket.shares,sizeShares({
  capital,riskPct:Math.min(settings.risk,modelLimits.totalRiskPct),riskMultiplier:ticket.riskMultiplier,
  maxPositionPct,unitLoss:atCap.risk,unitBuyCost:atCap.buy,
 }));
 return {shares,percent:capital>0?100*shares*atCap.buy/capital:0,notional:shares*atCap.buy,exposure,capital};
}
