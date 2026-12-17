import type {Analysis,Settings} from './model';
export function analysisDiagnostics(a:Analysis,s:Settings){
 const {watchlist,...settings}=s;
 return {version:'1.43',strength:a.strength,accumulation:a.accumulation,regime:a.row.regime,settings,playbooks:a.playbooks.map(p=>({
  id:p.id,ruleId:p.ruleId??null,signalSession:p.signalSession??null,name:p.name,candidate:p.candidate,decision:p.decision,reason:p.reason,score:p.score,trigger:p.triggerOk,earlyTrigger:p.earlyTriggerOk??false,countertrend:p.countertrend,probeKind:p.probeKind??null,blockers:p.blockers,
  unmet:p.evidence.filter(e=>e.role!=='context'&&!e.ok).map(e=>e.label),
  ticket:p.ticket?{pricing:p.ticket.pricing,planId:p.ticket.planId,planSession:p.ticket.planSession,ageBars:p.ticket.ageBars,validForBars:p.ticket.validForBars,projectionBasis:p.ticket.projectionSource,entryLow:p.ticket.low,entryHigh:p.ticket.high,current:a.row.price,sl:p.ticket.sl,tp1:p.ticket.tp1,tp2:p.ticket.tp2,maxBuy:p.ticket.maxBuyPrice,rrNow:p.ticket.netRRNow,requiredRR:p.ticket.requiredRR,profitMinPct:p.ticket.minProfitPct,lotShares:p.ticket.shares,targetBasis:p.ticket.targetSource}:null
 }))};
}
