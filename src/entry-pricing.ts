import {sizeForGap} from './alpha/gap-risk';
import {managedLimits} from './alpha/manage';
import {sizeShares} from './risk-sizing';
import type {Settings, Ticket} from './model';
import {fillPrice, type Exchange} from './quant/fills';
import {longTradeEconomics, tradingCosts, type TransactionCosts} from './trading-costs';

export const PRICE_VERSION='PRICE-2';
export const bufferConfig={volatility:.035,extra:.25};
export type PlanMode = 'CLASSIC' | 'BALANCED' | 'STRICT';
export type PlanKind = 'BREAKOUT' | 'PULLBACK' | 'SWING' | 'PROBE' | 'FAST' | 'BASE' | 'HOLD';
export interface Profile {
  rr:number; minNet:number; maxLoss:number; maxAtr:number;
  padAtr:number; adaptive:boolean; holdBars:number; tp1Pct:number; tp2Pct:number; trailAtr:number;
}
export interface Limits extends Partial<Profile> {
  kind: PlanKind;
  rr: number;
  minNet: number;
  maxLoss: number;
  maxAtr: number;
  board: Exchange;
}

// Percentages are net of fees and taxes. These presets are research hypotheses.
export const presets = {
  BREAKOUT: {rr:1.8, minNet:5, maxLoss:7, maxAtr:2.5},
  PULLBACK: {rr:1.5, minNet:4, maxLoss:6, maxAtr:2},
  SWING:    {rr:2, minNet:7, maxLoss:10, maxAtr:3},
  PROBE:    {rr:1.5, minNet:3, maxLoss:6, maxAtr:2},
  FAST:     {rr:1.3, minNet:3, maxLoss:4, maxAtr:1.5},
  BASE:     {rr:1.5, minNet:5, maxLoss:10, maxAtr:3},
  HOLD:     {rr:2, minNet:10, maxLoss:15, maxAtr:0},
} as const;

import {transferBoard} from './quant/hnx-transfer';
export function boardFor(s:Settings, symbol?:string,session?:string):Exchange {
  const effective=symbol&&transferBoard(symbol,session);
  if(effective)return effective;
  const fallback=s.defaultExchange??'HOSE';
  if (!symbol) return fallback;
  const detected=s.autoBoards?.[symbol];
  if(!s.boardOverrides)return detected??fallback;
  for (const line of s.boardOverrides.split(/[;\n]/)) {
    const [key,board]=line.toUpperCase().split(',').map(x=>x.trim());
    if (key===symbol && (board==='HOSE'||board==='HNX'||board==='UPCOM')) return board;
  }
  return detected??fallback;
}

export function profileFor(kind:PlanKind,s:Settings):Profile {
  return {...presets[kind],padAtr:0,adaptive:false,holdBars:0,tp1Pct:50,tp2Pct:50,trailAtr:3,
    ...s.pricingProfiles?.[kind]};
}

export function limitsFor(kind:PlanKind,s:Settings,board=boardFor(s)):Limits {
  const base=s.pricingProfiles?.[kind]?profileFor(kind,s):presets[kind];
  const floor=kind==='PROBE'?s.probeMinRR:s.minRR;
  const strict=s.planMode==='STRICT' && kind!=='FAST';
  return {...base,kind,board,rr:Math.max(floor,base.rr,strict?2:0),
    minNet:Math.max(base.minNet,strict?5:0)};
}

