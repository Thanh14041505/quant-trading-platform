import {sameStrategy} from '../desk/settings-key';
import type {Analysis,Feed,Settings} from '../model';
import type {Observation} from '../desk/engine';
import {DESK_VERSION,settingsKey} from '../desk/engine';
import type {LedgerRun} from '../desk/engine';
import {closedDaily} from '../money-flow/pack';
import {sma} from '../quant/math';
import {vnDateFromUnix as day,sessionIndex} from '../quant/dates';

export const CHANGE_VERSION='CHANGE-1';
export interface ChangeRead {scoreVersion?:string;session:string;price:number;score:number|null;decision:string;action:string;reason:string;rule:string|null;ticketState:string;stop:number|null;cap:number|null;above20:boolean|null;above50:boolean|null;cmf:number|null;rvol:number|null;triggers:string[];tags:string[];state:string;issue:string}
export type Direction='POSITIVE'|'NEGATIVE'|'MIXED'|'NEUTRAL'|'DATA';
export interface StockChange {symbol:string;direction:Direction;priority:number;events:string[];before:ChangeRead|null;after:ChangeRead|null;returnPct:number|null;scoreDelta:number|null;value20:number;error?:string}
export interface ChangeReport {origin:'METRICS'|'RECONSTRUCTED'|'OBSERVED';from:string;to:string;rows:StockChange[];scope:number;at:number;complete:boolean}
export function compactChange(a:Analysis):ChangeRead {return {scoreVersion:a.strength?.version,session:a.feed.sessionDate,price:a.row.price,score:a.strength?.score===null?null:a.score,decision:a.decision,action:a.action,reason:a.reason,rule:a.primaryId,ticketState:a.ticket?.state??'NO_PLAN',stop:a.ticket?.sl??null,cap:a.ticket?.pricing?a.ticket.pricing.zone?.high??null:a.ticket?Math.min(a.ticket.high,a.ticket.maxBuyPrice):null,above20:a.technical.bands.D.ma20==null?null:a.row.price>a.technical.bands.D.ma20,above50:a.technical.bands.D.ma50==null?null:a.row.price>a.technical.bands.D.ma50,cmf:a.cmf,rvol:a.rvol,triggers:Object.entries(a.smartSnapshot?.reads.D??{}).filter(([,r])=>r.trigger).map(([id])=>id),tags:a.moneyFlow?.reads.D20.tags??[],state:a.accumulation.state,issue:a.row.status==='ERROR'||/INSUFFICIENT_HISTORY/.test(a.row.filterReason??'')?'DATA':a.row.filterReason??''};}
const valid=(n:number|null)=>n!=null&&Number.isFinite(n);
export function compareChange(symbol:string,before:ChangeRead|null,after:ChangeRead|null,value20=0,error?:string):StockChange {
 const empty:StockChange={symbol,before,after,value20,direction:'DATA',priority:0,events:[error??'Thiếu một trong hai phiên để so sánh'],returnPct:null,scoreDelta:null,...(error?{error}:{})};
 if(!before||!after||before.session>=after.session||before.issue==='DATA'||after.issue==='DATA'||![before.price,after.price].every(n=>Number.isFinite(n)&&n>0))return empty;
 let pos=false,neg=false,priority=0;const events:string[]=[];
 const add=(text:string,dir:'P'|'N'|'O',p:number)=>{events.push(text);pos||=dir==='P';neg||=dir==='N';priority=Math.max(priority,p);};
 const ready=(r:ChangeRead)=>['BUY_NOW','PROBE'].includes(r.decision);
 if(!ready(before)&&ready(after))add('Mới đạt điều kiện '+after.action,'P',5);
 if(ready(before)&&!ready(after))add('Quyền mở mua trước không còn: '+after.action,after.decision==='EXTENDED'?'O':'N',5);
 if(after.ticketState==='INVALIDATED'&&before.ticketState!=='INVALIDATED'||before.stop!=null&&before.price>before.stop&&after.price<=before.stop)add('Giá vi phạm SL của kế hoạch trước','N',5);
 if(after.decision==='EXTENDED'&&before.decision!=='EXTENDED')add('Đã chạy quá kế hoạch — không mua đuổi; chưa tự là suy yếu','O',3);
 for(const [name,key] of [['MA20','above20'],['MA50','above50']] as const){if(before[key]!=null&&after[key]!=null&&before[key]!==after[key])add((after[key]?'Lấy lại ':'Mất ')+name,after[key]?'P':'N',key==='above50'?4:3);}
 if(after.issue!==before.issue&&/LOW_LIQUIDITY|LOW_AVG_VOLUME|LOW_PRICE/.test(after.issue))add('Mất điều kiện giá / thanh khoản cơ bản; không xác định bên bán','N',3);
 if(after.triggers.some(id=>!before.triggers.includes(id)))add('Có trigger mới: '+after.triggers.filter(id=>!before.triggers.includes(id)).join(', '),'P',3);
 if(before.triggers.some(id=>!after.triggers.includes(id)))add('Trigger trước hết điều kiện; cần đọc nguyên nhân, không tự là phân phối','O',2);
 if(before.tags.includes('LEADING')&&after.tags.includes('WEAKENING'))add('Leading chuyển suy yếu','N',4);
 if(after.tags.includes('DISTRIBUTION')&&!before.tags.includes('DISTRIBUTION'))add('Mới có dấu hiệu phân phối theo proxy','N',4);
 if(after.tags.includes('ABSORPTION')&&!before.tags.includes('ABSORPTION'))add('Mới có dấu hiệu hấp thụ cung theo proxy','P',3);
 if(after.state==='BASE'&&before.state!=='BASE')add('Mới ghi nhận nền','P',2);
 if(valid(before.cmf)&&valid(after.cmf)&&before.cmf!<=0&&after.cmf!>0)add('CMF chuyển dương','P',2);
 if(valid(before.cmf)&&valid(after.cmf)&&before.cmf!>=0&&after.cmf!<0)add('CMF chuyển âm','N',2);
 const returnPct=(after.price/before.price-1)*100,scoreDelta=valid(before.score)&&valid(after.score)?after.score!-before.score!:null;
 if(after.rvol!=null&&after.rvol>=1.8&&(before.rvol??Infinity)<1.8)add('Volume vượt1.8× TB20 trước; chưa xác định cầu/cung','O',2);
 if(returnPct>=3)add('Giá tăng ít nhất3%','P',2);if(returnPct<=-3)add('Giá giảm ít nhất3%','N',2);
 if(scoreDelta!=null&&Math.abs(scoreDelta)>=10){const strength=before.scoreVersion==='STRENGTH-1'&&after.scoreVersion===before.scoreVersion,same=before.rule===after.rule&&!!after.rule;add(strength?`Sức mạnh ${before.score}→${after.score} · cùng STRENGTH-1, độc lập playbook`:`Điểm ${before.score}→${after.score}${same?' cùng playbook':' · khác/chưa có playbook; không coi là cùng thang đo'}`,strength||same?scoreDelta>0?'P':'N':'O',1);}
 if(!events.length)events.push('Chưa có thay đổi nổi bật theo các quy tắc đã định nghĩa');
 return {...empty,returnPct,scoreDelta,events,priority,direction:pos&&neg?'MIXED':pos?'POSITIVE':neg?'NEGATIVE':'NEUTRAL'};
}
export function sortChanges(rows:StockChange[]){return [...rows].sort((a,b)=>b.priority-a.priority||Math.abs(b.scoreDelta??0)-Math.abs(a.scoreDelta??0)||Math.abs(b.returnPct??0)-Math.abs(a.returnPct??0)||b.value20-a.value20||a.symbol.localeCompare(b.symbol));}
export function comparisonDates(feeds:Record<string,Feed>){const b=closedDaily(feeds.VNINDEX?.candles??[],feeds.VNINDEX?.fetchedAt);return b.length>=2?{from:day(b.at(-2)!.time),to:day(b.at(-1)!.time)}:null;}
export function priceStructureChanges(feeds:Record<string,Feed>,scope:string[],now=Date.now()):ChangeReport|null {
 const dates=comparisonDates(feeds);if(!dates)return null;
 const rows=scope.map(symbol=>{const f=feeds[symbol];if(!f)return compareChange(symbol,null,null,0,'Chưa tải được giá');if(/DEMO/i.test(f.source)!==/DEMO/i.test(feeds.VNINDEX?.source??''))return compareChange(symbol,null,null,0,'Không trộn nguồn Demo và giá thật');const c=closedDaily(f.candles,f.fetchedAt),closes=c.map(b=>b.close);
  const read=(date:string):ChangeRead|null=>{const i=sessionIndex(c,date);if(i<20)return null;const b=c[i],v=c.slice(i-20,i).reduce((a,b)=>a+b.volume,0)/20,ma20=sma(closes,20,i),ma50=sma(closes,50,i),window=c.slice(i-19,i+1),total=window.reduce((a,b)=>a+b.volume,0),cmf=total>0?window.reduce((a,b)=>a+(b.high>b.low?(2*b.close-b.low-b.high)/(b.high-b.low)*b.volume:0),0)/total:null;return {session:date,price:b.close,score:null,decision:'METRICS',action:'Quan sát giá/cấu trúc',reason:'Tính trực tiếp trên OHLCV đã chốt; chưa tái dựng quyết định Scanner.',rule:null,ticketState:'UNKNOWN',stop:null,cap:null,above20:ma20==null?null:b.close>ma20,above50:ma50==null?null:b.close>ma50,cmf,rvol:v>0?b.volume/v:null,triggers:[],tags:[],state:'UNKNOWN',issue:b.volume>0?'':'DATA'};};
  const to=sessionIndex(c,dates.to),value20=to>=19?c.slice(to-19,to+1).reduce((a,b)=>a+b.close*b.volume,0)/20:0;
  return compareChange(symbol,read(dates.from),read(dates.to),value20);
 });return {origin:'METRICS',...dates,rows:sortChanges(rows),scope:scope.length,at:now,complete:true};
}
/** Exact floating-point bits, two bounded32-bit streams; includes all bars without costly decimal strings. */
export function changeFeedFingerprint(f:Feed|undefined){if(!f)return 'missing';let h=2166136261,g=5381;const b=new ArrayBuffer(8),v=new DataView(b);for(const c of f.candles)for(const n of [c.time,c.open,c.high,c.low,c.close,c.volume]){v.setFloat64(0,n,true);const a=v.getUint32(0,true),z=v.getUint32(4,true);h=Math.imul(h^a,16777619);h=Math.imul(h^z,16777619);g=Math.imul(g,33)^a;g=Math.imul(g,33)^z;}return [f.source,f.sessionDate,f.candles.length,closedDaily(f.candles,f.fetchedAt).length,h>>>0,g>>>0].join(':');}
export function changesCacheKey(feeds:Record<string,Feed>,scope:string[],settings:Settings){return JSON.stringify([CHANGE_VERSION,DESK_VERSION,comparisonDates(feeds),settingsKey(settings),changeFeedFingerprint(feeds.VNINDEX),[...scope].sort().map(s=>[s,changeFeedFingerprint(feeds[s])])]);}
export function observedChanges(runs:LedgerRun[],mode:string,settings:Settings,scope:string[]):ChangeReport|null {
 const eligible=runs.filter(r=>r.version===DESK_VERSION&&r.mode===mode&&r.phase==='CLOSED'&&sameStrategy(r.settingsKey,settingsKey(settings))&&r.rows.every(x=>x.session===r.observedDate)).sort((a,b)=>b.observedAt-a.observedAt);
 const after=eligible[0],before=after&&eligible.find(r=>r.observedDate<after.observedDate);if(!after||!before)return null;
 const read=(o:Observation|undefined):ChangeRead|null=>o?{scoreVersion:'STRENGTH-1',session:o.session,price:o.price,score:o.scoreAvailable===false?null:o.score,decision:o.decision??'',action:o.action,reason:o.reason,rule:o.primaryRule??null,ticketState:o.ticketState??'UNKNOWN',stop:o.stop,cap:o.maxBuy,above20:null,above50:null,cmf:null,rvol:null,triggers:o.triggers,tags:o.flowTags??[],state:o.state,issue:o.issue==='DATA'?'DATA':''}:null;
 return {origin:'OBSERVED',from:before.observedDate,to:after.observedDate,scope:scope.length,at:after.observedAt,complete:true,rows:sortChanges(scope.map(symbol=>compareChange(symbol,read(before.rows.find(r=>r.symbol===symbol)),read(after.rows.find(r=>r.symbol===symbol)))))};
}
