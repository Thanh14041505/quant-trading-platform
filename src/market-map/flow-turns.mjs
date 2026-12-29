import {sessionClose} from '../session-clock.mjs';
import {vnDateFromUnix} from '../quant/dates.ts';
import {closedDaily} from '../money-flow/pack.ts';
import {cmf} from './engine.mjs';
import {darvasAt} from '../structure/boxes.mjs';

export const labels={earlyUp:'Mới cải thiện',strong:'Vừa xác nhận mạnh',earlyDown:'Mới suy yếu',weak:'Vừa xác nhận yếu'};
const date=b=>vnDateFromUnix(b.time);
const validTime=b=>b&&Number.isFinite(b.time)&&b.time>0&&b.time<=8640000000000;
const valid=b=>validTime(b)&&[b.open,b.high,b.low,b.close,b.volume].every(Number.isFinite)&&b.low>0&&b.low<=Math.min(b.open,b.close)&&b.high>=Math.max(b.open,b.close)&&b.volume>=0;
export function validTurnSeries(bars){
 return bars.every((bar,i)=>valid(bar)&&(i===0||date(bar)>date(bars[i-1])));
}
export function closedFeed(feed){
 if(!Array.isArray(feed?.candles)||!feed.candles.length||!Number.isFinite(feed.fetchedAt)||feed.fetchedAt<=0||feed.fetchedAt>8640000000000000-25200000)return [];
 const latest=feed.candles.at(-1);
 if(!valid(latest)||date(latest)>vnDateFromUnix(feed.fetchedAt/1000))return [];
 return closedDaily(feed.candles,feed.fetchedAt);
}
export function measures(c,b,i){
 const w=c.slice(i-19,i+1),flow=cmf(w),typ=b=>(b.high+b.low+b.close)/3;
 let up=0,down=0;
 for(let j=i-13;j<=i;j++){
  const price=typ(c[j]),before=typ(c[j-1]),money=price*c[j].volume;
  if(price>before)up+=money;
  if(price<before)down+=money;
 }
 return {flow,mfi:up+down>0?100*up/(up+down):null,rs:100*((c[i].close/c[i-20].close)/(b[i].close/b[i-20].close)-1)};
}
export function turnState(prev,now){
 if(![...Object.values(prev),...Object.values(now)].every(Number.isFinite))return null;
 const delta={flow:now.flow-prev.flow,mfi:now.mfi-prev.mfi,rs:now.rs-prev.rs};
 const direction=sign=>sign*delta.flow>=.01&&(sign*delta.mfi>=1||sign*delta.rs>=.1);
 if(direction(1)&&!(now.flow>0&&now.rs>0&&now.mfi>=50))return 'earlyUp';
 if(direction(-1)&&!(now.flow<0&&now.rs<0&&now.mfi<=50))return 'earlyDown';
 if(now.flow>0&&now.rs>0&&now.mfi>=50)return 'strong';
 if(now.flow<0&&now.rs<0&&now.mfi<=50)return 'weak';
 return 'neutral';
}
export function turnBoard(feeds,symbols,{demo=false,now=Date.now()}={}){
 const rows=[],universe=[...new Set(symbols)].filter(s=>!['VN30','VNINDEX'].includes(s));
 const fail=reason=>({rows,universe,day:null,prevDay:null,reason});
 const base=feeds.VNINDEX;
 if(!base?.candles?.length||(!demo&&/demo/i.test(base.source)))return fail('Thiếu VNINDEX cùng nguồn dữ liệu.');
 const benchmark=closedFeed(base).slice(-90);
 if(benchmark.length<23||!validTurnSeries(benchmark))return fail('VNINDEX cần ít nhất 23 phiên đóng liên tiếp, đúng thứ tự.');
 const dates=benchmark.map(date),day=dates.at(-1),prevDay=dates.at(-2),days=new Set(dates),required=dates.slice(-23);
 const lag=(Date.parse(new Date(now+7*3600000).toISOString().slice(0,10))-Date.parse(day))/864e5;
 if(lag<0||(!demo&&lag>10))return fail('VNINDEX chưa cập nhật hoặc ngày dữ liệu không hợp lệ.');
 for(const s of universe){
  const f=feeds[s];if(!f?.candles?.length||(!demo&&/demo/i.test(f.source)))continue;
  const recent=closedFeed(f).slice(-95);
  if(!validTurnSeries(recent))continue;
  if(recent.some(b=>b.volume>0&&date(b)>=required[0]&&!days.has(date(b))))return {...fail('Lịch VNINDEX thiếu phiên có giao dịch ở mã trong danh sách. Tải lại VNINDEX.'),rows:[]};
  const c=recent.slice(-23);
  if(c.length!==23||c.some((b,i)=>date(b)!==required[i])||c.at(-1).volume===0||c.at(-2).volume===0)continue;
  const bench=benchmark.slice(-23);
  const [older,prior,current]=[20,21,22].map(i=>measures(c,bench,i));
  const previous=turnState(older,prior),state=turnState(prior,current);
  if(!state||!previous)continue;
  const event=previous!==state&&state!=='neutral'?state:null;
  const priorBars=recent.slice(0,-1),box=darvasAt(priorBars,60),w=priorBars.slice(-20),close=c.at(-1).close;
  const low=box?.low??Math.min(...w.map(b=>b.low)),high=box?.high??Math.max(...w.map(b=>b.high));
  rows.push({symbol:s,day,prevDay,previous,state,event,prior,current,close,low,high,structure:box?'Hộp Darvas':'Biên 20 phiên trước',fromLow:100*(close/low-1),fromHigh:100*(close/high-1),source:f.source});
 }
 return {day,prevDay,rows,universe,reason:null,benchmark:{source:base.source,close:benchmark.at(-1).close}};
}
export function sectorsFor(board,membership){
 const groups=new Map(),bySymbol=new Map(board.rows.map(r=>[r.symbol,r]));
 for(const s of board.universe){
  const {id,name}=membership[s]||{id:'__unknown',name:'Chưa phân ngành'};
  const g=groups.get(id)||{id,name,total:0,n:0,up:0,down:0,priorUp:0,priorDown:0,events:0};groups.set(id,g);g.total++;
  const r=bySymbol.get(s);if(!r)continue;
  g.n++;if(r.event)g.events++;
  for(const [state,u,d] of [[r.state,'up','down'],[r.previous,'priorUp','priorDown']]){
   if(state==='earlyUp'||state==='strong')g[u]++;
   if(state==='earlyDown'||state==='weak')g[d]++;
  }
 }
 return [...groups.values()].map(g=>({...g,change:g.id!=='__unknown'&&g.n>=3&&g.n>=.7*g.total?100*(g.up-g.down-g.priorUp+g.priorDown)/g.n:null})).sort((a,b)=>(Math.abs(b.change??0)-Math.abs(a.change??0))||b.events-a.events);
}
export function realized(event,stock,benchmark,horizon){
 if(!stock||!benchmark||/demo/i.test(stock.source)||/demo/i.test(benchmark.source)||!Number.isSafeInteger(horizon)||horizon<1)return null;
 const knownAfter=sessionClose(event.day);
 if(!Number.isFinite(knownAfter)||!Number.isFinite(event.observedAt)||event.observedAt<knownAfter||!Number.isFinite(event.close)||event.close<=0)return null;
 const hasOrigin=b=>validTime(b)&&date(b)===event.day;
 const bars=closedFeed(stock),base=closedFeed(benchmark),start=base.findIndex(hasOrigin);
 if(start<0||start+horizon>=base.length)return null;
 const anchor=event.benchmark;
 if(anchor&&(anchor.source!==benchmark.source||!Number.isFinite(anchor.close)||anchor.close<=0||Math.abs(base[start].close/anchor.close-1)>1e-6))return null;
 const idx=bars.findIndex(hasOrigin);
 if(idx<0||idx+horizon>=bars.length||event.source!==stock.source||Math.abs(bars[idx].close/event.close-1)>1e-6)return null;
 const stockWindow=bars.slice(idx,idx+1+horizon),marketWindow=base.slice(start,start+1+horizon);
 if(!validTurnSeries(stockWindow)||!validTurnSeries(marketWindow)||stockWindow.some((b,i)=>date(b)!==date(marketWindow[i])))return null;
 const w=stockWindow.slice(1);
 if(w[0].volume<=0||w.at(-1).volume<=0||event.observedAt>=Date.parse(date(w[0])+'T09:00:00+07:00'))return null;
 const entry=w[0].open;
 const traded=w.filter(b=>b.volume>0);
 return {entry,ret:100*(w.at(-1).close/entry-1),high:100*(Math.max(...traded.map(b=>b.high))/entry-1),low:100*(Math.min(...traded.map(b=>b.low))/entry-1)};
}