const families:Record<PlanKind,string[]>={
  BREAKOUT:['TREND_CONTINUATION','BREAKOUT','VSA_BREAKOUT_RETEST','BB_FLOW_BREAK','RISING_BASE',
    'BB_BREAK','DONCHIAN_RS','BREAK_RETEST','NR7_BREAK','SQUEEZE_RS','VCP_TIGHTEN'],
  SWING:['MA_SLOW','W_TREND_D_TEST','QUIET_RANGE','QUIET_FIB','WYCKOFF_SPRING_TEST','WYCKOFF_DRYUP','DG_W','DG_M'],
  PULLBACK:['PULLBACK','RELIEF','REVERSAL','DG_RETEST','MA_BB','MA_RETEST','ICHI_RETEST','RULE_TRIGGER',
    'VSA_STOP_TEST_SOS','VSA_PULLBACK_NS','VSA_EMA_RSI','VSA_CMF_MFI','VSA_KIJUN_RETEST','VSA_BB_DRY',
    'VN_MOMENTUM_FLOW','MA_CROSS_RETEST','BB_MEAN_RECLAIM','FLOW_DIVERGENCE_RECLAIM','ICHI_DOUBLE_KUMO',
    'ICHI_ATTRACTION','ICHI_TRIPLE_SWORD','ICHI_CHIKOU_CLEAR','VSA_TEST','DG_D','ICHI_RIDE','DIV_WATCH',
    'DIV_RECLAIM','LEADER_REST','MA_FLOW','MA_FAST','BB_WATCH','ICHI_PULLBACK','RSI_PULLBACK','MACD_TREND',
    'ACCUM_FVG_OB','BOTTOM_REVERSAL'],
  BASE:['BASE','BASE_MA','BASE_BB','BASE_ICHIMOKU','BASE_RSI','BASE_MACD','BASE_MFI','BASE_CMF',
    'BASE_WYCKOFF','BASE_SMC','BASE_CONFLUENCE','BB_BASE'],
  PROBE:['PROBE'],FAST:['FAST'],HOLD:['HOLD'],
};
export const setupMap=new Map((Object.keys(families) as PlanKind[]).flatMap(k=>families[k].map(id=>[id,k] as const)));
// SETUP-1 phân loại theo điều kiện kích hoạt, không suy đoán từ tiền tố BASE.
export const setupPricingGroups = {
  PULLBACK:['BASE_MA','BASE_ICHIMOKU','BASE_SMC','BASE_CONFLUENCE'],
  BREAKOUT:['BASE_BB','BASE_WYCKOFF','BB_BASE'],
  PROBE:['BASE_RSI','BASE_MACD','BASE_MFI','BASE_CMF'],
  SWING:['DG_W','DG_M'],
  BASE:['BASE'],
} as const satisfies Partial<Record<PlanKind,readonly string[]>>;
const setupV1=new Map<string,PlanKind>(Object.entries(setupPricingGroups)
  .flatMap(([kind,ids])=>ids.map(id=>[id,kind as PlanKind] as const)));

export function planKind(id:string,countertrend=false,s?:Pick<Settings,'setupPricing'|'planMode'>):PlanKind {
  if(countertrend)return 'PROBE';
  const key=id.startsWith('RULE_TRIGGER:')?id.slice(13):id;
  if(s?.setupPricing==='SETUP-1'&&s.planMode!=='CLASSIC'&&setupV1.has(key))return setupV1.get(key)!;
  return setupMap.get(key)??'PULLBACK';
}

// Không kéo SL vào trong mốc vô hiệu để đạt R:R.
export function bufferedStop(base:number,atr:number,quote:number,rules:Limits,weak=false){
  const extra=(rules.padAtr??0)+(rules.adaptive?bufferConfig.extra*(Number(weak)+Number(atr>quote*bufferConfig.volatility)):0);
  return extra&&atr>0?roundDown(base-extra*atr,rules.board):base;
}

export const roundDown=(v:number,board:Exchange)=>fillPrice(v,'SELL',0,board);
export const roundUp=(v:number,board:Exchange)=>fillPrice(v,'BUY',0,board);

// Input prices are pre-slippage quotes. Fees apply to fills exactly once.
export function estimate(entry:number,stop:number,tp:number,s:TransactionCosts,board:Exchange) {
  if (!(stop>0 && entry>stop && tp>entry))return null;
  const {slip,buyFeeRate,sellFeeRate}=tradingCosts(s);
  const fill=fillPrice(entry,'BUY',slip,board);
  const exit=fillPrice(tp,'SELL',slip,board);
  const stopped=fillPrice(stop,'SELL',slip,board);
  const buy=fill*(1+buyFeeRate),risk=buy-stopped*(1-sellFeeRate),gain=exit*(1-sellFeeRate)-buy;
  if(![buy,risk,gain].every(Number.isFinite)||risk<=0||buy<=0||stopped<=0)return null;
  return {fill,exit,stopped,buy,risk,gain,netRR:gain/risk,netGainPct:100*gain/buy,netLossPct:100*risk/buy};
}

