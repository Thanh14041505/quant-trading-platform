import {parseWatchlist,type Settings} from './model';
import {SMC_SWING_MIN,SMC_SWING_MAX} from './quant/smc-config';
import {leadFamilies} from './strategy-profile';
import {presets,profileFor,type PlanKind} from './entry-pricing';

export const profileFields={
 rr:['R:R tối thiểu',1,10],minNet:['Lãi ròng tối thiểu (%)',0,90],
 maxLoss:['Lỗ tối đa (%)',.1,50],maxAtr:['Khoảng SL tối đa (ATR)',0,20],
 padAtr:['Đệm thêm (ATR)',0,5],holdBars:['Số phiên giữ tối đa (0 theo kịch bản)',0,250],
 tp1Pct:['Chốt TP1 (%)',1,100],tp2Pct:['Chốt TP2 (%)',0,99],trailAtr:['Chandelier (ATR)',.1,10]
} as const;
export const numericRules:Record<string,[number,number]>={smcSwingPct:[SMC_SWING_MIN,SMC_SWING_MAX],bars:[400,3000],tenkanPeriod:[2,100],kijunPeriod:[2,200],spanBPeriod:[2,200],displacement:[0,100],dgTolerance:[1.5,2],minValue:[0,1e6],minVol:[0,1e10],minPrice:[0,1e9],minRR:[0,20],probeMinRR:[1,20],minProfitPct:[1,30],capital:[1e5,1e14],risk:[.01,10],maxPosition:[1,100],buyFee:[0,5],sellFee:[0,5],sellTax:[0,5],slippage:[0,5]};
export function validateSettings(s:Settings){
 if(s.setupPricing!==undefined&&s.setupPricing!=="SETUP-1")throw Error("Sai phiên bản định giá setup.");
 for(const map of [s.autoBoards,s.pricingProfiles])if(map!==undefined&&(!map||typeof map!=='object'||Array.isArray(map)))throw Error('Sai cấu hình giá.');
 for(const [symbol,board] of Object.entries(s.autoBoards??{}))
   if(!/^[A-Z0-9]{2,10}$/.test(symbol)||!['HOSE','HNX','UPCOM'].includes(board))throw Error('Sai dữ liệu sàn.');
 for(const [id,overrides] of Object.entries(s.pricingProfiles??{})){
   if(!Object.hasOwn(presets,id)||!overrides||Object.keys(overrides).some(k=>k!=='adaptive'&&!Object.hasOwn(profileFields,k)))throw Error('Sai hồ sơ giá.');
   const p=profileFor(id as PlanKind,s);
   for(const k of Object.keys(profileFields) as (keyof typeof profileFields)[]){
     const [label,min,max]=profileFields[k];
     if(!Number.isFinite(p[k])||p[k]<min||p[k]>max)throw Error(id+' · '+label+' từ '+min+' đến '+max);
   }
   if(typeof p.adaptive!=='boolean'||!Number.isInteger(p.holdBars)||p.tp1Pct+p.tp2Pct>100||(!p.maxAtr&&id!=='HOLD')||
     (id==='FAST'&&p.minNet!==3))throw Error(id+' · kiểm tra ATR, số phiên và tổng tỷ lệ chốt ≤ 100%.');
 }
 if(s.planMode&&!['BALANCED','STRICT','CLASSIC'].includes(s.planMode))throw Error('Chế độ giá không hợp lệ.');
 if(s.defaultExchange&&!['HOSE','HNX','UPCOM'].includes(s.defaultExchange))throw Error('Sàn không hợp lệ.');
 const codes=new Set<string>();
 for(const line of (s.boardOverrides??'').split(/[;\n]/).map(x=>x.trim().toUpperCase()).filter(Boolean)){
  const match=/^([A-Z0-9]{3,10})\s*,\s*(HOSE|HNX|UPCOM)$/.exec(line);
  if(!match||codes.has(match[1]))throw Error('Mỗi dòng cần một mã duy nhất và sàn, ví dụ CEO,HOSE.');
  codes.add(match[1]);
 }
 if(s.targetPolicy!=null&&!['CONTEXTUAL','CONSERVATIVE'].includes(s.targetPolicy))throw Error('Chính sách mục tiêu không hợp lệ.');parseWatchlist(s.watchlist);leadFamilies(s);for(const [key,[lo,hi]] of Object.entries(numericRules)){const n=s[key as keyof Settings];if(typeof n!=='number'||!Number.isFinite(n)||n<lo||n>hi)throw Error(`${key}: giá trị hợp lệ ${lo}–${hi}.`);}for(const key of ['tenkanPeriod','kijunPeriod','spanBPeriod','displacement'] as const)if(!Number.isInteger(s[key]))throw Error('Chu kỳ Ichimoku phải là số nguyên.');if(![400,800,1000,2000,3000].includes(s.bars))throw Error('Lịch sử không hợp lệ.');}
