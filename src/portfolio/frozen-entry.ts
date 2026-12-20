import type {Settings,Ticket} from '../model';
import type {FrozenEntry} from './engine';

export function freezeEntry(t:Ticket,zone:{low:number;high:number},probe:boolean,s:Settings,strategy:string,regime:string):FrozenEntry {
 return {...zone,...(t.pricing?{limits:t.pricing.rules,atr:t.minMove,tp2:t.tp2Zone&&!t.tp2Projected&&!t.tp2Conditional?t.tp2Zone.low:undefined}:{}),
  tp1:t.tp1,shares:t.shares,decision:probe?'PROBE':'BUY_NOW',
  riskMultiplier:Math.min(probe?.5:1,t.riskMultiplier??1),requiredRR:t.requiredRR??s.minRR,strategy,regime};
}