// Diagnostic only. Never use the theoretical minimum as a target for the ticket.
export function priceDiagnostic(quote:number,sl:number,tp:number,atr:number,s:Settings,rules:Limits){
  const e=estimate(quote,sl,tp,s,rules.board);
  if(!e)return null;
  const {slip,sellFeeRate}=tradingCosts(s);
  const requiredProceeds=Math.max(e.buy+e.risk*rules.rr,e.buy*(1+rules.minNet/100));
  const requiredFill=roundUp(requiredProceeds/(1-sellFeeRate),rules.board);
  const requiredTarget=roundUp(Math.max(requiredFill/(1-slip),quote*(1+s.minProfitPct/100),quote+atr),rules.board);
  const tooWide=e.netLossPct>rules.maxLoss+1e-9||
    !!(atr&&rules.maxAtr&&e.fill-sl>rules.maxAtr*atr+1e-8);
  return {requiredTarget,tooWide,breakEven:e.gain>0?100*e.risk/(e.gain+e.risk):null,...e};
}

export function ticketEconomics(t:Ticket,quote:number,s:TransactionCosts){
  return t.pricing?estimate(quote,t.sl,t.tp1,s,t.pricing.rules.board):longTradeEconomics(quote,t.sl,t.tp1,s);
}

export function meetsLimits(e:ReturnType<typeof longTradeEconomics>,fill:number,sl:number,atr:number,rules:Limits) {
  return !!e && e.netRR+1e-9>=rules.rr && e.netGainPct+1e-9>=rules.minNet &&
    e.netLossPct<=rules.maxLoss+1e-9 && (!rules.maxAtr||!atr||fill-sl<=rules.maxAtr*atr+1e-8);
}

// Invert the rounded buy fill before snapping the quote down a second time.
// This also handles a fill crossing 10,000 or 50,000 on HOSE.
export function quoteForBudget(budget:number,s:TransactionCosts,board:Exchange) {
  const {buyFeeRate,slip}=tradingCosts(s);
  return roundDown(roundDown(budget/(1+buyFeeRate),board)/(1+slip),board);
}

export function solveEntry(low:number,high:number,sl:number,tp:number,atr:number,
  rules:Limits,s:Settings) {
  const {board,rr,minNet,maxLoss,maxAtr}=rules;
  const {slip,sellFeeRate}=tradingCosts(s);
  const sale=fillPrice(tp,'SELL',slip,board)*(1-sellFeeRate);
  const stop=fillPrice(sl,'SELL',slip,board)*(1-sellFeeRate);
  const floor=roundUp(Math.max(low,s.minPrice),board);
  const caps={
    RR:quoteForBudget((sale+rr*stop)/(1+rr),s,board),
    PROFIT:quoteForBudget(sale/(1+minNet/100),s,board),
    MOVE:roundDown(Math.min(tp/(1+s.minProfitPct/100),tp-atr),board),
    LOSS:quoteForBudget(stop/(1-maxLoss/100),s,board),
    ATR:maxAtr && atr>0?quoteForBudget((sl+maxAtr*atr)*(1+s.buyFee/100),s,board):Number.MAX_SAFE_INTEGER,
    ZONE:roundDown(high,board),
  };
  const binding=(Object.keys(caps) as (keyof typeof caps)[]).reduce((a,b)=>caps[b]<caps[a]?b:a);
  const cap=caps[binding];
  const atCap=cap>=floor?estimate(cap,sl,tp,s,board):null;
  const zone=atCap && meetsLimits(atCap,atCap.fill,sl,atr,rules)
    ? {low:floor,high:cap}:null;
  return {floor,cap,binding,atCap,zone};
}

export const limitNames = {
  RR:'R:R ròng',PROFIT:'Lãi ròng tối thiểu',MOVE:'Biên gộp và 1 ATR',LOSS:'Giới hạn lỗ ròng',
  ATR:'Khoảng cách SL theo ATR',ZONE:'Biên kỹ thuật và bước giá',PROJECTION:'Chưa có cản đã xác nhận',
};
export interface Pricing {
  structuralStop:number; weak:boolean;
  rules:Limits;
  quote:number;
  binding:keyof typeof limitNames;
  floor:number;
  atQuote:ReturnType<typeof estimate>;
  atCap:ReturnType<typeof estimate>;
  zone:{low:number;high:number}|null;
}

