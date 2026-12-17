import {playbookIsLead,familyIsLead,SMART_FAMILIES} from '../strategy-profile';
import type {Analysis,Feed,Settings} from '../model';
import type {Playbook} from '../execution';
import {marketInternals} from '../desk/market-health';
import {SMART_PRESETS,SMART_WATCH} from '../smart-filters';
import {turnover20} from '../scanner-sort';
import {closedDaily} from '../money-flow/pack';
import {vnDateFromUnix as day} from '../quant/dates';

export type WatchGroup='READY'|'RETEST'|'TRIGGER'|'PREPARE'|'MARKET'|'DISABLED';
export const WATCH_NAMES:Record<WatchGroup,string>={READY:'Đã đủ điều kiện riêng',RETEST:'Canh giá về vùng',TRIGGER:'Chờ xác nhận',PREPARE:'Nền đang chuẩn bị',MARKET:'Chờ thị trường ổn định',DISABLED:'Ngược xu hướng đang tắt'};
export interface NextWatch {strength?:number|null;symbol:string;group:WatchGroup;name:string;reason:string;confirm:string;invalidate:string;low:number|null;cap:number|null;stop:number|null;distance:number|null;value20:number;session:string}
const marketBlock=(s:string)=>/VNINDEX|[Tt]hị trường/.test(s)&&!/phân kỳ|cung áp đảo|dữ liệu|cũ|lịch sử|thiếu/i.test(s);
/** Shortlist is a plan to observe, not a relaxation of decide(). No score threshold or forced count. */
export function nextWatch(analyses:Analysis[],feeds:Record<string,Feed>,settings?:Settings):NextWatch[]{
 const out:NextWatch[]=[];
 for(const a of analyses){
  if(a.row.status!=='OK'||a.row.sessionLagDays>3||a.feed.sessionDate!==feeds.VNINDEX?.sessionDate||!(a.feed.candles.at(-1)!.volume>0))continue;
  const candidates:NextWatch[]=[];
  for(const p of a.playbooks??[]){
   if(!playbookIsLead(p,settings))continue;
   const t=p.ticket;if(!p.candidate||!t||['INVALIDATED','TARGET_PASSED'].includes(t.state)||p.decision==='EXTENDED'||p.blockers.some(x=>!marketBlock(x)))continue;
   const cap=Math.min(t.high,t.maxBuyPrice),low=t.pricing?.zone?.low??t.low;if((t.pricing&&!t.pricing.zone)||cap<low||a.row.price<=t.sl||a.row.price>=t.tp1)continue;
   const distance=(a.row.price/cap-1)*100,below=(low/a.row.price-1)*100;
   if(distance>5||below>5)continue; // A distant/expired idea is not a near-session candidate.
   const group:WatchGroup=p.blockers.length?'MARKET':p.decision==='COUNTERTREND_OFF'?'DISABLED':['BUY_NOW','PROBE'].includes(p.decision)?'READY':a.row.price>cap?'RETEST':'TRIGGER';
   candidates.push({strength:a.strength?.score??null,symbol:a.row.symbol,group,name:p.name,reason:p.reason,confirm:p.trigger+(t.blockingResistance?` Cần vượt cản có phản ứng cung ${t.blockingResistance.low.toFixed(0)}–${t.blockingResistance.high.toFixed(0)} và xác nhận theo setup.`:'')+(group==='RETEST'?' Giá phải trở lại vùng và xác nhận lại, không đặt mua tự động tại cap.':group==='MARKET'?' Cần thị trường qua điều kiện chặn của chiến thuật.':group==='DISABLED'?' Chỉ xét nếu chủ động cho phép; không tự bật thăm dò.':''),invalidate:`Mất SL ${t.sl.toFixed(0)}; tới TP1 ${t.tp1.toFixed(0)} hoặc giá vượt cap thì kế hoạch mua mới phải đánh giá lại.`,low,cap,stop:t.sl,distance,value20:turnover20(a),session:a.feed.sessionDate});
  }
  const supply=a.vsa!=='DISTRIBUTION'&&(a.rvol!=null&&a.rvol>=1.5&&a.feed.candles.at(-1)!.close<a.feed.candles.at(-1)!.open&&(a.feed.candles.at(-1)!.close-a.feed.candles.at(-1)!.low)/Math.max(1,a.feed.candles.at(-1)!.high-a.feed.candles.at(-1)!.low)<=.3);
  if(!supply)for(const preset of SMART_PRESETS){
   const r=a.smartSnapshot?.reads.D[preset.id];if(!familyIsLead(SMART_FAMILIES[preset.id],settings)||!SMART_WATCH.has(preset.id)||!r?.buy||r.trigger||r.stop!=null&&a.row.price<=r.stop)continue;
   // A closed preparation may already have failed inside today's unclosed candle.
   if(r.knownAt<a.feed.sessionDate&&r.stop!=null&&a.feed.candles.at(-1)!.low<=r.stop)continue;
   candidates.push({strength:a.strength?.score??null,symbol:a.row.symbol,group:'PREPARE',name:preset.name,reason:r.reason,confirm:r.next,invalidate:r.stop!=null?`Mất mốc cấu trúc ${r.stop.toFixed(0)} thì hủy; cần setup mới. Đây là mốc theo dõi, chưa có ticket được phép mua.`:'Mất điều kiện chuẩn bị thì loại; chưa có SL/entry được phép mua.',low:null,cap:null,stop:r.stop,distance:null,value20:turnover20(a),session:r.asOf});
  }
  const order:WatchGroup[]=['READY','RETEST','TRIGGER','PREPARE','MARKET','DISABLED'];
  const best=candidates.sort((x,y)=>order.indexOf(x.group)-order.indexOf(y.group)||Math.abs(x.distance??Infinity)-Math.abs(y.distance??Infinity)||x.name.localeCompare(y.name))[0];if(best)out.push(best);
 }
 const order:WatchGroup[]=['READY','RETEST','TRIGGER','PREPARE','MARKET','DISABLED'];
 return out.sort((x,y)=>order.indexOf(x.group)-order.indexOf(y.group)||(y.strength??-1)-(x.strength??-1)||Math.abs(x.distance??Infinity)-Math.abs(y.distance??Infinity)||y.value20-x.value20||x.symbol.localeCompare(y.symbol));
}
export type BriefState='WAIT_SCAN'|'INCOMPLETE'|'EARLY'|'STALE'|'DEFENSIVE'|'WAIT_ENTRY'|'CAUTIOUS'|'SELECTIVE';
export function sessionBrief(analyses:Analysis[],feeds:Record<string,Feed>,s:Settings,scope:string[],working:boolean,now=Date.now()){
 const scoped=analyses.filter(a=>scope.includes(a.row.symbol)&&a.feed===feeds[a.row.symbol]);
 const market=marketInternals(working||!scoped.length?{}:feeds,scope),coverage=scope.length?scoped.length/scope.length:0;
 const buy=scoped.filter(a=>a.decision==='BUY_NOW').length,probe=scoped.filter(a=>a.decision==='PROBE').length;
 const early=scope.some(symbol=>feeds[symbol]&&closedDaily(feeds[symbol].candles,feeds[symbol].fetchedAt).length<feeds[symbol].candles.length)||!!feeds.VNINDEX&&closedDaily(feeds.VNINDEX.candles,feeds.VNINDEX.fetchedAt).length<feeds.VNINDEX.candles.length;
 const b50=market.breadth.find(b=>b.period===50)!,small=b50.n<10||scope.length>0&&b50.n/scope.length<.7;
 const rawSession=feeds.VNINDEX?.sessionDate??null,lag=rawSession?(Date.parse(day(now/1000))-Date.parse(rawSession))/86400000:Infinity;
 const fragile=market.matured>=10&&market.failed/market.matured>=.5;
 let state:BriefState,title:string,action:string;
 if(working||!scoped.length){state='WAIT_SCAN';title=scoped.length?'Đang hoàn tất phân tích':'Quét để lập kế hoạch phiên tới';action='Kết luận sẽ cập nhật khi lượt phân tích hoàn tất; không quyết định từ một phần danh sách.';}
 else if(coverage<.8||!feeds.VNINDEX||market.regime==='UNKNOWN'||small){state='INCOMPLETE';title='Chưa đủ phạm vi để kết luận chung';action='Xem từng mã đã có kết quả; chưa suy ra nên mở rộng mua hay chuyển toàn bộ sang tiền mặt.';}
 else if(lag>3){state='STALE';title='Snapshot đã cũ — quét lại trước khi quyết định';action='Giữ ngày nguồn gốc; không dùng nhãn của phiên cũ như quyền mua ở giá hiện tại.';}
 else if(early){state='EARLY';title='Kết luận tạm thời — cần lượt giá đã chốt';action=`Giá nguồn ${rawSession??'N/A'} còn có nến chưa chốt tại thời điểm tải. Bối cảnh đã chốt là ${market.session??'N/A'}; tải lại sau16h để đánh giá phiên mới.`;}
 else if(market.regime==='STRONG_BEAR'||b50.pct!=null&&b50.pct<=30&&(market.delta50??0)<0&&market.newLow20>market.newHigh20){state='DEFENSIVE';title='Ưu tiên giữ tiền dành cho lệnh mới';action='Bối cảnh phòng thủ: chưa mở rộng vị thế T+. Đợi thị trường giữ lại hỗ trợ và độ rộng cải thiện; quản trị từng mã đang nắm theo kế hoạch riêng.';}
 else if(buy+probe===0){state='WAIT_ENTRY';title='Chưa mở mua mới — chuẩn bị danh sách chờ';action=market.delta50!=null&&market.delta50>0?'Độ rộng đang cải thiện nhưng chưa có ticket đạt điều kiện tại giá hiện có. Giữ phần vốn chưa dùng, canh retest hoặc xác nhận mới.':'Chưa có ticket thực thi; giữ phần vốn chưa dùng và chỉ theo dõi các mốc xác nhận/phủ định bên dưới.';}
 else if(!buy||market.regime==='BEAR'||fragile||(b50.pct??0)<50||market.index5!=null&&market.index5>0&&(market.delta50??0)<=0&&(b50.pct??0)<60){state='CAUTIOUS';title='Chọn lọc, chưa tăng mức rủi ro';action='Có cơ hội riêng lẻ nhưng bối cảnh còn hạn chế. Chỉ xem ticket đang hợp lệ; thăm dò dùng ngân sách giảm theo engine, không tăng vốn vì sợ bỏ lỡ.';}
 else {state='SELECTIVE';title='Có thể xem xét mở mới có chọn lọc';action='Có ticket đạt điều kiện và bối cảnh không kích hoạt nhánh phòng thủ. Kiểm tra lại giá đặt lệnh, cap, SL, phí và rủi ro dùng chung; không mua toàn danh sách.';}
 const reasons=Object.entries(scoped.reduce((acc,a)=>({...acc,[a.decision]:(acc[a.decision]??0)+1}),{} as Record<string,number>)).sort((a,b)=>b[1]-a[1]);
 return {state,title,action,market,coverage,done:scoped.length,scope:scope.length,buy,probe,early,rawSession,reasons,watch:working?[]:nextWatch(scoped,feeds,s),risk:s.risk};
}
