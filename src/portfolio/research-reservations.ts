import {fillPrice} from '../quant/fills';
import type {tradingCosts} from '../trading-costs';
import type {FrozenEntry,PortfolioOptions,PortfolioSeries} from './engine';

export interface ResearchOrder {
 symbol:string; date:string; decisionId:string; ticket:FrozenEntry; stop:number;
 shares:number; cash:number; notional:number; reason:string;
}
export interface ResearchExecution {
 /** A missing cap reading blocks new reservations for that session. */
 grossByDate:ReadonlyMap<string,number|null>;
 exclusions:ReadonlyMap<string,string>;
 jumps:ReadonlyMap<string,ReadonlySet<string>>;
}
interface Holding {
 symbol:string; shares:number; mark:number; stop:number; cost:number; exitPending:boolean;
}

/** Orders are reserved against the closing account before any next-session data exists. */
export function reserveResearchOrders(date:string,series:readonly PortfolioSeries[],holdings:readonly Holding[],
 settledCash:number,nav:number,grossPct:number|null,options:PortfolioOptions,costs:ReturnType<typeof tradingCosts>,
 unavailable:(symbol:string)=>boolean,exclusions:ReadonlyMap<string,string>) {
 const {slip,buyFeeRate:bf,sellFeeRate:sf}=costs;
 const bySymbol=new Map(series.map(s=>[s.symbol,s]));
 const sectorValues=new Map<string,number>();
 const held=new Set<string>();
 let cash=settledCash,gross=0,risk=0,maxSymbol=0,slots=holdings.length;
 for(const p of holdings){
  const asset=bySymbol.get(p.symbol)!;
  const notional=p.mark*p.shares;
  gross+=notional;
  maxSymbol=Math.max(maxSymbol,notional);
  risk+=Math.max(0,p.cost-fillPrice(Math.min(p.stop,p.mark),'SELL',slip,asset.exchange)*p.shares*(1-sf));
  sectorValues.set(asset.sector,(sectorValues.get(asset.sector)??0)+notional);
  held.add(p.symbol);
 }
 const impaired=holdings.some(p=>unavailable(p.symbol)||p.exitPending&&p.mark<=p.stop);
 const candidates=series.flatMap(asset=>{
  const signal=asset.signals.get(date);
  return signal?.buy&&signal.ticket&&signal.decisionId?[{asset,signal,ticket:signal.ticket}]:[];
 }).sort((a,b)=>Number(b.ticket.decision==='BUY_NOW')-Number(a.ticket.decision==='BUY_NOW')||
  a.asset.symbol.localeCompare(b.asset.symbol));
 const exposure={gross,risk,maxSymbol,maxSector:Math.max(0,...sectorValues.values())};
 const orders=candidates.map(({asset,signal,ticket}):ResearchOrder=>{
  const {symbol,sector,exchange}=asset;
  const base={symbol,date,ticket,decisionId:signal.decisionId!,stop:signal.stop!,shares:0,cash:0,notional:0};
  const reject=(reason:string):ResearchOrder=>({...base,reason});
  const exclusion=exclusions.get(symbol);
  if(exclusion)return reject(exclusion);
  if(!exchange||!sector)return reject('Thiếu sàn/ngành quan sát được');
  if(ticket.limits&&ticket.limits.board!==exchange)return reject('Sàn ticket khác sàn trong dữ liệu');
  if(ticket.expiresOn&&ticket.expiresOn<=date)return reject('Vé hết hạn trước phiên thực thi');
  if(unavailable(symbol)||impaired)return reject('Thiếu giá phiên hoặc có vị thế chờ xử lý');
  if(held.has(symbol))return reject('Đã có vị thế');
  if(slots>=options.maxPositions)return reject('Đủ số vị thế');
  if(grossPct===null)return reject('Thiếu mức trần gross phiên này');
  const price=fillPrice(ticket.high,'BUY',slip,exchange);
  const stop=Math.min(base.stop,ticket.stressStop??base.stop);
  const unitCash=price*(1+bf),unitRisk=unitCash-fillPrice(stop,'SELL',slip,exchange)*(1-sf);
  if(!(stop>0&&base.stop<ticket.low&&unitRisk>0))return reject('Mức rủi ro vé không hợp lệ');
  const sectorValue=sectorValues.get(sector)??0;
  const rooms=[
   ['vé gốc',ticket.shares],['tiền khả dụng',cash/unitCash],
   ['gross',(nav*grossPct/100-gross)/price],
   ['mã',nav*options.maxPositionPct/100/price],
   ['ngành',(nav*options.maxSectorPct/100-sectorValue)/price],
   ['rủi ro mã',nav*options.riskPct/100*ticket.riskMultiplier/unitRisk],
   ['rủi ro tổng',(nav*options.maxTotalRiskPct/100-risk)/unitRisk],
  ] as const;
  const shares=Math.floor(Math.min(...rooms.map(([,room])=>room))/100)*100;
  if(!Number.isFinite(shares)||shares<100)return reject('Không đủ lô: '+rooms.filter(([,room])=>room<100).map(([label])=>label).join(', '));
  const notional=shares*price,reserved=shares*unitCash;
  cash-=reserved;gross+=notional;risk+=shares*unitRisk;slots++;
  sectorValues.set(sector,sectorValue+notional);
  return {...base,shares,cash:reserved,notional,reason:'Giữ vốn đến phiên VNINDEX kế tiếp'};
 });
 return {orders,exposure};
}
