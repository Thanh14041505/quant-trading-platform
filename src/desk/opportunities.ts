import type {Analysis} from '../model';import type {Playbook} from '../execution';
export type OpportunityGroup='READY'|'PRICE'|'TRIGGER'|'ECONOMICS'|'NO_PLAN'|'DISABLED';
export interface Opportunity {symbol:string;group:OpportunityGroup;playbook:Playbook|null;low:number|null;cap:number|null;distancePct:number|null;reason:string}
export function opportunityRows(analyses:Analysis[]):Opportunity[]{return analyses.filter(a=>a.row.status==='OK').map(a=>{
 const candidates=a.playbooks.filter(p=>p.candidate&&!p.blockers.length),valid=candidates.filter(p=>p.ticket&&(!p.ticket.pricing||p.ticket.pricing.zone)&&p.ticket.maxBuyPrice>=p.ticket.low&&p.ticket.state!=='INVALIDATED'&&p.ticket.state!=='TARGET_PASSED');
 const order=(p:Playbook)=>['BUY_NOW','PROBE'].includes(p.decision)?0:p.triggerOk?1:2;
 const best=[...valid].sort((a,b)=>order(a)-order(b)||b.score-a.score)[0]??candidates[0]??null,t=best?.ticket,cap=t?.pricing?t.pricing.zone?.high??null:t?Math.min(t.high,t.maxBuyPrice):null;
 const group:OpportunityGroup=best&&['BUY_NOW','PROBE'].includes(best.decision)?'READY':best?.decision==='COUNTERTREND_OFF'?'DISABLED':!best||!t?'NO_PLAN':cap==null||cap<t.low?'ECONOMICS':best.triggerOk?'PRICE':'TRIGGER';
 return {symbol:a.row.symbol,group,playbook:best,low:t?.pricing?t.pricing.zone?.low??null:t?.low??null,cap,distancePct:cap!=null?(a.row.price/cap-1)*100:null,reason:best?.reason??a.reason};
 }).sort((a,b)=>['READY','TRIGGER','PRICE','ECONOMICS','DISABLED','NO_PLAN'].indexOf(a.group)-['READY','TRIGGER','PRICE','ECONOMICS','DISABLED','NO_PLAN'].indexOf(b.group)||Math.abs(a.distancePct??Infinity)-Math.abs(b.distancePct??Infinity)||a.symbol.localeCompare(b.symbol));}
