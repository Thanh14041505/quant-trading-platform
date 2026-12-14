import {presetPair,groupBreadth} from './presets.mjs';
import {mapResearchPair,researchBreadth,RESEARCH_FILTER_VERSION} from './research-filters.mjs';
import {closedDaily} from '../money-flow/pack.ts';
import {supplyDirection} from './direction.mjs';
import {bandRead} from '../technical.ts';
import {today} from '../hold/catalog.mjs';

const date=t=>new Date((t+7*3600)*1000).toISOString().slice(0,10);
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const avg=(c,n,key='close')=>c.length>=n?mean(c.slice(-n).map(b=>b[key])):null;
export const MAP_STATES={LEADING:'Dẫn dắt',IMPROVING:'Đang cải thiện',WEAKENING:'Đang suy yếu',LAGGING:'Yếu tương đối'};
export function quadrant(x,y){return !Number.isFinite(x)||!Number.isFinite(y)?null:x>=0?(y>=0?'LEADING':'WEAKENING'):(y>=0?'IMPROVING':'LAGGING');}
export function supplyQuadrant(demand,stretch){if(!Number.isFinite(demand)||!Number.isFinite(stretch))return null;return Math.abs(demand)<.03||Math.abs(stretch)<.1?'TRANSITION':quadrant(demand,stretch);}
export function pearson(a,b){
 if(a.length!==b.length||a.length<3||![...a,...b].every(Number.isFinite))return null;
 const ma=mean(a),mb=mean(b);let cov=0,va=0,vb=0;
 for(let i=0;i<a.length;i++){const x=a[i]-ma,y=b[i]-mb;cov+=x*y;va+=x*x;vb+=y*y;}
 return va>0&&vb>0?Math.max(-1,Math.min(1,cov/Math.sqrt(va*vb))):null;
}
export function cmf(c,n=20){
 if(c.length<n)return null;let flow=0,volume=0;
 for(const b of c.slice(-n)){volume+=b.volume;flow+=(b.high>b.low?(2*b.close-b.high-b.low)/(b.high-b.low):0)*b.volume;}
 return volume>0?flow/volume:null;
}
export function supplyRead(c,at=c.length-1){
 if(at<20)return {demand:null,stretch:null};
 const window=c.slice(at-19,at+1),flow=cmf(window);let signed=0,total=0;
 for(let i=at-19;i<=at;i++){signed+=Math.sign(c[i].close-c[i-1].close)*c[i].volume;total+=c[i].volume;}
 const demand=flow!=null&&total>0 ? .6*flow+.4*signed/total : null;
 const tr=c.slice(at-13,at+1).map((b,k)=>Math.max(b.high-b.low,Math.abs(b.high-c[at-14+k].close),Math.abs(b.low-c[at-14+k].close))),atr=mean(tr),ma20=mean(window.map(b=>b.close));
 return {demand,stretch:atr>0?(c[at].close-ma20)/atr:null};
}
const validate=c=>Array.isArray(c)&&c.length>0&&c.every((b,i)=>[b.time,b.open,b.high,b.low,b.close,b.volume].every(Number.isFinite)&&b.low>0&&b.low<=Math.min(b.open,b.close)&&b.high>=Math.max(b.open,b.close)&&b.volume>=0&&(i===0||b.time>c[i-1].time&&date(b.time)!==date(c[i-1].time)));
function point(c,bm,horizon,shift=0){
 const at=c.length-1-shift,start=at-horizon;if(start<0)return null;
 const close=c[at].close,base=c[start].close,bench=bm.get(date(c[at].time)),benchBase=bm.get(date(c[start].time));
 if(!(bench>0&&benchBase>0))return null;
 const traded=c[at].volume>0,flow=traded?cmf(c.slice(0,at+1)):null,rs=(close/base/(bench/benchBase)-1)*100;
 const {demand,stretch}=supplyRead(c,at);
 return {time:c[at].time,date:date(c[at].time),traded,rs,flow,demand:traded?demand:null,stretch};
}
function covarianceBeta(returns,benchmark){
 const mb=mean(benchmark),mr=mean(returns),den=benchmark.reduce((s,v)=>s+(v-mb)**2,0);
 return den>0?returns.reduce((s,v,i)=>s+(v-mr)*(benchmark[i]-mb),0)/den:null;
}
function missingBenchmarkDate(stockDays,benchmark,first,last){
 for(const [day,bar] of stockDays){
  if(bar.volume>0&&day>=first&&day<=last&&!benchmark.has(day))return day;
 }
 return null;
}
// RS momentum and CMF describe different dimensions. A single conclusion for both screens.
export function sectorConclusion(s){
 const unknown=note=>({inflow:false,note});
 if(!s.ready||!(s.n>=3&&s.coverage>=70))return unknown(s.reason||'Cần ít nhất 3 mã và độ phủ 70% rổ ngành.');
 if(s.provisional)return unknown('Có nến chưa chốt phiên.');
 if(!Number.isFinite(s.flow)||!Number.isFinite(s.momentum)||!(s.flowN>=3&&100*s.flowN/s.members.length>=70))
  return unknown('Thiếu đà RS hoặc độ phủ CMF ngành.');
 if(s.momentum>0&&s.flow>0)return {inflow:true,note:'CMF và đà RS cùng dương.'};
 return unknown(s.flow<0?'CMF âm, có áp lực bán suy từ giá và khối lượng.':'CMF và đà RS chưa cùng dương.');
}

