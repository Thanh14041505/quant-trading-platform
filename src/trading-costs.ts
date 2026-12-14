import type {Settings} from './model';
export type TransactionCosts=Pick<Settings,'buyFee'|'sellFee'|'sellTax'|'slippage'>;
export const COST_VERSION='FILL-2';

// Settings are percentages. Fees and tax apply to executed notional after slippage.
export function tradingCosts(s:TransactionCosts,slippageMultiplier=1){
 const slip=s.slippage/100*slippageMultiplier;
 const buyFeeRate=s.buyFee/100, sellFeeRate=(s.sellFee+s.sellTax)/100;
 const buyFactor=(1+slip)*(1+buyFeeRate);
 const sellFactor=(1-slip)*(1-sellFeeRate);
 return {slip,buyFeeRate,sellFeeRate,buyFactor,sellFactor};
}

export function frozenCosts(s:TransactionCosts){
 const {buyFactor,sellFactor}=tradingCosts(s);
 return {buy:buyFactor-1,sell:1-sellFactor};
}

export const DEFAULT_COSTS:TransactionCosts={buyFee:.15,sellFee:.15,sellTax:.1,slippage:.1};
export function longTradeEconomics(entry:number,sl:number,tp:number,s:TransactionCosts) {
 if(![s.buyFee,s.sellFee,s.sellTax,s.slippage].every(v=>Number.isFinite(v)&&v>=0&&v<100)||s.sellFee+s.sellTax>=100)return null;
 if(![entry,sl,tp].every(Number.isFinite)||sl<=0||sl>=entry||tp<=entry)return null;
 const {buyFactor,sellFactor:factor}=tradingCosts(s),buy=entry*buyFactor;
 const gain=tp*factor-buy,loss=buy-sl*factor;
 return loss>0&&Number.isFinite(loss)&&Number.isFinite(gain) ? {netRR:gain/loss,netGainPct:100*gain/buy,netLossPct:100*loss/buy} : null;
}

export function netRewardRisk(entry:number,sl:number,tp:number,s:TransactionCosts):number {
 return longTradeEconomics(entry,sl,tp,s)?.netRR ?? 0;
}

export function maxEntryAtNetRR(sl:number,tp:number,requiredRR:number,s:TransactionCosts):number {
 const {sellFactor:proceeds,buyFactor}=tradingCosts(s);
 return (tp*proceeds+requiredRR*sl*proceeds)/(1+requiredRR)/buyFactor;
}

export function rrFrom(entry:number|null,sl:number|null,tp:number|null,costs:TransactionCosts=DEFAULT_COSTS) {
 return entry==null||sl==null||tp==null?null:longTradeEconomics(entry,sl,tp,costs)?.netRR??null;
}
