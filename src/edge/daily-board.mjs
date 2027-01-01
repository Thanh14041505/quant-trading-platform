import {adverseExcursion,gapConfig} from '../alpha/gap-risk';
import {ticketEntry} from '../execution';
import {isFundFresh} from '../hold/fresh.mjs';
import {liquidityFloor} from '../liquidity';
import {boardFor,roundDown,roundUp} from '../entry-pricing';
import {dailySetups} from './reversal-model.mjs';

const inside=(p,z)=>!!z&&p>=z.low&&p<=z.high;
const distance=(p,z)=>!z?null:inside(p,z)?0:100*(p/(p<z.low?z.low:z.high)-1);
const pct=x=>(100*x).toFixed(1)+'%';
const price=x=>Math.round(x).toLocaleString('vi-VN')+' đ';
const entry=(a,b,venue)=>{
 if(!(a>0&&b>=a))return null;
 const low=roundUp(a,venue),high=roundDown(b,venue);
 return low<=high?{low,high}:null;
};

// Định giá và chất lượng chỉ áp dụng cho phiên đang xem. Không đưa báo cáo hôm nay vào quá khứ.
export function longRead(r,f,s,settings,day,missing){
 const L=r.location,p=r.price,venue=boardFor(settings,r.symbol,day);
 const gaps=[];
 const unavailable=reason=>({kind:'missing',gaps:[reason],zone:null,ready:false});
 if(f?.day!==day||!isFundFresh(f.ratioDate,day))return unavailable(missing||'Thiếu định giá khớp phiên và hồ sơ ngành');
 const quality=f.quality===true;
 if(!quality)gaps.push(...(f.qualityFailures?.length?f.qualityFailures:['Chưa qua kiểm tra chất lượng ngành']));
 if(!(f.momentum>0))gaps.push('Chờ động lượng kinh doanh dương');
 if(!(f.valueCeiling>0&&f.ratio>0))gaps.push('Thiếu trần định giá có thể đối chiếu');
 if(f.income?.warning||s?.incomeWarning)gaps.push('Rà soát cảnh báo cổ tức');
 if(!(p>=settings.minPrice&&L.value>=liquidityFloor('shortlist',settings.minValue*1e6)))gaps.push('Kiểm tra lại giá hoặc thanh khoản');
 if(!L.range)gaps.push('Thiếu 504 nến để đo vị trí dài hạn');
 const ceiling=f.valueCeiling,room=ceiling>0?(ceiling/p-1)*100:null;
 const low=L.nearLow;
 // Giá điều chỉnh của phiên hiện tại có thể lệch ngày tỷ số. Kiểm tra cả giá hôm nay.
 const cap=low ? .85 : L.high ? .8 : .9;
 if(!(ceiling>0&&p<=cap*ceiling&&f.ratio<=cap))gaps.push('Cần giá ≤ '+pct(cap)+' tham chiếu'+(ceiling>0?' ('+price(ceiling*cap)+')':''));

 const level=low?L.support:L.ma;
 const stop=level>0?roundDown((low?level:Math.min(L.support,L.base))-.5*L.atr,venue):null;
 const zone=entry(level,Math.min(level+(low?1.5:1)*L.atr,level*(low?1.05:1.03),ceiling*cap),venue);
 if(low){
  if(!L.stable)gaps.push('Đáy 20 phiên còn thấp dần hoặc vừa bị xuyên');
  if(!L.regain)gaps.push('Chờ đóng tăng ở nửa trên nến và trên MA9 '+price(L.ma9));
 }else{
  if(!L.rising||!L.stable)gaps.push('Chờ MA20 trên MA50, cả hai tăng và đáy ổn định');
  if(!s?.weekHeld||!s?.monthHeld)gaps.push('Cần giữ MA20 tuần và tháng đã chốt');
  if(!L.regain)gaps.push('Chờ cầu xác nhận trên MA9 '+price(L.ma9));
 }
 if(!zone)gaps.push('Chưa có vùng giao giữa hỗ trợ và định giá');
 else if(!inside(p,zone))gaps.push(p>zone.high?'Chờ về vùng hỗ trợ':'Giá dưới hỗ trợ, chờ lấy lại');
 if(!(stop>0&&zone&&stop<zone.low))gaps.push('Chưa có mốc vô hiệu hợp lệ');
 return {kind:!gaps.length?'ready':quality&&low?'low':quality?'watch':'weak',quality,ready:!gaps.length,
  gaps,stop,zone,room,gap:distance(p,zone),basis:low?'Hỗ trợ 20 phiên gần đáy dài hạn':'Kiểm định MA20 trong xu hướng tăng',
  thesis:low?'Đánh giá lại khi mất đáy hoặc chất lượng ngành suy giảm':'Đánh giá lại khi gãy nền, mất xu hướng tuần hoặc giảm chất lượng',
  metric:f.metric,ratio:f.ratio,date:f.ratioDate,roe:f.roe,reference:f.basis,momentum:f.momentum,qualityText:f.qualityText,review:s?.review};
}

