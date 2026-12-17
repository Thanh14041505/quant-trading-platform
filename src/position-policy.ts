import {estimate,roundDown,type Limits} from './entry-pricing';
import type {TransactionCosts} from './trading-costs';
import type {Candle} from './quant/types';

type Policy=Pick<Limits,'tp1Pct'|'tp2Pct'|'trailAtr'|'board'>;
export function exitLots(shares:number,second:boolean,rules?:Policy){
 const size=(pct:number)=>Math.floor(shares*pct/10000)*100;
 const first=shares<200?shares:Math.min(shares,Math.max(100,size(rules?.tp1Pct??50)));
 const full=(rules?.tp1Pct??50)+(rules?.tp2Pct??50)===100;
 const next=second?(full?shares-first:Math.min(shares-first,size(rules?.tp2Pct??50))):0;
 return {first,next,runner:shares-first-next};
}

export function nextLeg(shares:number,sold:number,tp1:number,tp2?:number,rules?:Policy){
 const {first,next}=exitLots(shares,!!tp2&&tp2>tp1,rules);
 if(sold<first)return {target:tp1,quantity:first-sold,label:'TP1'};
 if(sold<first+next)return {target:tp2!,quantity:first+next-sold,label:'TP2'};
 return null;
}

export type Trail={stop:number;peak:number;atr:number};
// Không cho phép khớp cùng nến đã dùng để nâng SL.
export function advanceTrail(prev:Trail,b:Candle,prior:number,active:boolean,rules?:Policy):Trail{
 const range=Math.max(b.high-b.low,Math.abs(b.high-prior),Math.abs(b.low-prior));
 const atr=(13*prev.atr+range)/14,peak=Math.max(prev.peak,b.high);
 const raw=Math.min(b.close,peak-(rules?.trailAtr??3)*atr);
 return {peak,atr,stop:active?Math.max(prev.stop,roundDown(raw,rules?.board??'HOSE')):prev.stop};
}

export function weightedPlan(shares:number,quote:number,sl:number,tp:number,tp2:number|undefined,rules:Limits,s:TransactionCosts){
 const e=estimate(quote,sl,tp,s,rules.board);
 const later=tp2&&tp2>tp?estimate(quote,sl,tp2,s,rules.board):null;
 if(!shares||!e)return null;
 const lots=exitLots(shares,!!later,rules);
 // Chưa có giá thoát cho phần dư nên dùng SL gốc để không thổi phồng R:R.
 return {...lots,rr:(lots.first*e.netRR+lots.next*(later?.netRR??0)-lots.runner)/shares};
}
