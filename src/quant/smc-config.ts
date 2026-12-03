/** Percentage units in settings, fraction units only at the ZigZag boundary. */
export const DEFAULT_SMC_SWING_PCT=6.5;
export const SMC_SWING_MIN=1;
export const SMC_SWING_MAX=30;
export interface SmcSwingConfig {smcSwingPct?:number}
export function smcSwingPercent(config?:SmcSwingConfig):number{
 const value=config?.smcSwingPct===undefined?DEFAULT_SMC_SWING_PCT:config.smcSwingPct;
 if(typeof value!=='number'||!Number.isFinite(value)||value<SMC_SWING_MIN||value>SMC_SWING_MAX)throw Error(`Ngưỡng SMC xác nhận đỉnh/đáy phải từ ${SMC_SWING_MIN}–${SMC_SWING_MAX}%.`);
 return value;
}
export const smcSwingFraction=(config?:SmcSwingConfig)=>smcSwingPercent(config)/100;