export function priceTicket(t:Ticket,quote:number,s:Settings,rules:Limits,multiplier=t.riskMultiplier,weak=t.pricing?.weak??false):Ticket {
  // Giữ ticket CHƯA đệm SL. Nhánh dự phòng ở cuối hàm phải tính lại từ SL cấu trúc,
  // nếu truyền ticket đã đệm thì bufferedStop chạy lần hai và SL bị kéo thấp hơn dự kiến.
  const source=t;
  const managed=rules.kind==='PROBE'?undefined:t.managed;
  const original=rules;
  if(s.planMode!=='CLASSIC')rules=managedLimits(original,managed);
  const structuralStop=t.pricing?.structuralStop??t.sl;
  const sl=bufferedStop(structuralStop,t.minMove??0,quote,rules,weak);
  t={...t,sl};
  // Blue sky: không có kháng cự để làm TP. TP1 là MỐC CHỐT MỘT PHẦN theo bội số rủi ro (cộng phí),
  // không phải dự báo giá. Bộ lọc thật lúc này là giới hạn lỗ ròng và khoảng cách SL theo ATR.
  if(t.blueSky){
    const risk=t.high-sl;
    const tp1=roundUp(t.high+Math.max((rules.rr+.3)*risk+(rules.rr+1)*t.high*.006,
      t.high*(Math.max(rules.minNet,s.minProfitPct)+1)/100,(t.minMove??0)*1.2),rules.board);
    t={...t,tp1,tp2:null,targetSource:'Đỉnh mới: mốc chốt một phần theo R, phần còn lại dời SL theo xu hướng'};
  }
  const read=solveEntry(t.low,t.high,t.sl,t.tp1,t.minMove??0,rules,s);
  const projected=!t.tp1Zone&&!t.blueSky;
  const zone=projected||t.state==='INVALIDATED'||t.state==='TARGET_PASSED'?null:read.zone;
  const atCap=zone?read.atCap:null;
  const atQuote=estimate(quote,t.sl,t.tp1,s,rules.board);
  const shares=atCap?sizeShares({capital:s.capital,riskPct:s.risk,riskMultiplier:multiplier,
    maxPositionPct:s.maxPosition,unitLoss:atCap.risk,unitBuyCost:atCap.buy}):0;
  const basis=atCap?.fill??atQuote?.fill??quote;
  const state=zone?(quote<zone.low?'WAIT_BREAKOUT':quote>zone.high?'WAIT_RETEST':'IN_ZONE'):t.state;
  const priced:Ticket={...t,managed,state,gapRisk:undefined,requiredRR:rules.rr,riskMultiplier:multiplier,shares,
    position:shares*(atCap?.buy??0),loss:shares*(atCap?.risk??0),
    maxBuyPrice:read.cap,netRRNow:atQuote?.netRR??null,rrNow:atQuote?.netRR??null,
    netRR:atCap?.netRR??0,rrWorst:atCap?.netRR??0,
    stopDistancePct:(1-t.sl/basis)*100,stopAtr:t.minMove?(basis-t.sl)/t.minMove:null,
    pricing:{structuralStop,weak,rules,quote,zone,atCap,atQuote,floor:read.floor,binding:projected?'PROJECTION':read.binding}};
  const sized=t.gapSample?sizeForGap(priced,s,t.gapSample):priced;
  if(original!==rules&&sized.shares<200)return priceTicket({...source,managed:undefined},quote,s,original,multiplier,weak);
  return sized;
}

export function priceIssue(t:Ticket):string|null {
  const p=t.pricing;
  if(!p||p.zone)return null;
  if(t.state==='INVALIDATED'||t.state==='TARGET_PASSED')return 'Đã chạm SL hoặc TP1, chờ cấu trúc mới.';
  if(p.binding==='PROJECTION')return 'Chỉ có mục tiêu dự phóng. Chờ kháng cự thực để kiểm tra biên.';
  const limit=p.binding==='ATR'?p.rules.maxAtr+' ATR':p.binding==='LOSS'?p.rules.maxLoss+'%':
    p.binding==='PROFIT'?p.rules.minNet+'%':p.binding==='RR'?p.rules.rr+'×':'';
  return [limitNames[p.binding],limit,'· trần',t.maxBuyPrice.toLocaleString('vi-VN'),
    'đ dưới đáy khả thi',p.floor.toLocaleString('vi-VN'),'đ. Chờ cấu trúc mới.'].filter(Boolean).join(' ');
}