function shortPlan(r,plan){
 const s=plan.study,priceNow=r.price;
 const method=plan.delayed?'confirm':s?.style??'open';
 const waitConfirm=!plan.delayed&&method==='confirm';
 const gap=distance(priceNow,plan.zone),touch=plan.eligible&&gap===0&&!waitConfirm;
 const matched=s?.passed&&s.style===method&&(plan.signalPhase??r.phase)!=='UNKNOWN';
 const risk=method===s?.style?s?.forecast:null;
 const caution=risk?.rate>=40;
 const tested=!!(matched&&touch&&risk&&!caution);
 const need=[...plan.reasons];
 if(plan.eligible){
  if(waitConfirm)need.push('Chờ thêm một phiên đóng xanh không thấp hơn giá báo, chưa chạm SL hoặc TP');
  if(gap>0)need.push('Giá trên vùng, không đuổi');
  if(gap<0)need.push('Đã dưới vùng, cần lập lại kế hoạch');
  if(!s)need.push('Đang chờ kiểm định');
  else if(!matched)need.push('Chưa qua kiểm định chọn trước');
  if(s&&!risk)need.push('Mẫu chạm SL trước T+3 còn mỏng');
  if(caution)need.push('Từ 40% mẫu chạm SL trước T+3');
 }
 return {...plan,title:dailySetups[plan.family].title,gap,touch,method,risk,caution,tested,need,
  term:matched?s.h:null,limit:dailySetups[plan.family].days};
}
function order(p){return p.tested?0:p.touch&&!p.caution?1:p.touch?2:p.eligible?3:4;}
// Rủi ro của vé thật dùng lịch sử giá của chính mã, không lấy kết quả từ họ nghiên cứu.
export function ticketRisk(bars,zone,stop){
 const moves=adverseExcursion(bars);
 if(moves.length<gapConfig.minimum)return null;
 const hit=moves.filter(x=>x>=1-stop/zone.high).length;
 return {hit,n:moves.length,rate:100*hit/moves.length};
}
export function dailyRows(data,{run,quotes,financials={},missing={},horizons=[],settings,demo=false,stale=false}){
 const {day}=data;
 const validRun=run&&run.snapshot.asOf===day&&run.id===run.snapshot.runId&&run.snapshot.mode===(demo?'demo':'live');
 const prices=new Map((quotes??[]).map(q=>[q.symbol,q.sessions]));
 const decisions=new Map((validRun?run.records:[]).filter(d=>d.runId===run.id).map(d=>[d.symbol,d]));
 const holds=new Map(horizons.filter(t=>t.horizon==='HOLD_VALUE'&&t.evidence.session===day).map(t=>[t.symbol,t.study]));
 return data.current.map(r=>{
  const raw=decisions.get(r.symbol),decision=raw?.price===r.price?raw:null;
  const t=decision?.finalTicket,z=ticketEntry(t??null);
  const ticket=!stale&&!demo&&['READY','PROBE'].includes(decision?.finalStatus)&&inside(r.price,z)&&t.shares>=100?
   {status:decision.finalStatus,zone:z,stop:t.sl,target:t.tp1,shares:t.shares,rr:t.netRR,
    term:t.pricing?.rules?.holdBars>0?t.pricing.rules.holdBars:null,risk:ticketRisk(prices.get(r.symbol)??[],z,t.sl)}:null;
  const plans=r.plans.map(p=>shortPlan(r,p)).sort((a,b)=>order(a)-order(b)||Math.abs(a.gap??Infinity)-Math.abs(b.gap??Infinity)||(b.rr??0)-(a.rr??0));
  const best=plans[0],L=r.location;
  const hold=longRead(r,demo?null:financials[r.symbol],holds.get(r.symbol),settings,day,demo?'Demo không dùng báo cáo thật':missing[r.symbol]);
  const active=!demo&&!stale;
  const trigger=active&&!!best?.tested;
  const holdNow=active&&hold.ready;
  const tier=ticket?0:trigger?1:best?.touch&&!best.caution?2:best?.touch?3:best?.eligible?4:best?5:L.momentum?6:7;
  return {...r,plans,best,ticket,trigger,hold,holdNow,tier,active,scan:decision?.nextCondition||decision?.reason,
   status:decision?.finalStatus,shortLabel:ticket?(ticket.status==='PROBE'?'Scanner thăm dò':'Scanner có vé'):
    trigger?'Khớp kiểm định':best?.touch?(best.caution?'Chạm vùng · rủi ro cao':'Chạm vùng thử'):best?.eligible?'Chờ điểm vào':
    best?'Thiếu điều kiện':L.momentum?'Có đà · chờ điểm vào':'Chưa báo'};
 });
}
export const byShort=(a,b)=>a.tier-b.tier||Math.abs(a.best?.gap??Infinity)-Math.abs(b.best?.gap??Infinity)||
 (a.best?.risk?.rate??Infinity)-(b.best?.risk?.rate??Infinity)||b.location.value-a.location.value||a.symbol.localeCompare(b.symbol);
const priority={ready:0,low:1,watch:2,weak:3,missing:4};
export const byHold=(a,b)=>priority[a.hold.kind]-priority[b.hold.kind]||a.hold.gaps.length-b.hold.gaps.length||
 Math.abs(a.hold.gap??Infinity)-Math.abs(b.hold.gap??Infinity)||b.location.value-a.location.value||a.symbol.localeCompare(b.symbol);
