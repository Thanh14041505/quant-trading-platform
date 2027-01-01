// Đo sức mạnh có điều kiện, độc lập với việc một quy tắc kỹ thuật có phát tín hiệu hay không.
import {regimeSeries,REGIMES} from '../overview/regime-lab';
import {vnDateFromUnix} from '../quant/dates';
import {boardFor} from '../entry-pricing';
import {fillPrice,lockedSide} from '../quant/fills';
import {tradingCosts} from '../trading-costs';
import {liquidityFloor} from '../liquidity';
import {cutsFor} from './selection.mjs';

export const windows=[5,10,20,60,126,189,252,504,756];
export const durations={60:'≈ 3 tháng',126:'≈ 6 tháng',189:'≈ 9 tháng',252:'≈ 1 năm',504:'≈ 2 năm',756:'≈ 3 năm'};
const phases=Object.keys(REGIMES);
const average=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const minimum=3;

// Cùng cách khớp với mô phỏng TIME. Không cần có ATR hay một mẫu hình để được xét.
// Tính sẵn giá sau chi phí để tránh chạy lại từng ngày cho từng cách giữ.
export function preparePhase(q,dates,settings){
 const a=q.sessions,offset=dates.length-a.length;
 const floor=liquidityFloor('entry',settings.minValue*1e6);
 const c=tradingCosts(settings),x=tradingCosts({...settings,buyFee:2*settings.buyFee,sellFee:2*settings.sellFee,
  sellTax:2*settings.sellTax,slippage:2*settings.slippage});
 const buy=new Float64Array(a.length),sell=new Float64Array(a.length);
 const buy2=new Float64Array(a.length),sell2=new Float64Array(a.length);
 const next=new Int32Array(a.length);
 let turnover=0;
 for(let i=0;i<a.length;i++){
  const b=a[i],prev=a[i-1];
  if(i>=20)turnover-=a[i-20].volume*a[i-20].close;
  turnover+=b.close*b.volume;
  if(!prev||!(b.open>0))continue;
  const board=boardFor(settings,q.symbol,dates[offset+i]);
  if(!lockedSide(b,prev.close,board,'SELL')){
   sell[i]=fillPrice(b.open,'SELL',c.slip,board)*(1-c.sellFeeRate);
   sell2[i]=fillPrice(b.open,'SELL',x.slip,board)*(1-x.sellFeeRate);
  }
  if(i>=19&&b.volume>0&&b.close>=settings.minPrice&&turnover/20>=floor&&a[i+1]?.open>0){
   const opening=a[i+1],venue=boardFor(settings,q.symbol,dates[offset+i+1]);
   if(lockedSide(opening,b.close,venue,'BUY'))continue;
   buy[i]=fillPrice(opening.open,'BUY',c.slip,venue)*(1+c.buyFeeRate);
   buy2[i]=fillPrice(opening.open,'BUY',x.slip,venue)*(1+x.buyFeeRate);
  }
 }
 let exit=-1;
 for(let i=a.length-1;i>=0;i--){
  if(sell[i])exit=i;
  next[i]=exit;
 }
 return {offset,buy,buy2,sell,sell2,next,symbol:q.symbol,industry:q.industry};
}

export function holding(p,start,h,index){
 const i=start-p.offset;
 if(!p.buy[i])return null;
 const k=p.next[i+1+h];
 if(!(k>=0))return null;
 const end=k+p.offset;
 const net=100*(p.sell[k]/p.buy[i]-1);
 return {start,end,net,heavy:100*(p.sell2[k]/p.buy2[i]-1),
  excess:net-100*(index[end].open/index[start+1].open-1),members:1};
}

function groupDay(rows){
 let net=0,heavy=0,excess=0,end=0;
 for(const r of rows){
  net+=r.net;heavy+=r.heavy;excess+=r.excess;end=Math.max(end,r.end);
 }
 const n=rows.length;
 return {start:rows[0].start,end,net:net/n,heavy:heavy/n,excess:excess/n,members:n};
}

