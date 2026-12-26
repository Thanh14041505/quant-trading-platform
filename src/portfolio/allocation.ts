import {drawdownAlert} from './desktop-risk';
import type {DecisionRun} from '../decision/record';
import type {Feed,Settings} from '../model';
import {ticketEntry} from '../execution';
import {fillPrice,type Exchange} from '../quant/fills';
import {tradingCosts} from '../trading-costs';
import {closedDaily} from '../money-flow/pack';
import {vnDateFromUnix as day} from '../quant/dates';
import {fingerprint,scanSnapshot} from '../decision/snapshot';
import {settingsKey} from '../desk/settings-key';
import {earliestSellSession,sellableShares,type AccountLot,type PendingCash} from './settlement';

export interface Reservation {id:string;symbol:string;sector:string;notional:number;cash:number;risk:number}
export interface AccountSnapshot {
 maxInvestedVnd?:number;peakNav?:number|null;drawdownAlertPct?:number;
 asOf:string;settledCash:number;pendingCash:PendingCash[];reservations:Reservation[];lots:AccountLot[];
 grossPct:number;sectorPct:number;symbolPct:number;totalRiskPct:number;symbolRiskPct:number;
 boards:Record<string,Exchange>;sectors:Record<string,string>;
}
const finite=(n:number,min=0)=>typeof n==='number'&&Number.isFinite(n)&&n>=min;
const positive=(n:number)=>finite(n)&&n>0;
function validate(a:AccountSnapshot){
 if(!a||typeof a.asOf!=='string'||!finite(a.settledCash)||!Array.isArray(a.pendingCash)||!Array.isArray(a.reservations)||!Array.isArray(a.lots)||
  !a.boards||!a.sectors||![a.grossPct,a.sectorPct,a.symbolPct,a.totalRiskPct,a.symbolRiskPct].every(n=>finite(n)&&n<=100))
  throw Error('Cần tài khoản, số dư và hạn mức xác nhận (0–100%).');
 if(a.maxInvestedVnd!==undefined&&(!positive(a.maxInvestedVnd)||!Number.isSafeInteger(a.maxInvestedVnd)))throw Error('Trần vốn không hợp lệ.');
 const ids=new Set<string>();
 for(const r of [...a.pendingCash,...a.lots,...a.reservations]){
  if(!r?.id||ids.has(r.id))throw Error('ID lô/tiền/lệnh chờ thiếu hoặc trùng.');ids.add(r.id);
 }
 for(const p of a.pendingCash)if(!finite(p.amount)||!(p.availableOn===null||typeof p.availableOn==='string'))throw Error('Tiền chờ về không hợp lệ.');
 for(const p of a.lots)if(!p.symbol||!p.sector||a.sectors[p.symbol]!==p.sector||!positive(p.shares)||!Number.isInteger(p.shares)||!positive(p.entry)||!positive(p.mark)||
  !positive(p.originalStop)||p.originalStop>=p.entry||!positive(p.stop)||!finite(p.confirmedSellable)||!Number.isInteger(p.confirmedSellable)||
  p.confirmedSellable>p.shares||typeof p.boughtOn!=='string'||p.boughtOn>a.asOf)throw Error('Lô đang giữ không hợp lệ: '+p.symbol);
 for(const r of a.reservations)if(!r.symbol||!r.sector||a.sectors[r.symbol]!==r.sector||!positive(r.notional)||!finite(r.cash)||r.cash<r.notional||!finite(r.risk))throw Error('Lệnh giữ chỗ không hợp lệ.');
 if(a.reservations.reduce((n,r)=>n+r.cash,0)>a.settledCash)throw Error('Tiền giữ chỗ vượt tiền đã thanh toán.');
}
const sum=(xs:number[])=>xs.reduce((n,x)=>n+x,0);
const add=(m:Map<string,number>,key:string,value:number)=>m.set(key,(m.get(key)??0)+value);
export function allocateDecisionRun(run:DecisionRun,account:AccountSnapshot,feeds:Record<string,Feed>,settings:Settings,alphaAccountSlots83=false){
 validate(account);
 if(run.snapshot.mode!=='live'||!run.snapshot.asOf||account.asOf!==run.snapshot.asOf||run.snapshot.cutoffICT==null||
  run.observedAt<Date.parse(run.snapshot.cutoffICT)||!feeds.VNINDEX||feeds.VNINDEX.sessionDate!==account.asOf||feeds.VNINDEX.priceBasis!=='INDEX_RAW')
  throw Error('Cần snapshot giá thật sau chốt phiên và tài khoản cùng phiên.');
 if(settingsKey(settings)!==run.snapshot.settingsKey||scanSnapshot(feeds,run.snapshot.scope,settings,'live',run.observedAt).sourceVersions.prices!==run.snapshot.sourceVersions.prices)
  throw Error('Giá hoặc cấu hình đã đổi; cần revision mới.');
 const calendar=closedDaily(feeds.VNINDEX.candles,Math.min(run.observedAt,feeds.VNINDEX.fetchedAt)).map(b=>day(b.time));
 if(calendar.at(-1)!==account.asOf)throw Error('Thiếu lịch phiên VNINDEX đã đóng.');
 const {slip,buyFeeRate,sellFeeRate}=tradingCosts(settings);
 const pending=sum(account.pendingCash.map(x=>x.amount)),reserved=sum(account.reservations.map(x=>x.cash));
 const held=sum(account.lots.map(x=>x.mark*x.shares));
 const nav=account.settledCash+pending+held;
 let cash=account.settledCash-reserved,gross=held+sum(account.reservations.map(x=>x.notional)),risk=0;
 const bySector=new Map<string,number>(),bySymbol=new Map<string,number>(),riskBySymbol=new Map<string,number>();
 const holds=account.lots.map(l=>{
  const board=account.boards[l.symbol];
  if(!['HOSE','HNX','UPCOM'].includes(board))throw Error('Thiếu sàn xác nhận cho lô '+l.symbol);
  const loss=Math.max(0,l.mark*(1+buyFeeRate)-fillPrice(Math.min(l.stop,l.mark),'SELL',slip,board)*(1-sellFeeRate))*l.shares;
  risk+=loss;add(bySector,l.sector,l.mark*l.shares);add(bySymbol,l.symbol,l.mark*l.shares);add(riskBySymbol,l.symbol,loss);
  return {...l,loss,sellable:sellableShares(l,calendar,account.asOf),earliestSellOn:earliestSellSession(l.boughtOn,calendar),
   review:run.records.find(r=>r.symbol===l.symbol)?.heldContext??null};
 });
 for(const r of account.reservations){add(bySector,r.sector,r.notional);add(bySymbol,r.symbol,r.notional);add(riskBySymbol,r.symbol,r.risk);risk+=r.risk;}
 const ceiling=Math.min(nav*account.grossPct/100,account.maxInvestedVnd??Infinity);
 const drawdown=drawdownAlert(nav,account.peakNav,account.drawdownAlertPct);
 // Kịch bản so sánh phải được yêu cầu rõ. Không đổi kết quả phân bổ cũ.
 const occupied=new Map([...account.lots,...account.reservations].map(l=>[l.symbol,l.sector]));
 const sectorSize=(sector:string)=>[...occupied.values()].filter(v=>v===sector).length;
 const rows=[...run.records].sort((a,b)=>Number(b.finalStatus==='READY')-Number(a.finalStatus==='READY')||
   Number(b.finalStatus==='PROBE')-Number(a.finalStatus==='PROBE')||a.symbol.localeCompare(b.symbol)).map(r=>{
  const base={symbol:r.symbol,decisionId:r.id,finalStatus:r.finalStatus,requestedShares:r.finalTicket?.shares??0,allocatedShares:0,cashReserved:0,grossReserved:0,riskReserved:0};
  const no=(reason:string)=>({...base,reason});
  if(!['READY','PROBE'].includes(r.finalStatus))return no('Không có quyền cấp vé T+.');
  if(account.lots.some(l=>l.mark<=l.stop))return no('Có lô giữ đã xuyên SL chưa xử lý; không cấp mới trong mô phỏng.');
  const t=r.finalTicket,zone=ticketEntry(t),board=account.boards[r.symbol],sector=account.sectors[r.symbol],f=feeds[r.symbol];
  if(!t||!zone||!positive(t.shares)||t.shares<100||t.validUntilSession&&t.validUntilSession<=account.asOf)return no('Thiếu ticket hợp lệ hoặc đã hết hạn.');
  if(!['HOSE','HNX','UPCOM'].includes(board)||!sector||t.pricing&&t.pricing.rules.board!==board)return no('Thiếu sàn/ngành xác nhận hoặc sàn khác ticket.');
  if(alphaAccountSlots83){
   if(occupied.size>8||[...occupied.values()].some(v=>sectorSize(v)>3))return no('Danh mục đã vượt trần 8/3.');
   if(!occupied.has(r.symbol)&&occupied.size>=8)return no('Đủ 8 mã.');
   if(!occupied.has(r.symbol)&&sectorSize(sector)>=3)return no('Ngành đủ 3 mã.');
  }
  const raw=f?.activity?.rows.filter(x=>x.date===account.asOf)??[];
  // A raw, aligned observed close is required; adjusted historical series alone
  // cannot prove executable prices after a corporate action.
  const observedRaw=raw.length===1&&f.activity?.source==='VNDirect stock_prices'&&f.activity.fetchedAt>0&&f.activity.fetchedAt<=run.observedAt?raw[0].rawCloseVnd:null;
  const bar=f?.candles.at(-1);
  const quote=f?.priceBasis==='RAW_OHLC'?bar?.close:observedRaw;
  if(!f||f.unit!=='VND'||f.sessionDate!==account.asOf||f.fetchedAt>run.observedAt||
   !bar||day(bar.time)!==account.asOf||bar.volume<=0||closedDaily(f.candles,f.fetchedAt).length!==f.candles.length||
   !quote||quote!==bar.close||quote!==r.price||!['RAW_OHLC','ADJUSTED_OHLC'].includes(f.priceBasis??'')||
   !/^(?:VNDirect|VPS)$/.test(f.source)||f.jumps?.includes(account.asOf))return no('Chưa xác minh giá giao dịch gốc / quyền / phiên / thanh khoản.');
  if(!(quote>=zone.low&&quote<=zone.high))return no('Giá phiên không còn trong vùng ticket.');
  // Reserve at the highest valid price, net of fees and slippage; never
  // multiply by exposure again. A real fill must re-check the actual price.
  const fill=fillPrice(zone.high,'BUY',slip,board),unitCash=fill*(1+buyFeeRate);
  const stop=Math.min(t.sl,t.gapRisk?.stressPrice??t.sl),exit=fillPrice(stop,'SELL',slip,board)*(1-sellFeeRate);
  const unitRisk=unitCash-exit;
  if(!positive(fill)||!positive(unitRisk)||!positive(stop)||stop>=zone.low)return no('Không xác định được rủi ro thực thi.');
  const limits=[
   ['Vé gốc',t.shares],['Tiền khả dụng',cash/unitCash],
   ['Trần gross',(ceiling-gross)/fill],
   ['Trần mã',(nav*account.symbolPct/100-(bySymbol.get(r.symbol)??0))/fill],
   ['Trần ngành',(nav*account.sectorPct/100-(bySector.get(sector)??0))/fill],
   ['Rủi ro danh mục',(nav*account.totalRiskPct/100-risk)/unitRisk],
   ['Rủi ro mã',(nav*account.symbolRiskPct/100-(riskBySymbol.get(r.symbol)??0))/unitRisk]
  ] as const;
  const qty=Math.max(0,Math.floor(Math.min(...limits.map(x=>x[1]))/100)*100);
  if(qty<100)return no('Không đủ một lô: '+limits.filter(x=>x[1]<100).map(x=>x[0]).join(', '));
  const cashReserved=qty*unitCash,grossReserved=qty*fill,riskReserved=qty*unitRisk;
  occupied.set(r.symbol,sector);
  cash-=cashReserved;gross+=grossReserved;risk+=riskReserved;
  add(bySymbol,r.symbol,grossReserved);add(bySector,sector,grossReserved);add(riskBySymbol,r.symbol,riskReserved);
  return {...base,allocatedShares:qty,cashReserved,grossReserved,riskReserved,reason:qty<t.shares?'Giới hạn bởi ngân sách chung.':'Đủ ngân sách theo ảnh tài khoản.'};
 });
 return {schema:1,kind:'ACCOUNT_RESEARCH' as const,accountSnapshotId:fingerprint(account),parentRevision:run.id,asOf:account.asOf,
  nav,ceiling,drawdown,pendingCash:pending,previousReserved:reserved,availableCash:cash,gross,risk,holds,rows,
  warning:'Chỉ mô phỏng cấp vốn. Không tự gửi lệnh, không dùng tiền chờ về, không tự bán để tạo room.'};
}
