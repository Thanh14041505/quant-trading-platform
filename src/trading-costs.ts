import type {Settings} from './model';
export type TransactionCosts=Pick<Settings,'buyFee'|'sellFee'|'sellTax'|'slippage'>;
export const COST_VERSION='FILL-1';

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