// Một đợt là một chuỗi nhãn liên tiếp trên VNINDEX, kể cả khi một mã không giao dịch.
// Mỗi ngày một quan sát, lấy bình quân từng đợt trước để tránh ưu ái pha dài.
export function phaseStats(rows,episodes,h=0){
 if(!rows.length)return null;
 const groups=new Map();
 for(const r of rows){
  const k=episodes[r.start];
  if(!groups.has(k))groups.set(k,{n:0,net:0,heavy:0,excess:0,up:0,members:0});
  const b=groups.get(k);
  b.n++;b.net+=r.net;b.heavy+=r.heavy;b.excess+=r.excess;b.up+=Number(r.net>0);b.members+=r.members;
 }
 const blocks=[...groups.values()],n=blocks.length;
 const avg=k=>average(blocks.map(b=>b[k]/b.n));
 const returns=blocks.map(b=>b.net/b.n).sort((a,b)=>a-b);
 const net=avg('net'),mid=Math.floor(n/2);
 const median=(returns[mid]+returns[Math.floor((n-1)/2)])/2;
 const without=n>1?(net*n-returns[n-1])/(n-1):null;
 const prob=100*avg('up'),excess=avg('excess'),heavy=avg('heavy');
 // Quét từ cũ tới mới. Không đếm lại phần vốn còn đang giữ ở lượt trước.
 let last=-1,separate=0,total=0,relative=0;
 for(const r of rows){
  if(r.start<last)continue;
  last=r.end;separate++;total+=r.net;relative+=r.excess;
 }
 const independent={n:separate,net:total/separate,excess:relative/separate};
 const enough=n>=5&&rows.length>=20&&(h<60||separate>=5);
 const pass=enough&&(h<60||independent.net>0&&independent.excess>0)&&prob>50&&median>0&&excess>0&&without>0&&heavy>0;
 return {independent,days:rows.length,episodes:n,members:avg('members'),net,prob,excess,heavy,median,without,worst:returns[0],enough,pass};
}

export function ranking(a,b,key='robust'){
 const x=a.stats,y=b.stats;
 if(!x||!y)return Number(!!y)-Number(!!x)||a.name.localeCompare(b.name,'vi');
 return Number(y.enough)-Number(x.enough)||(key==='robust'?
  Number(y.pass)-Number(x.pass)||y.without-x.without:y[key]-x[key])||
  y.excess-x.excess||y.days-x.days||a.name.localeCompare(b.name,'vi');
}

function rankAll(groups,episodes,h,cut){
 return groups.map(({name,industry,rows})=>{
  const stats=phaseStats(cut?rows.filter(r=>r.end<cut):rows,episodes,h);
  // Nhãn sau ngày vào chỉ để lý giải kết quả, tuyệt đối không dùng khi xếp hạng.
  if(!cut&&stats){
   const stays=r=>episodes[r.start]===episodes[r.end-1];
   const same=rows.filter(stays);
   stats.stayed={n:same.length,net:phaseStats(same,episodes)?.net,
    changed:phaseStats(rows.filter(r=>!stays(r)),episodes)?.net};
  }
  return {name,industry,stats};
 }).sort(ranking);
}

