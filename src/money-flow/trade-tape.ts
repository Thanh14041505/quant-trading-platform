import {vnDateFromUnix} from '../quant/dates';
import type {Feed} from '../model';

type Side='BUY'|'SELL';
export interface MatchedTrade {id:string; at:string; price:number; quantity:number; side:Side|null}
export interface TradeTape {version:1; symbol:string; source:string; trades:MatchedTrade[]}
export const MAX_TAPE_BYTES=12*1024*1024;
function validTradeTime(value:string){
  const iso=/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
  if(!iso.test(value)||!Number.isFinite(Date.parse(value)))return false;
  const date=value.slice(0,10),midnight=new Date(date+'T00:00:00Z');
  return Number.isFinite(midnight.getTime())&&midnight.toISOString().slice(0,10)===date;
}

export function parseTradeTape(raw:unknown):TradeTape {
  if(!raw||typeof raw!=='object')throw Error('Tệp cần là JSON chứa một danh sách trades.');
  const t=raw as Partial<TradeTape>;
  if(t.version!==1||typeof t.symbol!=='string'||!/^[A-Z][A-Z0-9]{1,7}$/.test(t.symbol)||typeof t.source!=='string'||!t.source.trim()||t.source.length>120
    ||!Array.isArray(t.trades)||t.trades.length<1||t.trades.length>100000)throw Error('Cần version 1, mã in hoa, nguồn và từ 1 đến 100.000 giao dịch khớp lệnh.');
  const unique=new Map<string,MatchedTrade>();
  for(const trade of t.trades){
    if(!trade||typeof trade.id!=='string'||!trade.id||trade.id.length>128||typeof trade.at!=='string'
      ||!validTradeTime(trade.at)
      ||typeof trade.price!=='number'||!Number.isFinite(trade.price)||trade.price<=0||trade.price>1e8
      ||!Number.isSafeInteger(trade.quantity)||trade.quantity<=0||trade.quantity>1e9
      ||!['BUY','SELL',null,undefined].includes(trade.side))throw Error('Giao dịch cần id, thời gian ISO có múi giờ, giá VNĐ, khối lượng cổ phiếu và side BUY/SELL hoặc null.');
    const at=new Date(trade.at).toISOString();
    const key=`${vnDateFromUnix(Date.parse(at)/1000)}|${trade.id}`;
    const entry={id:trade.id,at,price:trade.price,quantity:trade.quantity,side:trade.side??null};
    const old=unique.get(key);
    if(old&&(old.at!==at||old.price!==entry.price||old.quantity!==entry.quantity||old.side!==entry.side))throw Error(`ID giao dịch trùng nhưng dữ liệu xung đột: ${entry.id}.`);
    unique.set(key,entry);
  }
  return {version:1,symbol:t.symbol,source:t.source.trim(),trades:[...unique.values()].sort((a,b)=>a.at.localeCompare(b.at))};
}

type FlowTotals={buy:number;sell:number;unknown:number;turnover:number};
const bucket=():FlowTotals=>({buy:0,sell:0,unknown:0,turnover:0});
const size=(b:FlowTotals)=>b.buy+b.sell+b.unknown;
function accumulate(b:FlowTotals,t:MatchedTrade){
  b[t.side==='BUY'?'buy':t.side==='SELL'?'sell':'unknown']+=t.quantity;
  b.turnover+=t.price*t.quantity;
}

export function tradeTapeSessions(t:TradeTape){return [...new Set(t.trades.map(row=>vnDateFromUnix(Date.parse(row.at)/1000)))];}
export function summarizeTape(t:TradeTape,session:string){
  const totals=bucket(), byMinute=new Map<string,FlowTotals>(), byPrice=new Map<number,FlowTotals>();
  const trades=t.trades.filter(row=>vnDateFromUnix(Date.parse(row.at)/1000)===session);
  for(const trade of trades){
    const minute=trade.at.slice(0,16), m=byMinute.get(minute)??bucket(), p=byPrice.get(trade.price)??bucket();
    accumulate(totals,trade);accumulate(m,trade);accumulate(p,trade);
    byMinute.set(minute,m);byPrice.set(trade.price,p);
  }
  const quantity=size(totals),coverage=quantity?(totals.buy+totals.sell)/quantity:null;
  let cvd=0,known=0,runningValue=0,runningQuantity=0;
  const minutes=[...byMinute].map(([minute,b])=>{
    cvd+=b.buy-b.sell;known+=b.buy+b.sell;runningValue+=b.turnover;runningQuantity+=size(b);
    return {minute,...b,cvd:known?cvd:null,vwap:runningValue/runningQuantity};
  });
  const levels=[...byPrice].sort((a,b)=>size(b[1])-size(a[1])||b[0]-a[0]).map(([price,b])=>({price,...b,quantity:size(b)}));
  return {qty:quantity,tradeCount:trades.length,coverage,buy:totals.buy,sell:totals.sell,unknown:totals.unknown,
    vwap:quantity?totals.turnover/quantity:null,cvd:known?cvd:null,minutes,levels};
}

export function sessionMatchedAverage(feed:Feed|undefined){
  const activity=feed?.activity;
  if(activity?.source!=='VNDirect stock_prices'||!feed)return null;
  const rows=activity.rows.filter(row=>row.date===feed.sessionDate);
  if(rows.length!==1)return null;
  const {matchedVolume:volume,matchedValue:value}=rows[0];
  return volume!=null&&value!=null&&Number.isFinite(volume)&&Number.isFinite(value)&&volume>0&&value>0
    ?{price:value/volume,volume,session:feed.sessionDate,source:activity.source}:null;
}

export const TAPE_EXAMPLE:TradeTape={version:1,symbol:'VCB',source:'DEMO · Giao dịch mô phỏng',trades:[
  {id:'1',at:'2025-07-28T02:16:01Z',price:70100,quantity:2000,side:'BUY'},
  {id:'2',at:'2025-07-28T02:17:14Z',price:70000,quantity:1000,side:'SELL'},
  {id:'3',at:'2025-07-28T02:17:45Z',price:70000,quantity:400,side:null},
  {id:'4',at:'2025-07-28T02:18:07Z',price:70200,quantity:1400,side:'BUY'},
]};
