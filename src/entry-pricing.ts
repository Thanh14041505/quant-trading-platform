import {sizeShares} from './risk-sizing';
import type {Settings, Ticket} from './model';
import {fillPrice, type Exchange} from './quant/fills';
import {longTradeEconomics, tradingCosts, type TransactionCosts} from './trading-costs';

export type PlanMode = 'CLASSIC' | 'BALANCED' | 'STRICT';
export type PlanKind = 'BREAKOUT' | 'PULLBACK' | 'SWING' | 'PROBE' | 'FAST' | 'BASE' | 'HOLD';
export interface Limits {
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

export function boardFor(s:Settings, symbol?:string):Exchange {
  const fallback=s.defaultExchange??'HOSE';
  if (!symbol || !s.boardOverrides) return fallback;
  for (const line of s.boardOverrides.split(/[;\n]/)) {
    const [key,board]=line.toUpperCase().split(',').map(x=>x.trim());
    if (key===symbol && (board==='HOSE'||board==='HNX'||board==='UPCOM')) return board;
  }
  return fallback;
}

export function limitsFor(kind:PlanKind,s:Settings,board=boardFor(s)):Limits {
  const base=presets[kind];
  const floor=kind==='PROBE'?s.probeMinRR:s.minRR;
  const strict=s.planMode==='STRICT' && kind!=='FAST';
  return {...base,kind,board,rr:Math.max(floor,base.rr,strict?2:0),
    minNet:Math.max(base.minNet,strict?5:0)};
}

export function planKind(id:string,countertrend=false):PlanKind {
  if(countertrend)return 'PROBE';
  if(/BREAKOUT|CONTINUATION|BREAK|VCP|DONCHIAN|SQUEEZE|RISING_BASE/.test(id))return 'BREAKOUT';
  if(/MA_SLOW|W_TREND|QUIET|WYCKOFF/.test(id))return 'SWING';
  return 'PULLBACK';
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
  rules:Limits;
  quote:number;
  binding:keyof typeof limitNames;
  floor:number;
  atQuote:ReturnType<typeof estimate>;
  atCap:ReturnType<typeof estimate>;
  zone:{low:number;high:number}|null;
}

export function priceTicket(t:Ticket,quote:number,s:Settings,rules:Limits,multiplier=t.riskMultiplier):Ticket {
  const read=solveEntry(t.low,t.high,t.sl,t.tp1,t.minMove??0,rules,s);
  const projected=!t.tp1Zone;
  const zone=projected||t.state==='INVALIDATED'||t.state==='TARGET_PASSED'?null:read.zone;
  const atCap=zone?read.atCap:null;
  const atQuote=estimate(quote,t.sl,t.tp1,s,rules.board);
  const shares=atCap?sizeShares({capital:s.capital,riskPct:s.risk,riskMultiplier:multiplier,
    maxPositionPct:s.maxPosition,unitLoss:atCap.risk,unitBuyCost:atCap.buy}):0;
  const basis=atCap?.fill??atQuote?.fill??quote;
  const state=zone?(quote<zone.low?'WAIT_BREAKOUT':quote>zone.high?'WAIT_RETEST':'IN_ZONE'):t.state;
  return {...t,state,requiredRR:rules.rr,riskMultiplier:multiplier,shares,
    position:shares*(atCap?.buy??0),loss:shares*(atCap?.risk??0),
    maxBuyPrice:read.cap,netRRNow:atQuote?.netRR??null,rrNow:atQuote?.netRR??null,
    netRR:atCap?.netRR??0,rrWorst:atCap?.netRR??0,
    stopDistancePct:(1-t.sl/basis)*100,stopAtr:t.minMove?(basis-t.sl)/t.minMove:null,
    pricing:{rules,quote,zone,atCap,atQuote,floor:read.floor,binding:projected?'PROJECTION':read.binding}};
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
