import {isIsoDay} from '../hold/catalog.mjs';
import {vnDateFromUnix} from '../quant/dates.ts';
import {cmf} from '../market-map/engine.mjs';
import {validTurnSeries} from '../market-map/flow-turns.mjs';
export const macroFields={
 us2y:['US2Y','%',-1,14],usd:['USD rộng Fed','điểm',-1,14],cny:['USD/CNY','CNY',0,14],oil:['Brent','USD/thùng',0,14],copper:['Đồng','USD/tấn',0,85],ore:['Quặng sắt','USD/tấn',0,85],coal:['Than Úc','USD/tấn',0,85],rubber:['Cao su','US cent/lb',0,85],iip:['IIP YoY','%',1,65],
 gdp:['GDP YoY','%',1,155],cpi:['CPI YoY','%',-1,65],fed:['Fed funds','%',-1,120],us10y:['US10Y','%',-1,14],vn10y:['VN10Y','%',-1,14],fx:['USD/VND','VND',-1,14],deposit:['Lãi suất huy động','%',-1,65],interbank:['Liên ngân hàng','%',-1,14],omo:['OMO ròng','tỷ VND',1,14],credit:['Tín dụng YoY','%',1,100],m2:['M2 YoY','%',1,120],publicInvestment:['Giải ngân đầu tư công YoY','%',1,100],fdi:['FDI thực hiện YoY','%',1,100],
 margin:['Dư nợ margin','tỷ VND',0,155],investorCash:['Tiền NĐT','tỷ VND',0,155],freeFloat:['Vốn hóa free float','tỷ VND',0,14],adtv:['GTGD bình quân ngày','tỷ VND',0,14]
};
export function validateMacro(rows){
 if(!Array.isArray(rows)||rows.length>150000)throw Error('Cần danh sách quan sát macro.');
 const keys=new Set();
 for(const r of rows){
  if(!r||!Object.hasOwn(macroFields,r.series)||!isIsoDay(r.period)||!isIsoDay(r.availableOn)||r.period>r.availableOn||!Number.isFinite(r.value)||!(typeof r.source==='string'&&r.source.trim()))throw Error('Sai chỉ tiêu, ngày công bố, nguồn hoặc giá trị macro.');
  const k=[r.series,r.period,r.availableOn].join('/');if(keys.has(k))throw Error('Trùng phiên bản macro '+k);keys.add(k);
 }
 return rows;
}
export function macroAt(rows,day){
 /** @type {Record<string, any>} */
 const series={};
 for(const key of Object.keys(macroFields)){
  const revisions=new Map();
  for(const r of rows){if(r.series!==key||r.availableOn>day)continue;const old=revisions.get(r.period);if(!old||old.availableOn<r.availableOn)revisions.set(r.period,r);}
  const [b,a]=[...revisions.values()].sort((x,y)=>y.period.localeCompare(x.period));
  const valid=b&&Date.parse(day)-Date.parse(b.period)<=macroFields[key][3]*864e5;
  series[key]={b,previous:a,valid,dir:valid&&a?Math.sign(b.value-a.value)*macroFields[key][2]:null};
 }
 const groups=[['deposit','interbank','omo'],['credit','m2'],['fed','us10y','vn10y','fx','cpi']];
 const scores=groups.map(keys=>keys.map(k=>series[k].dir).filter(Number.isFinite)).filter(v=>v.length>=2).map(v=>v.reduce((s,x)=>s+x,0)/v.length);
 const score=scores.length===3?scores.reduce((s,x)=>s+x,0)/3:null;
 const ratio=(a,b)=>series[a].valid&&series[b].valid&&series[b].b.value>0?series[a].b.value/series[b].b.value:null;
 return {series,regime:score==null?'Thiếu độ phủ':score>.25?'Nới lỏng':score<-.25?'Thắt chặt':'Trung tính',score,marginFloat:ratio('margin','freeFloat'),marginDays:ratio('margin','adtv')};
}
const RS_WINDOW=61,MAX_LOOKBACK=252;
const date=bar=>vnDateFromUnix(bar.time);
const usableFeed=feed=>Array.isArray(feed?.candles)&&feed.candles.length>0&&!/demo/i.test(feed.source||'');

function historyThrough(feed,session,limit){
 const bars=[];
 for(let i=feed.candles.length-1;i>=0&&bars.length<limit;i--){
  const bar=feed.candles[i];
  if(!bar||!Number.isFinite(bar.time)||bar.time<=0||bar.time>8640000000000)return null;
  if(date(bar)<=session)bars.push(bar);
 }
 bars.reverse();
 return validTurnSeries(bars)?bars:null;
}

