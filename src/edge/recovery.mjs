import {boardFor,limitsFor,limitNames,roundDown,solveEntry} from '../entry-pricing';
import {sizeShares} from '../risk-sizing';
import {liquidityFloor} from '../liquidity';
import {tickSize} from '../quant/fills';
import {vnDateFromUnix} from '../quant/dates';
import {playReversal,shockAt,shockBar} from './reversal-model.mjs';
import {simulator} from './replay.mjs';
import {mean} from './signals.mjs';

export const confirmations={
 early:'Hồi ngay phiên sau',
 reclaim:'Lấy lại đáy 20 phiên',
 retest:'Kiểm tra lại với cung giảm',
};
export const orders={open:'Mở trong vùng',pull:'Đợi lùi trong phiên',support:'Đợi sát hỗ trợ'};
const date=b=>vnDateFromUnix(b.time);

// Mỗi ứng viên lấy đúng mốc thấp và MA20 đã biết lúc phát tín hiệu.
// Khi thử chờ giá thấp hơn chỉ thay vùng đặt mua, giữ nguyên SL, TP và giới hạn R:R.
export function quoteRecovery(data,i,k,floor,symbol,settings,deep){
 const {a,f}=data,b=a[i],atr=f.atr14[i],board=boardFor(settings,symbol,date(b));
 const stop=roundDown(Math.min(...f.low.slice(k,i+1))-.25*atr,board);
 const target=roundDown(f.ma20[i],board);
 const avg=mean(a.slice(i-19,i+1).map(t=>t.volume*t.close));
 const low=Math.max(stop+tickSize(stop,board),floor,b.close-(deep?1.5:.65)*atr);
 const high=deep?Math.min(floor+.4*atr,b.close):b.close+.25*atr;
 const rules=limitsFor('PROBE',settings,board);
 const offer=atr>0&&stop>0&&target>low&&low<=high?solveEntry(low,high,stop,target,atr,rules,settings):null;
 const lots=v=>v?.zone?sizeShares({capital:settings.capital,riskPct:settings.risk,maxPositionPct:settings.maxPosition,
  riskMultiplier:.5,unitBuyCost:v.atCap.buy,unitLoss:v.atCap.risk}):0;
 const shares=lots(offer);
 const reasons=[];
 if(!(b.close>=settings.minPrice))reasons.push('Dưới giá tối thiểu');
 if(!(avg>=liquidityFloor('entry',settings.minValue*1e6)))reasons.push('GTGD20 không đủ');
 if(low>high)reasons.push('Đã xa hỗ trợ');
 else if(!offer)reasons.push('Thiếu biên tới MA20 hoặc thiếu mốc');
 else if(!offer.zone)reasons.push(limitNames[offer.binding]);
 else if(!shares)reasons.push('Thiếu vốn một lô');
 // Kiểm tra riêng ràng buộc R:R. Không dùng vùng giả định để đặt lệnh.
 const freed=offer?.binding==='RR'&&!offer.zone&&reasons.length===1&&
  lots(solveEntry(low,high,stop,target,atr,{...rules,rr:0},settings))>0;
 return {freed:!!freed,family:'shock',eligible:!reasons.length,reasons,stop,target,board,shares,zone:offer?.zone??null,
  rr:offer?.zone?offer.atCap.netRR:null,required:rules.rr,ceiling:offer?.cap??null};
}

function trial(plan,data,i,index,symbol,settings,retest){
 if(!plan.eligible)return {state:'blocked',reason:plan.reasons.join(' · ')};
 const t=playReversal(plan,data,i,index,symbol,settings,retest,10);
 return {state:t.state,reason:t.reason,entry:t.entry,exit:t.exit,net:t.net,excess:t.excess,heavy:t.stress,
  breach:t.breach,end:t.end,price:t.priceIn};
}