export function buildMarketMap(feeds,symbols,industryMap,{horizon=20,minMembers=3,allowDemo=false,asOf=today()}={}){
 if(![20,60,120].includes(horizon)||!Number.isInteger(minMembers)||minMembers<2||minMembers>10)throw Error('Cửa sổ / số mã tối thiểu không hợp lệ.');
 const universe=[...new Set(symbols)].filter(s=>!['VNINDEX','VN30'].includes(s));
 const groups=new Map();
 for(const symbol of universe){
  const industry=industryMap[symbol];
  if(!industry)continue;
  if(!groups.has(industry.id))groups.set(industry.id,{id:industry.id,name:industry.name,taxonomy:industry.taxonomy,members:[]});
  groups.get(industry.id).members.push(symbol);
 }
 const bmFeed=feeds.VNINDEX,bmCandles=bmFeed?.candles,errors=[],missing={};
 const base={researchVersion:RESEARCH_FILTER_VERSION,scope:universe.length,horizon,minMembers,mode:allowDemo?'demo':'live',benchmarkSource:bmFeed?.source};
 const noMap=(reason,asOf=null)=>({
  ...base,asOf,previousAsOf:null,trailSessions:[],stocks:[],errors:[reason],blockedReason:reason,unclassified:0,researchBreadth:researchBreadth([]),
  missing:Object.fromEntries(universe.map(symbol=>[symbol,reason])),
  sectors:[...groups.values()].map(g=>({...g,ready:false,rank:null,n:0,coverage:0,presetN:0,presetBreadth:groupBreadth([],g.members.length),researchBreadth:researchBreadth([]),trail:[],leaders:[],reason}))
 });
 if(!validate(bmCandles)||(!allowDemo&&/DEMO/i.test(bmFeed.source)))return noMap('Cần dữ liệu VNINDEX hợp lệ cùng lượt quét. Trong chế độ live, hãy tải VNINDEX từ nguồn giá.');
 const session=date(bmCandles.at(-1).time),lag=(Date.parse(asOf)-Date.parse(session))/86400000;
 if(lag<0||lag>10)return noMap('Phiên VNINDEX quá cũ hoặc ở tương lai. Hãy tải lại dữ liệu giá.',session);
 const benchmarkProvisional=Number.isFinite(bmFeed.fetchedAt)&&closedDaily([bmCandles.at(-1)],bmFeed.fetchedAt).length===0;
 const calendar=bmCandles.slice(-(horizon+26)).map(b=>date(b.time));
 if(calendar.length<horizon+11)return noMap(`Cần ít nhất ${horizon+11} phiên VNINDEX để so RS và đà 5 phiên.`,session);
 const previousAsOf=calendar.at(-2);
 const historyLength=Math.max(260,horizon+145);
 const bm=new Map(bmCandles.map(b=>[date(b.time),b.close])),required=calendar.slice(-(horizon+11)),stocks=[];
 const unavailable=(symbol,reason)=>{missing[symbol]=reason;errors.push(`${symbol}: ${reason}`);};
 for(const symbol of universe){
  const feed=feeds[symbol];
  if(!feed?.candles?.length){unavailable(symbol,allowDemo?'Mẫu DEMO chưa có nến ngày cho mã này. Để xem giá thật, thêm mã vào danh sách và quét ở T+ Scanner.':'Chưa tải được nến ngày. Hãy thử tải lại mã ở T+ Scanner.');continue;}
  if(!validate(feed.candles)){unavailable(symbol,'Chuỗi OHLCV không hợp lệ. Hãy kiểm tra hoặc tải lại nguồn giá.');continue;}
  if(!allowDemo&&/DEMO/i.test(feed.source)){unavailable(symbol,'Mã chỉ có dữ liệu DEMO. Hãy quét giá live để đối chiếu.');continue;}
  const all=feed.candles,byDate=new Map(all.map(b=>[date(b.time),b]));
  const gap=missingBenchmarkDate(byDate,bm,calendar[0],session);
  if(gap)return noMap(`Lịch VNINDEX thiếu phiên ${gap} có giao dịch của ${symbol}. Hãy tải lại VNINDEX.`,session);
  const stockSession=date(all.at(-1).time);
  if(stockSession!==session){unavailable(symbol,`Nến gần nhất ${stockSession}, còn thiếu phiên chung ${session} với VNINDEX. Hãy kiểm tra lại dữ liệu phiên.`);continue;}
  const missingDates=required.filter(d=>!byDate.has(d));
  if(missingDates.length){unavailable(symbol,`Thiếu ${missingDates.length}/${required.length} phiên chung với VNINDEX cho cửa sổ RS${horizon} (gần nhất ${missingDates.at(-1)}). Hãy tải lại hoặc thử cửa sổ RS ngắn hơn.`);continue;}
  // Retain real stock trades for its own MA/BB history. Only benchmark-dependent windows need the common calendar.
  const c=all.filter(b=>b.volume>0||bm.has(date(b.time))).slice(-historyLength),current=point(c,bm,horizon),prior=point(c,bm,horizon,5);
  if(!current||!prior){unavailable(symbol,`Chưa đủ lịch sử chung để tính RS${horizon} và đà 5 phiên.`);continue;}
  const history=[];for(let shift=6;shift>=0;shift--){const p=point(c,bm,horizon,shift),old=point(c,bm,horizon,shift+5);if(p)history.push({...p,momentum:old?p.rs-old.rs:null});}
  const trace=history.slice(-6);
  const band=bandRead(c),m20=avg(c,20),m50=avg(c,50),m200=avg(c,200),last=c.at(-1),avgVolume=avg(c,20,'volume'),value=mean(c.slice(-20).map(b=>b.close*b.volume)),momentum=current.rs-prior.rs;
  const accumulation=current.flow!=null&&current.flow>0&&band.squeeze&&m20!=null&&last.close>=m20*.98;
  const distribution=current.flow!=null&&current.flow<0&&m20!=null&&last.close<m20;
  const industry=industryMap[symbol]||null;
  const reason=!current.traded?'Chưa giao dịch trong phiên (khối lượng bằng 0). Chờ có giao dịch để đọc dòng tiền và phân nhóm.':accumulation?'CMF20 dương + BB nén + giá giữ quanh/trên MA20: ứng viên nền; cần breakout/retest để xác nhận.':distribution?'CMF20 âm và mất MA20: có áp lực bán theo OHLCV.':'Đọc RS, đà RS và CMF riêng; chưa đủ bằng chứng xác nhận gom/xả.';
  stocks.push({research:mapResearchPair(history,c,band),preset:presetPair(trace,c),provisional:benchmarkProvisional||Number.isFinite(feed.fetchedAt)&&closedDaily([last],feed.fetchedAt).length===0,id:symbol,symbol,name:symbol,industry,session,source:feed.source,price:last.close,rs:current.rs,momentum,flow:current.flow,demand:current.demand,stretch:current.stretch,supplyState:supplyQuadrant(current.demand,current.stretch),supplyDirection:supplyDirection({...current,trail:trace}),trail:trace,avgValue:value,rvol:avgVolume>0?last.volume/avgVolume:null,above20:m20!=null?last.close>m20:null,above50:m50!=null?last.close>m50:null,above200:m200!=null?last.close>m200:null,ma20:m20,ma50:m50,ma200:m200,accumulation,distribution,bbSqueeze:band.squeeze,bbPercentile:band.percentile,rotationState:current.traded?quadrant(current.rs,momentum):null,flowState:current.flow==null?null:quadrant(current.flow,current.rs),returnPct:(last.close/c.at(-horizon-1).close-1)*100,spark:c.slice(-20).map(b=>b.close),candles:c,reason});
 }
 const bySymbol=new Map(stocks.map(s=>[s.symbol,s])),sectors=[];
 for(const g of groups.values()){
  const members=g.members.map(s=>bySymbol.get(s)).filter(Boolean),coverage=members.length/g.members.length*100;
  const presetBreadth=groupBreadth(members,g.members.length-members.length);
  const sectorBase={...g,provisional:members.some(m=>m.provisional),researchBreadth:researchBreadth(members),presetBreadth,presetN:g.members.length-presetBreadth.counts.UNKNOWN,n:members.length,coverage};
  if(members.length<minMembers||coverage<70){sectors.push({...sectorBase,ready:false,reason:`Ma trận cần ≥${minMembers} mã và ≥70% mẫu ngành có đủ phiên chung.`,trail:[],leaders:[]});continue;}
  // Fixed current-membership cohort, equal-weight daily rebalanced price index.
  // Historical membership and corporate actions are not reconstructed.
  const maps=members.map(m=>new Map(m.candles.map(b=>[date(b.time),b]))),days=calendar.filter(d=>maps.every(m=>m.has(d)));
  if(days.length<horizon+11){sectors.push({...sectorBase,ready:false,trail:[],leaders:[],reason:'Thiếu lịch sử chung cho chỉ số ngành mẫu.'});continue;}
  const series=[];let level=100;
  for(let i=0;i<days.length;i++){if(i>0)level*=1+mean(maps.map(m=>m.get(days[i]).close/m.get(days[i-1]).close-1));series.push({date:days[i],level});}
  const at=series.length-1,rsAt=i=>i>=horizon?(series[i].level/series[i-horizon].level/(bm.get(series[i].date)/bm.get(series[i-horizon].date))-1)*100:null;
  const rs=rsAt(at),old=rsAt(at-5),momentum=old==null?null:rs-old,flowsNow=members.map(m=>m.flow).filter(Number.isFinite),flowN=flowsNow.length,flow=flowN>=minMembers&&flowN/members.length>=.7?mean(flowsNow):null,trail=[];
  for(let shift=5;shift>=0;shift--){const i=at-shift,r=rsAt(i),p=rsAt(i-5),flows=members.map(m=>m.trail.find(t=>t.date===series[i].date)?.flow).filter(Number.isFinite);if(r!=null)trail.push({date:series[i].date,rs:r,momentum:p==null?null:r-p,flow:flows.length>=minMembers&&flows.length/members.length>=.7?mean(flows):null});}
  const supplyMembers=members.filter(m=>Number.isFinite(m.demand)&&Number.isFinite(m.stretch)),supplyReady=supplyMembers.length>=minMembers&&supplyMembers.length/members.length>=.7,demand=supplyReady?mean(supplyMembers.map(m=>m.demand)):null,stretch=supplyReady?mean(supplyMembers.map(m=>m.stretch)):null;
  for(const p of trail){const values=members.map(m=>m.trail.find(t=>t.date===p.date)).filter(t=>t&&Number.isFinite(t.demand)&&Number.isFinite(t.stretch)),ok=values.length>=minMembers&&values.length/members.length>=.7;p.demand=ok?mean(values.map(t=>t.demand)):null;p.stretch=ok?mean(values.map(t=>t.stretch)):null;}
  const supplyTrendStable=trail.length===6&&trail.every(p=>members.every(m=>{const v=m.trail.find(t=>t.date===p.date),valid=v&&Number.isFinite(v.demand)&&Number.isFinite(v.stretch);return Boolean(valid)===supplyMembers.includes(m);}));
  const direction=supplyDirection({trail,demand,stretch,supplyTrendStable});
  const breadth={};for(const p of [20,50,200]){const valid=members.filter(m=>m['above'+p]!=null);breadth[p]={value:valid.length?valid.filter(m=>m['above'+p]).length/valid.length*100:null,n:valid.length};}
  sectors.push({...sectorBase,ready:true,rs,momentum,flow,flowN,demand,stretch,supplyN:supplyMembers.length,supplyTrendStable,supplyDirection:direction,supplyState:supplyQuadrant(demand,stretch),trail,breadth,accumulation:members.filter(m=>m.accumulation).length,avgValue:members.reduce((s,m)=>s+m.avgValue,0),returnPct:(series[at].level/series[at-horizon].level-1)*100,rotationState:quadrant(rs,momentum),flowState:flow==null?null:quadrant(flow,rs),leaders:[...members].sort((a,b)=>b.rs-a.rs).slice(0,3).map(m=>m.symbol),spark:series.slice(-20).map(p=>p.level),series,cohort:members.map(m=>m.symbol)});
 }
 const ranked=sectors.filter(g=>g.ready).sort((a,b)=>b.rs-a.rs);for(const g of sectors)g.rank=g.ready?ranked.indexOf(g)+1:null;
 return {...base,researchBreadth:researchBreadth(stocks),stocks:stocks.sort((a,b)=>b.rs-a.rs),sectors:sectors.sort((a,b)=>(a.rank??999)-(b.rank??999)),errors,missing,asOf:session,previousAsOf,trailSessions:calendar.slice(-6),unclassified:stocks.filter(s=>!s.industry).length};
}
export function correlationMatrix(stocks,benchmark,{window=60,selected=/** @type {string[]} */([]),limit=24}={}){
 if(![20,60,120].includes(window)||limit<2||limit>1000)throw Error('Cửa sổ / giới hạn tương quan không hợp lệ.');
 if(!validate(benchmark))return {labels:[],cells:[],n:0,reason:'Thiếu VNINDEX hợp lệ.'};
 const days=benchmark.slice(-window-1).map(b=>date(b.time));
 if(days.length!==window+1)return {labels:[],cells:[],n:0,reason:'Thiếu phiên benchmark.'};
 const chosen=selected.length?stocks.filter(s=>selected.includes(s.symbol)):stocks;
 const candidates=[...chosen].sort((a,b)=>b.avgValue-a.avgValue),valid=[],marketDays=new Set(days);
 for(const s of candidates){
  const m=new Map(s.candles.map(b=>[date(b.time),b]));
  const gap=missingBenchmarkDate(m,marketDays,days[0],days.at(-1));
  if(gap)return {labels:[],cells:[],n:0,reason:`Lịch VNINDEX thiếu phiên ${gap} có giao dịch của ${s.symbol} trong cửa sổ tương quan.`};
  if(days.some(d=>!m.has(d)))continue;
  const returns=days.slice(1).map((d,i)=>m.get(d).close/m.get(days[i]).close-1);
  valid.push({symbol:s.symbol,returns});
 }
 const entries=valid.slice(0,limit),bm=new Map(benchmark.map(b=>[date(b.time),b.close])),br=days.slice(1).map((d,i)=>bm.get(d)/bm.get(days[i])-1),all=[{symbol:'VNINDEX',returns:br},...entries],cells=all.map(a=>all.map(b=>pearson(a.returns,b.returns))),market=entries.map(e=>({symbol:e.symbol,r:pearson(e.returns,br),beta:covarianceBeta(e.returns,br),n:window}));
 return {labels:all.map(a=>a.symbol),cells,n:window,market,truncated:valid.length>limit,eligible:valid.length,omitted:chosen.length-valid.length,first:days[1],last:days.at(-1),reason:!entries.length?'Không có mã đủ toàn bộ phiên chung trong cửa sổ.':null};
}
