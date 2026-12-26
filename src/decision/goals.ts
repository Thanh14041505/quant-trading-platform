import type {DecisionRun} from './record';
import type {HorizonRun} from './horizons';
import {describeSetup} from './setup-catalog';
import {ticketEntry} from '../execution';
export type Goal='T+'|'Hold'|'Cổ tức';
export function previousSession(run:DecisionRun,history:DecisionRun[],calendar:string[]){
 const s=run.snapshot,i=calendar.indexOf(s.asOf??'');
 if(i<1)return;
 return history.filter(x=>x.id===x.snapshot.runId&&x.snapshot.asOf===calendar[i-1]&&x.snapshot.mode===s.mode&&
   x.snapshot.settingsKey===s.settingsKey&&x.snapshot.universeId===s.universeId&&x.snapshot.membershipVersion===s.membershipVersion&&
   x.snapshot.engineVersion===s.engineVersion&&x.observedAt<run.observedAt&&x.snapshot.cutoffICT&&x.observedAt>=Date.parse(x.snapshot.cutoffICT))
 .sort((a,b)=>b.observedAt-a.observedAt)[0];
}
export function goalRows(run:DecisionRun,h:HorizonRun|undefined,goal:Goal,previous?:DecisionRun){
 const old=new Map(previous?.records.map(x=>[x.symbol,x]));
 const records=new Map(run.records.filter(r=>r.runId===run.id).map(r=>[r.symbol,r]));
 const bySymbol=new Map<string,HorizonRun['records']>();
 if(h?.parentRevision===run.id)for(const r of h.records){
  if(goal==='Hold'?!r.horizon.startsWith('HOLD_'):goal!=='Cổ tức'||r.horizon!=='INCOME')continue;
  const group=bySymbol.get(r.symbol)??[];group.push(r);bySymbol.set(r.symbol,group);
 }
 const order=['READY','PROBE','IN_RANGE','WAIT','WATCH','BLOCKED','NO_SETUP','UNKNOWN'];
 return run.snapshot.scope.map(symbol=>{
  const r=goal==='T+'?records.get(symbol):undefined;
  const picks=bySymbol.get(symbol)??[],best=picks.slice().sort((a,b)=>order.indexOf(a.status)-order.indexOf(b.status))[0];
  const selected=r?.candidates.find(x=>x.id===r.selectedId);
  const setup=selected&&describeSetup(selected.setupId,selected.source);
  const ticket=r?.finalTicket,zone=ticketEntry(ticket??null);
  const valid=zone&&Number.isFinite(zone.low)&&zone.low>0&&zone.high>=zone.low&&Number.isFinite(zone.high);
  const prior=old.get(symbol);
  const alternatives=[...new Map((r?.candidates??[]).filter(c=>c.id!==r?.selectedId).map(c=>[c.id,c])).values()];
  const risks=[...new Set((r?.gates??[]).filter(g=>g.scope==='FINAL'&&g.severity==='BLOCKER'&&g.result==='FAIL'&&g.reason!==r?.reason).map(g=>g.reason))].slice(0,2);
  return {symbol,r,picks,setup,alternatives,risks,status:r?.finalStatus??best?.status??'UNKNOWN',
   before:r&&prior?.policyVersion===r.policyVersion?prior?.finalStatus:undefined,
   price:r?.price??best?.evidence.price,zone:valid?[zone.low,zone.high]:best?.zone,sl:ticket?.sl??best?.stop,
   target:ticket?.tp1,rr:ticket?.netRRNow,reason:r?.reason??best?.reason??'Thiếu hồ sơ đúng phiên'};
 }).sort((a,b)=>order.indexOf(a.status)-order.indexOf(b.status));
}
