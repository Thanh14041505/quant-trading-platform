import {parseWatchlist,type Settings} from './model';
import {SMC_SWING_MIN,SMC_SWING_MAX} from './quant/smc-config';
import {leadFamilies} from './strategy-profile';

export const numericRules:Record<string,[number,number]>={smcSwingPct:[SMC_SWING_MIN,SMC_SWING_MAX],bars:[400,3000],tenkanPeriod:[2,100],kijunPeriod:[2,200],spanBPeriod:[2,200],displacement:[0,100],dgTolerance:[1.5,2],minValue:[0,1e6],minVol:[0,1e10],minPrice:[0,1e9],minRR:[0,20],probeMinRR:[1,20],minProfitPct:[1,30],capital:[1e5,1e14],risk:[.01,10],maxPosition:[1,100],buyFee:[0,5],sellFee:[0,5],sellTax:[0,5],slippage:[0,5]};
export function validateSettings(s:Settings){
 if(s.planMode&&!['BALANCED','STRICT','CLASSIC'].includes(s.planMode))throw Error('Chế độ giá không hợp lệ.');
 if(s.defaultExchange&&!['HOSE','HNX','UPCOM'].includes(s.defaultExchange))throw Error('Sàn không hợp lệ.');
 const codes=new Set<string>();
 for(const line of (s.boardOverrides??'').split(/[;\n]/).map(x=>x.trim().toUpperCase()).filter(Boolean)){
  const match=/^([A-Z0-9]{3,10})\s*,\s*(HOSE|HNX|UPCOM)$/.exec(line);
  if(!match||codes.has(match[1]))throw Error('Mỗi dòng cần một mã duy nhất và sàn, ví dụ CEO,HNX.');
  codes.add(match[1]);
 }
 if(s.targetPolicy!=null&&!['CONTEXTUAL','CONSERVATIVE'].includes(s.targetPolicy))throw Error('Chính sách mục tiêu không hợp lệ.');parseWatchlist(s.watchlist);leadFamilies(s);for(const [key,[lo,hi]] of Object.entries(numericRules)){const n=s[key as keyof Settings];if(typeof n!=='number'||!Number.isFinite(n)||n<lo||n>hi)throw Error(`${key}: giá trị hợp lệ ${lo}–${hi}.`);}for(const key of ['tenkanPeriod','kijunPeriod','spanBPeriod','displacement'] as const)if(!Number.isInteger(s[key]))throw Error('Chu kỳ Ichimoku phải là số nguyên.');if(![400,800,1000,2000,3000].includes(s.bars))throw Error('Lịch sử không hợp lệ.');}
