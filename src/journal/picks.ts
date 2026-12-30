import {sessionClose} from '../session-clock.mjs';
/**
 * P0.1: kết quả gợi ý theo nguồn.
 *
 * Vì sao không tạo sổ thứ ba: Scanner đọc từ Sổ theo dõi (revision quyết định), vé đọc từ Sổ Forward.
 * Các nguồn bổ sung và rổ đối chứng cùng dùng khoá
 * JOURNAL đã khai sẵn cho Sổ theo dõi. Bản ghi đầu tiên được giữ, không bao giờ ghi đè.
 */
import {fillPrice,lockedSide,type Exchange} from '../quant/fills';
import {transferBoard} from '../quant/hnx-transfer';
import type {Feed} from '../model';
import type {Candle} from '../quant/types';
import {detectRegime} from '../quant/regime';
import {sessionIndex,vnDateFromUnix} from '../quant/dates';
import {tradingCosts,type TransactionCosts} from '../trading-costs';
import {appendFirstBatch,appendRecords,loadRecords} from '../desk/storage';
import {JOURNAL} from './journal';

export const PICK_SOURCES={SCANNER:'Scanner (Có thể mua / Thăm dò)',FORWARD:'Vé đã phát (Forward)',
  PREVIEW:'Nên xem trước',FAMILY:'Family Lab',LONG:'Rổ dài hạn',COHORT:'Toàn rổ chốt',PASS:'Được mua lúc chốt',NEAR:'Chờ giá / tín hiệu',REJECT:'Còn lại'} as const;
export type PickSource=keyof typeof PICK_SOURCES;
export type StoredSource='PREVIEW'|'FAMILY'|'LONG'|'COHORT';
export const PICK_HORIZONS=[3,5,10,20,60,126,252,504] as const;

/** Ba định nghĩa trạng thái được lưu cùng nhau; bảng nhóm theo `gate` (cái đang làm cổng mua). */
export interface MarketState{gate:string;stance:string;series:string|null}
export interface Pick{id:string;source:StoredSource;symbol:string;session:string;observedAt:number;market:MarketState;costs:TransactionCosts;board?:Exchange;bucket?:'PASS'|'NEAR'|'REJECT'}

const closeOf=(session:string)=>sessionClose(session);
/** Chỉ tin feed thật, của đúng phiên, tải sau 15:00 (nến đã chốt). */
const closedFeed=(feed:Feed|undefined,session:string,now:number)=>!!feed&&feed.sessionDate===session&&
  feed.fetchedAt>=closeOf(session)&&feed.fetchedAt<=now&&!/demo/i.test(feed.source)&&sessionIndex(feed.candles,session)>=0;

export function buildPicks({source,symbols,session,now,feeds,demo,market,costs}:{
  source:StoredSource;symbols:readonly string[];session:string;now:number;feeds:Record<string,Feed>;demo:boolean;market:MarketState;costs:TransactionCosts;
}):Pick[]{
  // Chỉ ghi trong chính ngày của phiên: ghi bù về sau là đã biết kết quả (nhìn trước tương lai).
  if(demo||!session||session!==vnDateFromUnix(now/1000)||now<closeOf(session)||!closedFeed(feeds.VNINDEX,session,now))return [];
  const {buyFee,sellFee,sellTax,slippage}=costs;
  return [...new Set(symbols)].filter(symbol=>closedFeed(feeds[symbol],session,now)).map(symbol=>({
    id:[source,session,symbol].join('|'),source,symbol,session,observedAt:now,market,costs:{buyFee,sellFee,sellTax,slippage}}));
}

export const loadPicks=async()=>(await loadRecords<Pick>(JOURNAL)).filter(row=>row.source in PICK_SOURCES);

/**
 * Nên xem trước và Family Lab là danh sách xếp hạng: lượt đầu của phiên là bản chính, quét lại không nối thêm mã.
 * Rổ dài hạn nhận thêm mã vì dữ liệu cơ bản về dần trong lúc quét.
 */
export async function savePicks(picks:Pick[]):Promise<number>{
  if(!picks.length)return 0;
  const {source,session}=picks[0];
  if(source!=='COHORT'&&source!=='LONG'&&(await loadPicks()).some(row=>row.source===source&&row.session===session))return 0;
  const added=source==='COHORT'?await appendFirstBatch(JOURNAL,'COHORT|'+session+'|',picks):await appendRecords(JOURNAL,picks);
  if(added&&typeof window!=='undefined')window.dispatchEvent(new Event('quantlens.picks'));
  return added;
}

/** Đọc tệp JSON đã xuất; dòng hỏng thì từ chối cả tệp để không nhập nửa vời. */
export function parsePicks(raw:string):Pick[]{
  const rows=JSON.parse(raw) as Pick[];
  if(!Array.isArray(rows)||!rows.every(r=>r&&['PREVIEW','FAMILY','LONG','COHORT'].includes(r.source)&&
    (r.source!=='COHORT'||(['PASS','NEAR','REJECT'].includes(r.bucket!)&&['HOSE','HNX','UPCOM'].includes(r.board!)))&&typeof r.symbol==='string'&&
    /^\d{4}-\d{2}-\d{2}$/.test(r.session)&&r.id===[r.source,r.session,r.symbol].join('|')&&Number.isFinite(r.observedAt)&&
    typeof r.market?.gate==='string'&&[r.costs?.buyFee,r.costs?.sellFee,r.costs?.sellTax,r.costs?.slippage].every(Number.isFinite)))
    throw Error('Tệp không đúng định dạng gợi ý theo nguồn.');
  return rows;
}

