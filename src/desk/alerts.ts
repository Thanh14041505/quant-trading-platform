import type {Analysis,Feed} from '../model';
import {watchZone,vnToday} from './engine';
export interface DeskAlert {id:string;symbol:string;kind:'ZONE'|'INVALID'|'CHASE'|'TARGET';message:string;observedAt:number;dataAt:number;session:string;expiresAt:number;ack:boolean;ticketKey:string}
export function alertSuggestions(analyses:Analysis[],quotes:Record<string,Feed>,now=Date.now(),previous:Record<string,Feed>={}):DeskAlert[]{
 const alerts:DeskAlert[]=[];for(const a of analyses){const f=quotes[a.row.symbol],old=previous[a.row.symbol],t=a.ticket;if(!f||!old||!t||old.sessionDate!==f.sessionDate||old.fetchedAt>=f.fetchedAt||old.fetchedAt<a.feed.fetchedAt||f.sessionDate!==vnToday(now)||f.fetchedAt<a.feed.fetchedAt||!f.candles.length)continue;const p=f.candles.at(-1)!.close;if(!old.candles.length||watchZone(old.candles.at(-1)!.close,t)===watchZone(p,t))continue;
 const kind:DeskAlert['kind']|null=p<=t.sl?'INVALID':t.state==='TARGET_PASSED'||p>=t.tp1?'TARGET':t.pricing&&!t.pricing.zone?null:p>t.maxBuyPrice?'CHASE':p>=(t.pricing?.zone?.low??t.low)&&p<=t.high&&t.state!=='INVALIDATED'?'ZONE':null;if(!kind)continue;
 const ticketKey=JSON.stringify([t.low,t.high,t.sl,t.tp1,t.maxBuyPrice]),id=JSON.stringify([a.row.symbol,f.sessionDate,kind,ticketKey]);
 alerts.push({id,symbol:a.row.symbol,kind,ticketKey,message:watchZone(p,t)+(kind==='ZONE'?' · chạm vùng chưa là xác nhận mua.':''),observedAt:now,dataAt:f.fetchedAt,session:f.sessionDate,expiresAt:Date.parse(vnToday(now)+'T23:59:59+07:00'),ack:false});
 }return alerts;
}
export function mergeAlerts(old:DeskAlert[],incoming:DeskAlert[],now=Date.now()):DeskAlert[]{const map=new Map(old.map(a=>[a.id,a]));for(const a of incoming)if(!map.has(a.id))map.set(a.id,a);return [...map.values()].filter(a=>a.expiresAt>now-30*86400000).sort((a,b)=>b.observedAt-a.observedAt).slice(0,2000);}
export function alertActive(alert:DeskAlert,analyses:Analysis[],now=Date.now()){const t=analyses.find(a=>a.row.symbol===alert.symbol)?.ticket;return !alert.ack&&alert.expiresAt>now&&!!t&&JSON.stringify([t.low,t.high,t.sl,t.tp1,t.maxBuyPrice])===alert.ticketKey;}
