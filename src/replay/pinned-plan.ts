import type {Analysis,Feed,Settings,Ticket} from '../model';
import {ticketEconomics} from '../entry-pricing';
import {vnDateFromUnix as day} from '../quant/dates';
import {closedDaily} from '../money-flow/pack';
import {openingOverMax} from '../desk/session-plan-review';
export interface PinnedPlan {symbol:string;asOf:string;source:string;settings:Settings;playbookId:string;name:string;trigger:string;ticket:Ticket}
export function pinPlan(a:Analysis,s:Settings,playbookId=a.primaryId):PinnedPlan|null {
 const p=a.playbooks.find(p=>p.id===playbookId),t=p?.ticket;if(!p||!t||(t.pricing&&!t.pricing.zone))return null;
 return structuredClone({symbol:a.row.symbol,asOf:a.feed.sessionDate,source:a.feed.source,settings:s,playbookId:p.id,name:p.name,trigger:p.trigger,ticket:t});
}
function pinnedNextOpening(pin:PinnedPlan,feed:Feed,benchmark:Feed|undefined,asOf:string) {
 if(!benchmark||/DEMO/i.test(feed.source)!==/DEMO/i.test(benchmark.source))return null;
 const market=closedDaily(benchmark.candles,benchmark.fetchedAt);
 const base=market.findIndex(b=>day(b.time)===pin.asOf);
 if(base<0||!market[base+1])return null;
 const session=day(market[base+1].time);
 if(session>asOf)return null;
 const bar=closedDaily(feed.candles,feed.fetchedAt).find(b=>day(b.time)===session);
 const open=bar&&bar.volume>0&&Number.isFinite(bar.open)&&bar.open>0?bar.open:null;
 const overMax=open==null?null:openingOverMax(open,pin.ticket.maxBuyPrice);
 return {session,open,overMax};
}

export function reviewPinnedPlan(pin:PinnedPlan,feed:Feed,current:Analysis,s:Settings,benchmark?:Feed){
 const t=pin.ticket,low=t.pricing?.zone?.low??t.low,asOf=current.feed.sessionDate;
 if(current.row.symbol!==pin.symbol||asOf<pin.asOf)return {status:'UNAVAILABLE',reason:'Chọn đúng mã và phiên từ ngày ghim trở đi.',events:[] as {date:string;kind:string}[],samePlan:false,cap:Math.min(t.high,t.maxBuyPrice),rr:0,nextOpen:null};
 const c=feed.candles.filter(b=>day(b.time)>pin.asOf&&day(b.time)<=asOf),cap=Math.min(t.high,t.maxBuyPrice),p=current.row.price;
 const events=c.flatMap(b=>{const date=day(b.time),kinds=[];if(b.low<=t.sl)kinds.push('CHẠM/THỦNG SL');if(b.high>=t.tp1)kinds.push('CHẠM TP1');if(cap>=low&&b.low<=cap&&b.high>=low)kinds.push('GIAO VÙNG GIÁ HỢP LỆ');return kinds.map(kind=>({date,kind}));});
 const stopped=events.some(e=>e.kind==='CHẠM/THỦNG SL'),passed=events.some(e=>e.kind==='CHẠM TP1');
 const origin=feed.candles.findIndex(b=>day(b.time)===(t.planSession??pin.asOf)),end=feed.candles.findIndex(b=>day(b.time)===asOf),expired=t.validForBars!=null&&origin>=0&&end-origin>t.validForBars;
 const changed=JSON.stringify(pin.settings)!==JSON.stringify(s)||pin.source!==current.feed.source;
 const samePlan=current.ticket?.planId!=null&&t.planId!=null?current.ticket.planId===t.planId:current.primaryId===pin.playbookId&&!!current.ticket&&['low','high','sl','tp1','tp2'].every(k=>current.ticket![k as keyof Ticket]===t[k as keyof Ticket]);
 const status=changed?'CONFIG_CHANGED':stopped?'INVALIDATED':expired?'EXPIRED':passed?'TARGET_TOUCHED':cap<low?'NO_EXECUTABLE_PRICE':p<low?'BELOW_ZONE':p<=cap?'IN_ZONE':'ABOVE_CAP';
 const reason=changed?'Nguồn hoặc cấu hình khác lúc ghim; các mốc cũ chỉ để đối chiếu.':stopped?'Kế hoạch cũ đã vi phạm SL trong khoảng theo dõi; không hồi sinh khi giá hồi lại.':expired?'Đã hết kỳ hạn của sự kiện cũ; kế hoạch mới phải có ngày/ID khác.':passed?'Giá đã chạm mục tiêu cũ; cần đánh giá kế hoạch mới nếu muốn mở mới.':cap<low?'Ngay lúc ghim đã không có giá mua trong entry đạt đồng thời R:R và biên giá; chạm entry sau đó chưa sửa được điều này.':p<low?'Chưa lấy lại vùng vào cũ.':p<=cap?'Giá đóng cửa nằm trong vùng/cap đã ghim. Đọc trigger và xác nhận hiện tại bên dưới; chưa khẳng định có lệnh khớp.':'Giá đóng cửa vượt cap cũ; mốc ghim không được nâng theo giá.';
 const nextOpen=changed||feed.source!==pin.source?null:pinnedNextOpening(pin,feed,benchmark,asOf);
 return {status,reason,events,samePlan,cap,rr:ticketEconomics(t,p,pin.settings)?.netRR??0,nextOpen};
}