// Chỉ dùng mẫu đã đóng trước mốc. Khóa danh sách trong suốt đoạn, không thế mã trượt mua.
// Đối chứng cùng ngày, cùng cấp (ngành với ngành, mã với mã).
export function checkSelection(groups,episodes,cuts,limit,h=0){
 const all=[],folds=[];
 for(let i=0;i<3;i++){
  const from=cuts[i],to=cuts[i+1];
  const picks=rankAll(groups,episodes,h,from).filter(r=>r.stats?.pass).slice(0,limit).map(r=>r.name);
  const days=new Map();
  if(picks.length)for(const g of groups){
   const chosen=picks.includes(g.name);
   for(const row of g.rows){
    // Kỳ dài có thể vượt đoạn. Khóa theo ngày vào, chỉ học lại từ lượt đã đóng.
    if(row.start<from||row.start>=to||row.end>=(h>=60?cuts[3]:to))continue;
    if(!days.has(row.start))days.set(row.start,{held:[],basket:[]});
    const d=days.get(row.start);
    d.basket.push(row);
    if(chosen)d.held.push(row);
   }
  }
  const sample=[];
  for(const {held,basket} of days.values()){
   if(!held.length)continue;
   const p=groupDay(held),base=groupDay(basket);
   sample.push({...p,excess:p.net-base.net});
  }
  folds.push({picks,stats:phaseStats(sample,episodes,h)});
  all.push(...sample);
 }
 return {folds,stats:phaseStats(all,episodes,h)};
}

function study(prepared,states,index,h,cuts,episodes){
 const names=[...new Set(prepared.map(q=>q.industry).filter(Boolean))];
 const sectors=new Map(names.map(k=>[k,[]])),stocks=new Map(prepared.map(p=>[p.symbol,[]]));
 for(let i=0;i+1+h<index.length;i++){
  if(!states[i])continue;
  const batch=new Map();
  for(const p of prepared){
   const row=holding(p,i,h,index);
   if(!row)continue;
   stocks.get(p.symbol).push(row);
   if(!p.industry)continue;
   if(!batch.has(p.industry))batch.set(p.industry,[]);
   batch.get(p.industry).push(row);
  }
  // Đơn vị quan sát ngành là một rổ đều mã trong cùng phiên, không phải từng giao dịch.
  for(const [name,rows] of batch)if(rows.length>=minimum)sectors.get(name).push(groupDay(rows));
 }
 return Object.fromEntries(phases.map(state=>{
  const same=r=>states[r.start]===state;
  const stockRows=prepared.map(p=>({name:p.symbol,industry:p.industry,rows:stocks.get(p.symbol).filter(same)}));
  const industryRows=names.map(name=>({name,rows:sectors.get(name).filter(same)}));
  return [state,{stocks:rankAll(stockRows,episodes,h),sectors:rankAll(industryRows,episodes,h),
   stockCheck:checkSelection(stockRows,episodes,cuts,5,h),sectorCheck:checkSelection(industryRows,episodes,cuts,3,h)}];
 }));
}

export function phaseLeaders({index,quotes,settings}){
 const dates=index.map(b=>vnDateFromUnix(b.time)),cuts=cutsFor(index.length);
 const states=regimeSeries(index,quotes);
 let episode=0;
 const episodes=states.map((state,i)=>state===states[i-1]?episode:++episode);
 const prepared=quotes.filter(q=>q.sessions.length>=61).map(q=>preparePhase(q,dates,settings));
 return {day:dates.at(-1),current:states.at(-1),since:dates[episodes.indexOf(episode)],
  floor:liquidityFloor('entry',settings.minValue*1e6),minPrice:settings.minPrice,dates:cuts.slice(0,3).map(i=>dates[i]),
  horizons:Object.fromEntries(windows.map(h=>[h,study(prepared,states,index,h,cuts,episodes)]))};
}

// Giữ riêng kết quả lịch sử và danh sách theo dõi. Không cộng điểm vì nhiều quy tắc cùng báo.
export function phaseWatch(phase,report,h){
 if(!phase||phase.day!==report.day||phase.current!==report.current||report.failed.length)return [];
 const stocks=new Map(report.stocks.map(p=>[p.symbol,p]));
 return phase.horizons[h][phase.current].stocks.flatMap(row=>{
  const s=stocks.get(row.name);
  if(!row.stats?.pass||!s||!s.latest.ids.length||s.latest.warnings.length||
    !(s.price>=phase.minPrice&&s.avgValue20>=phase.floor))return [];
  return [{...row,stock:s}];
 });
}