function readStock(symbol,bars,benchmark){
 const last=bars.at(-1);
 if(last.volume<=0)return {symbol,reason:'noTrade'};
 const flow=cmf(bars);
 if(!Number.isFinite(flow))return {symbol,reason:'volume'};
 const close=last.close,prices=bars.map(bar=>bar.close);
 const first=prices.at(-RS_WINDOW),rs=(close/first)/(benchmark.at(-1).close/benchmark[0].close)-1;
 if(!Number.isFinite(rs))return {symbol,reason:'priceWindow'};
 const avg20=prices.slice(-20).reduce((sum,price)=>sum+price,0)/20;
 const high=Math.max(...prices),peak=prices.lastIndexOf(high);
 let localPeak=prices[0],peakIndex=0,trough=localPeak,recovery=null;
 for(let i=1;i<prices.length;i++){
  if(prices[i]>=localPeak){
   if(trough<=localPeak*.9)recovery=i-peakIndex;
   localPeak=prices[i];peakIndex=i;trough=localPeak;
  }else trough=Math.min(trough,prices[i]);
 }
 return {symbol,recovery,above:close>avg20,low:close<Math.min(...prices.slice(-RS_WINDOW,-1)),dd:close/high-1,age:prices.length-1-peak,rs,cmf:flow};
}

function summarizeScope(id,name,rows){
 const observations=rows.filter(row=>!row.reason),excluded=rows.filter(row=>row.reason);
 const n=observations.length,total=rows.length,coverage=100*n/total,ready=n>=3&&n/total>=.7;
 const counts={missing:0,offSession:0,priceWindow:0,benchmark:0,calendar:0,noTrade:0,volume:0};
 for(const row of excluded)counts[row.reason]++;
 const mean=field=>{
  const values=observations.map(row=>row[field]).filter(Number.isFinite);
  return values.length?values.reduce((sum,value)=>sum+value,0)/values.length:null;
 };
 const breadth=ready?observations.filter(row=>row.above).length/n:null;
 const lows=ready?observations.filter(row=>row.low).length/n:null;
 const dd=ready?mean('dd'):null,rs=ready?mean('rs'):null,flow=ready?mean('cmf'):null;
 const state=!ready?'Thiếu độ phủ':breadth<.25&&lows>=.3?'Capitulation':breadth<.35&&dd<-.15&&lows<.1?'Bottoming':breadth<.45?'Downtrend':breadth>=.65&&flow>0?'Expansion':'Recovery';
 const sectorState=id==='__unknown'?null:!ready?'Thiếu độ phủ':breadth>=.60&&rs>0&&flow>0?'Dẫn dắt':breadth<.45&&rs<0&&flow<0?'Phân phối':state==='Bottoming'?'Tạo đáy':rs>0&&flow>0?'Phục hồi':'Chưa đồng thuận';
 return {id,name,n,total,coverage,ready,state,sectorState,breadth,lows,dd,rs,cmf:flow,age:ready?mean('age'):null,
  recovery:ready?mean('recovery'):null,recovered:observations.filter(row=>row.recovery!=null).length,
  counts,eligible:observations.map(row=>row.symbol),excluded,observations};
}

/** Read one already-closed snapshot against the requested Hold universe, including absent feeds. */
export function tapeAt(feeds,day,industry,scope=Object.keys(feeds)){
 const symbols=[...new Set(scope)].filter(s=>s!=='VNINDEX'&&s!=='VN30');
 const base=feeds.VNINDEX,groups=new Map(),all=[];
 const bench=isIsoDay(day)&&usableFeed(base)?historyThrough(base,day,RS_WINDOW):[];
 const benchReason=!bench?'invalid':!bench.length||date(bench.at(-1))!==day?'session':bench.length<RS_WINDOW?'history':null;
 const benchmark={ready:benchReason==null,count:bench?.length??0,expected:RS_WINDOW,reason:benchReason};
 const calendar=benchmark.ready?bench.map(date):null;
 for(const symbol of symbols){
  const f=feeds[symbol],entry=industry?.[symbol];
  const {id,name}=entry?.id?entry:{id:'__unknown',name:'Chưa phân ngành'};
  if(!groups.has(id))groups.set(id,{name,rows:[]});
  let row;
  if(!usableFeed(f))row={symbol,reason:'missing'};
  else if(!calendar)row={symbol,reason:'benchmark'};
  else {
   const bars=historyThrough(f,day,MAX_LOOKBACK);
   if(!bars)row={symbol,reason:'priceWindow'};
   else if(!bars.length||date(bars.at(-1))!==day)row={symbol,reason:'offSession'};
   else if(bars.length<RS_WINDOW)row={symbol,reason:'priceWindow'};
   else if(bars.slice(-RS_WINDOW).some((bar,i)=>date(bar)!==calendar[i]))row={symbol,reason:'calendar'};
   else row=readStock(symbol,bars,bench);
  }
  all.push(row);
  groups.get(id).rows.push(row);
 }
 return {benchmark,market:all.length?summarizeScope('__market','Danh sách Hold',all):null,
  groups:[...groups].map(([id,{name,rows}])=>summarizeScope(id,name,rows))};
}

export function mergeMacro(previous=[],incoming){
 const key=r=>[r.series,r.period,r.availableOn].join('/');
 const rows=new Map(validateMacro(previous).map(r=>[key(r),r]));
 for(const r of validateMacro(incoming)){
   const old=rows.get(key(r));
   if(old&&(old.value!==r.value||old.source!==r.source))
     throw Error('Trùng ngày công bố với dữ liệu khác. Kiểm tra nguồn hoặc ngày sửa đổi của '+key(r));
   rows.set(key(r),r);
 }
 return validateMacro([...rows.values()]);
}