// Khóa một đợt trong sáu phiên. Mỗi cách xác nhận chỉ được phát một lần.
// Tách mốc bán tháo với mốc báo để giữ đúng pha tại thời điểm ra quyết định.
export function recoveryTape(q,data,index,phases,settings,quick=false){
 const {a,f,off}=data,events=[],windows=[];
 let sim;
 const last=a.length-1;
 for(let k=60;k<=last;k++){
  if(!shockBar(data,k))continue;
  if(quick&&k<last-5){k+=5;continue;}
  const b=a[k],floor=Math.min(...f.low.slice(k-20,k));
  const window={symbol:q.symbol,industry:q.industry,origin:date(b),start:k+off,initial:phases[k+off],
   floor,low:b.low,change:100*(b.close/a[k-5].close-1),volume:b.volume/f.volMa20[k-1],age:last-k};
  windows.push(window);
  let regained=-1,checked=false;
  for(let i=k+1;i<=Math.min(k+5,last);i++){
   const c=a[i],age=i-k,labels=[];
   if(!c.volume)continue;
   if(age===1&&shockAt(data,i))labels.push('early');
   if(age<=3&&regained<0&&c.close>floor&&c.close>a[i-1].close&&c.close>c.open&&c.close>=(c.high+c.low)/2){
    regained=i;labels.push('reclaim');
   }
   if(!checked&&regained>=0&&i>regained&&c.low<=floor+.4*f.atr14[i]&&c.low>=b.low&&c.close>=floor&&
      c.close>=(c.high+c.low)/2&&c.volume<a[regained].volume){
    checked=true;labels.push('retest');
   }
   if(!labels.length||quick&&i!==last)continue;
   const normal=quoteRecovery(data,i,k,floor,q.symbol,settings,false);
   const near=quoteRecovery(data,i,k,floor,q.symbol,settings,true);
   // Đối chứng giá mở cửa với SL 2 ATR, không yêu cầu kế hoạch và điều kiện vốn.
   if(!sim)sim=simulator(data,index,q.symbol,settings);
   const raw=sim.trade(i,'OPEN','BASE',10,c.close,true);
   const trades={open:trial(normal,data,i,index,q.symbol,settings,false),
    pull:trial(normal,data,i,index,q.symbol,settings,true),support:trial(near,data,i,index,q.symbol,settings,true)};
   for(const key of labels)events.push({...window,key,signal:i+off,day:date(c),price:c.close,phase:phases[i+off],
    raw:raw.state==='done'?{net:raw.net,end:raw.end}:null,normal,near,trades});
  }
  k+=5;
 }
 return {events,windows};
}

export function recoveryStats(rows,order,limit){
 const final=rows.filter(r=>r.signal+11<limit);
 const trades=final.map(r=>r.trades[order]),done=trades.filter(t=>t.state==='done'&&t.end<limit);
 const raw=final.filter(r=>r.raw&&r.raw.end<limit);
 const groups=new Map();
 for(const r of final){
  const t=r.trades[order];
  if(t.state!=='done'||t.end>=limit)continue;
  const group=Math.floor(r.signal/20);
  if(!groups.has(group))groups.set(group,[]);
  groups.get(group).push(t.net);
 }
 const vals=[...groups.values()].map(mean),n=done.length;
 const blocked=trades.filter(t=>t.state==='blocked').length,miss=trades.filter(t=>t.state==='miss').length;
 const plans=final.map(r=>order==='support'?r.near:r.normal);
 const reasons={};
 for(const p of plans)for(const reason of p.reasons)reasons[reason]=(reasons[reason]??0)+1;
 return {order,reasons,freed:plans.filter(p=>p.freed).length,n,total:rows.length,blocked,miss,pending:rows.length-blocked-miss-n,
  raw:mean(raw.map(r=>r.raw.net)),rawN:raw.length,blocks:vals.length,equal:mean(vals),
  omit:vals.length>1?(mean(vals)*vals.length-Math.max(...vals))/(vals.length-1):null,
  net:mean(done.map(t=>t.net)),heavy:mean(done.map(t=>t.heavy)),excess:mean(done.map(t=>t.excess)),
  breach:done.filter(t=>t.breach).length,win:done.filter(t=>t.net>0).length};
}