export interface SourceRow{source:PickSource;symbol:string;session:string;gate?:string;costs:TransactionCosts;board?:Exchange;bucket?:'PASS'|'NEAR'|'REJECT'}
export type PickOutcome={state:'PENDING'|'MISSING'|'NO_FILL'}|{state:'DONE';net:number;excess:number};

/**
 * Mua giá mở phiên sau, tính tới giá đóng phiên thứ h sau tín hiệu, trừ phí; không xét SL/TP.
 * VNINDEX đo cùng khoảng (mở phiên 1 → đóng phiên h). Không khớp phiên mua thì tách riêng.
 * Phiên bán không khớp thì bán ở phiên có khớp kế tiếp, giống "Nên xem trước".
 */
export function scorePick(row:SourceRow,feeds:Record<string,Feed>,h:number):PickOutcome{
  const index=feeds.VNINDEX?.candles??[],feed=feeds[row.symbol];
  const at=sessionIndex(index,row.session);
  if(h<3||at<0||!feed||/demo/i.test(feed.source))return {state:'MISSING'};
  // Nến hôm nay chưa chốt thì không được dùng.
  const closed=(bar:Candle)=>feeds.VNINDEX.fetchedAt>=closeOf(vnDateFromUnix(bar.time))&&feed.fetchedAt>=closeOf(vnDateFromUnix(bar.time));
  const barAt=(i:number)=>feed.candles[sessionIndex(feed.candles,vnDateFromUnix(index[i].time))];
  if(!index[at+h]||!closed(index[at+h]))return {state:'PENDING'};
  const entry=barAt(at+1);
  if(!entry)return {state:'MISSING'};
  const board=(i:number)=>transferBoard(row.symbol,vnDateFromUnix(index[i].time))??row.board;
  const locked=(bar:Candle,i:number,buy:boolean)=>!bar.volume||lockedSide(bar,barAt(i-1)?.close,board(i),buy?'BUY':'SELL');
  if(locked(entry,at+1,true))return {state:'NO_FILL'};
  let end=at+h,exit=barAt(end);
  while(exit&&locked(exit,end,false)){
    end++;
    if(!index[end]||!closed(index[end]))return {state:'PENDING'};
    exit=barAt(end);
  }
  if(!exit||!(entry.volume>0&&entry.open>0&&exit.volume>0&&exit.close>0&&index[at+1].open>0))return {state:'MISSING'};
  const {buyFactor,sellFactor,slip,buyFeeRate,sellFeeRate}=tradingCosts(row.costs);
  // Bản cũ thiếu sàn nên giữ cách tính liên tục. Nến điều chỉnh chỉ xấp xỉ bước giá và trần sàn.
  const debit=row.board?fillPrice(entry.open,'BUY',slip,board(at+1))*(1+buyFeeRate):entry.open*buyFactor;
  const credit=row.board?fillPrice(exit.close,'SELL',slip,board(end))*(1-sellFeeRate):exit.close*sellFactor;
  const net=(credit/debit-1)*100;
  return {state:'DONE',net,excess:net-(index[end].close/index[at+1].open-1)*100};
}

export function scoreSources(rows:readonly SourceRow[],feeds:Record<string,Feed>,h:number){
  const index=feeds.VNINDEX?.candles??[],gates=new Map<string,string>();
  // Sổ cũ không lưu trạng thái: tính lại chỉ từ VNINDEX tới phiên đó, không dùng dữ liệu sau.
  const gateOf=(session:string)=>{
    let gate=gates.get(session);
    if(gate===undefined){
      const at=sessionIndex(index,session);
      gates.set(session,gate=at<0?'UNKNOWN':detectRegime(index.slice(0,at+1)).regime);
    }
    return gate;
  };
  type Group={source:PickSource;gate:string|null;total:number;pending:number;missing:number;noFill:number;net:number[];excess:number[]};
  const groups=new Map<string,Group>(),seen=new Set<string>();
  for(const row of rows.flatMap(r=>r.source==='COHORT'&&r.bucket?[r,{...r,source:r.bucket}]:[r])){
    // Một mã chỉ tính một lần mỗi nguồn mỗi phiên, dù sổ gốc có nhiều dòng (đổi cấu hình rồi quét lại).
    const key=[row.source,row.session,row.symbol].join('|');
    if(seen.has(key))continue;
    seen.add(key);
    const result=scorePick(row,feeds,h),gate=row.gate??gateOf(row.session);
    for(const scope of [null,gate]){
      const id=row.source+'|'+(scope??'');
      const g=groups.get(id)??{source:row.source,gate:scope,total:0,pending:0,missing:0,noFill:0,net:[],excess:[]};
      groups.set(id,g);g.total++;
      if(result.state==='DONE'){g.net.push(result.net);g.excess.push(result.excess);}
      else if(result.state==='PENDING')g.pending++;
      else if(result.state==='NO_FILL')g.noFill++;
      else g.missing++;
    }
  }
  const mean=(v:number[])=>v.length?v.reduce((a,x)=>a+x,0)/v.length:null;
  const order=Object.keys(PICK_SOURCES);
  return [...groups.values()].map(({net,excess,...g})=>({...g,done:net.length,net:mean(net),excess:mean(excess),
    beat:excess.length?100*excess.filter(x=>x>0).length/excess.length:null}))
    .sort((a,b)=>order.indexOf(a.source)-order.indexOf(b.source)||(a.gate??'').localeCompare(b.gate??''));
}
