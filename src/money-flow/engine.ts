import type {Candle} from '../quant/types';
import {computeFeatures} from '../quant/indicators';
import type {Features} from '../quant/indicators';
// Exact VN session keys, allocation-light for 400-symbol and event-study loops.
const day=(time:number)=>Math.floor((time+7*3600)/86400);
import {rangeAt,rangeEvent,mean} from './range';
import type {Scale,TradingRange} from './range';
export const FLOW_LABELS={LEADING:'Leading · được hỗ trợ',RESTING:'Leader đang nghỉ',ABSORPTION:'Dấu hiệu hấp thụ cung',SUPPLY_TEST:'Test cung có phản ứng giữ giá',BREAKOUT:'Breakout cần theo dõi',SHAKEOUT:'Có khả năng rũ bỏ · chờ xác nhận',WEAKENING:'Đang suy yếu',DISTRIBUTION:'Dấu hiệu phân phối',HIGH_RISK:'Biến động / rủi ro cao'} as const;
export type FlowTag=keyof typeof FLOW_LABELS;
export interface Evidence {family:'STRUCTURE'|'REACTION'|'RELATIVE'|'FLOW'|'RISK';text:string;at:number}
export interface FlowRead {ready:boolean;asOf:number|null;horizon:number;scale:Scale;tags:FlowTag[];support:Evidence[];against:Evidence[];range:TradingRange|null;event:string;cmf:number|null;cmfDelta:number|null;obvBalance:number|null;adBalance:number|null;mfi:number|null;rs:number|null;returnPct:number|null;rvol:number|null;dryRatio:number|null;stretch:number|null;avgValue:number|null;illiquidity:number|null;improvement:string;confirm:string;invalidate:string;newBuy:string;held:string;limitations:string[];evidenceLevel:string;signalAge:number|null;rangeChange:string}
export function relativeReturn(c:Candle[],bench:Candle[],i:number,h:number):number|null {
 if(i<h)return null;const map=new Map(bench.map(b=>[day(b.time),b.close]));
 // Exact daily/weekly endpoint coverage: no backward fill, no interpolated holiday bars.
 const w=c.slice(i-h,i+1);if(w.some(b=>!map.has(day(b.time))))return null;
 const end=map.get(day(c[i].time))!,start=map.get(day(c[i-h].time))!;
 return (c[i].close/c[i-h].close/(end/start)-1)*100;
}
export function flowAt(c:Candle[],bench:Candle[]=[],horizon=20,scale:Scale='MEDIUM',at=c.length-1,features?:Features):FlowRead {
 const empty:FlowRead={ready:false,asOf:c[at]?.time??null,horizon,scale,tags:[],support:[],against:[],range:null,event:'NONE',cmf:null,cmfDelta:null,obvBalance:null,adBalance:null,mfi:null,rs:null,returnPct:null,rvol:null,dryRatio:null,stretch:null,avgValue:null,illiquidity:null,improvement:'Chưa đủ lịch sử so sánh',confirm:'Chờ đủ lịch sử và cấu trúc',invalidate:'Chưa có luận điểm',newBuy:'Chưa có kế hoạch long',held:'Đối chiếu SL gốc; chưa có tín hiệu mới',limitations:[],evidenceLevel:'CHƯA ĐỦ',signalAge:null,rangeChange:'Chưa có vùng so sánh'};
 if(at<Math.max(60,horizon+5)||!c[at])return empty;
 const f=features??computeFeatures(c.slice(0,at+1)),b=c[at],ma20=f.ma20[at],ma50=f.ma50[at],atr=f.atr14[at];
 const vol=mean(c.slice(at-20,at).map(b=>b.volume)),rvol=vol>0?b.volume/vol:null,cmf=f.cmf20[at],old=f.cmf20[at-5],cmfDelta=cmf!=null&&old!=null?cmf-old:null;
 const r=rangeAt(c,at,scale),previous=rangeAt(c,at-5,scale),event=rangeEvent(c,at,r),rs=relativeReturn(c,bench,at,horizon),ret=(b.close/c[at-horizon].close-1)*100;
 const bars=c.slice(at-19,at+1),total=bars.reduce((s,b)=>s+b.volume,0),obvBalance=total>0?(f.obv[at]-f.obv[at-20])/total:null;
 const adBalance=total>0?bars.reduce((s,b)=>s+(b.high>b.low?(2*b.close-b.high-b.low)/(b.high-b.low):0)*b.volume,0)/total:null;
 const dryRatio=vol>0?mean(c.slice(at-4,at+1).map(b=>b.volume))/vol:null;
 const loc=b.high>b.low?(b.close-b.low)/(b.high-b.low):.5,stretch=atr&&ma20?(b.close-ma20)/atr:null;
 const avgValue=mean(bars.map(b=>b.close*b.volume)),ill=bars.map((x,j)=>{const i=at-19+j;return x.volume>0?Math.abs(x.close/c[i-1].close-1)/(x.close*x.volume/1e9):null;}).filter((v):v is number=>v!=null);
 const support:Evidence[]=[],against:Evidence[]=[],tags:FlowTag[]=[];
 const add=(to:Evidence[],family:Evidence['family'],text:string,i=at)=>to.push({family,text,at:c[i].time});
 const up=ma20!=null&&ma50!=null&&b.close>ma50&&ma20>ma50&&f.ma50[at-5]!=null&&ma50>=f.ma50[at-5]!;
 if(up)add(support,'STRUCTURE','Giá > MA50, MA20 > MA50 và MA50 không giảm so 5 nến trước');else add(against,'STRUCTURE','Chưa có đồng thuận xu hướng MA20/50');
 if(rs!=null){add(rs>0?support:against,'RELATIVE',`RS${horizon} so VNINDEX: ${rs.toFixed(2)}%`);}else add(against,'RELATIVE','Thiếu toàn bộ phiên chung để xác nhận sức mạnh tương đối');
 if(cmf!=null)add(cmf>.05?support:cmf<-.05?against:support,'FLOW',`CMF20 ${cmf.toFixed(2)}; Δ5 ${cmfDelta?.toFixed(2)??'N/A'}; OBV20 ${obvBalance?.toFixed(2)??'N/A'} (cùng nhóm bằng chứng)`);
 const reactions=c.slice(at-4,at+1).flatMap((x,j)=>{const k=at-4+j,base=mean(c.slice(k-20,k).map(v=>v.volume)),a=f.atr14[k];return base>0&&a&&r&&x.low<=r.low+r.tolerance&&x.low>=r.low-r.tolerance&&x.close>=r.low&&x.close>=c[k-1].close*.995&&x.high>x.low&&(x.close-x.low)/(x.high-x.low)>=.6&&x.volume/base>=1.3&&(x.high-x.low)<=a*1.3?[k]:[];});
 if(reactions.length>=2){tags.push('ABSORPTION');add(support,'REACTION',`${reactions.length}/5 nến: volume ≥1.3×, tiến triển xuống hạn chế, giữ đáy vùng và đóng ≥60% biên; proxy hấp thụ`,reactions.at(-1)!);}
 if(up&&rs!=null&&rs>0&&cmf!=null&&cmf>.05)tags.push('LEADING');
 if(up&&rs!=null&&rs>0&&r&&dryRatio!=null&&dryRatio<.75&&b.close>=r.low&&Math.abs(b.close/c[at-5].close-1)<.04){tags.push('RESTING');add(support,'REACTION','5 nến nghỉ <4%, volume5 <75% volume20 trước, giữ biên dưới');}
 if(event==='SPRING_CANDIDATE'){tags.push('SHAKEOUT');add(support,'REACTION','Xuyên hỗ trợ rồi đóng lại trên biên, vị trí đóng ≥65%; chưa xác nhận rũ bỏ');}
 if(event==='SOS'){tags.push('BREAKOUT');add(support,'REACTION','Vượt biên đã kiểm thử với RVOL ≥1.3 và đóng ≥65% biên');}
 let signalAge:number|null=tags.length?0:null;
 // Each past event uses its own frozen, then-known boundary; never today's box.
 for(let k=Math.max(60,at-10);k<at;k++){
  const prior=rangeAt(c,k,scale),ev=rangeEvent(c,k,prior);if(!prior)continue;
  const after=c.slice(k+1,at+1);
  if(ev==='SOS'&&b.close<prior.high-prior.tolerance*.3){tags.push('WEAKENING');add(against,'REACTION','Breakout trong 10 nến đã đóng trở lại dưới biên cũ',k);signalAge=at-k;}
  const reference=ev==='SOS'?prior.high:ev==='SPRING_CANDIDATE'?prior.low:null;
  if(reference!=null&&at-k>=2&&after.every(x=>x.close>=reference-prior.tolerance*.3)&&b.low<=reference+prior.tolerance&&b.low>=reference-prior.tolerance&&b.close>c[at-1].close&&b.close>b.open&&rvol!=null&&rvol<.8&&b.volume>0&&b.high>b.low&&b.volume<c[k].volume){tags.push('SUPPLY_TEST');add(support,'REACTION',`Test vùng sự kiện ${at-k} nến trước: volume <80% bình quân, đáy giữ biên và đóng phục hồi`,k);signalAge=at-k;}
 }
 const down=ma20!=null&&ma50!=null&&b.close<ma20&&b.close<ma50;
 if(down){tags.push('WEAKENING');add(against,'STRUCTURE','Giá mất cả MA20 và MA50');}
 const sellBars=bars.slice(-5).filter((x,j)=>x.close<c[at-5+j].close&&x.high>x.low&&(x.close-x.low)/(x.high-x.low)<=.35&&vol>0&&x.volume>=vol*1.3);
 if(down&&cmf!=null&&cmf<-.05&&sellBars.length>=2){tags.push('DISTRIBUTION');add(against,'REACTION',`${sellBars.length}/5 nến giảm volume lớn, đóng thấp; mất MA20/50 + CMF âm`);}
 if((stretch!=null&&stretch>3)||(atr!=null&&atr/b.close>.06)||avgValue<5e8||b.volume===0){tags.push('HIGH_RISK');add(against,'RISK',`Kéo dài >3 ATR, ATR/giá >6%, hoặc GTGD xấp xỉ20 <0.5 tỷ / không có khớp lệnh`);}
 const low=r?.low??ma50,high=r?.high??null;
 const confirm=high!=null?`Chờ đóng vượt ${high.toFixed(0)} VNĐ, volume ≥1.3× bình quân20 trước; hoặc retest giữ biên với volume thấp rồi phục hồi.`:'Chờ hình thành vùng giá được kiểm thử; chưa có mốc breakout đáng tin.';
 const invalidate=low!=null?`Đóng dưới ${low.toFixed(0)} VNĐ${r?' trừ dung sai '+r.tolerance.toFixed(0):' (MA50)'} làm suy yếu luận điểm; SL gốc của vị thế vẫn ưu tiên.`:'Chưa có hỗ trợ xác nhận để đặt mốc phủ định.';
 const families=new Set(support.filter(x=>x.family!=='FLOW'||(cmf??0)>.05).map(x=>x.family));
 return {...empty,ready:true,asOf:b.time,tags:[...new Set(tags)],support,against,range:r,event,cmf,cmfDelta,obvBalance,adBalance,mfi:total>0?f.mfi14[at]:null,rs,returnPct:ret,rvol,dryRatio,stretch,avgValue,illiquidity:ill.length===20?mean(ill):null,improvement:cmfDelta==null?'Chưa đủ dữ liệu':cmfDelta>.05?'CMF đang cải thiện so 5 nến trước':cmfDelta<-.05?'CMF đang suy yếu so 5 nến trước':'CMF chưa thay đổi rõ so 5 nến trước',confirm,invalidate,newBuy:tags.includes('HIGH_RISK')||tags.includes('DISTRIBUTION')?'Ưu tiên chờ giảm rủi ro và cấu trúc mới; chưa có lệnh mua từ nhãn dòng tiền.':`Theo dõi có điều kiện. ${confirm} Chỉ xét ticket T+ còn hợp lệ và đủ dư địa sau phí.`,held:`Theo dõi khả năng giữ hỗ trợ; ${invalidate} Không tăng vị thế chỉ vì CMF dương.`,limitations:['OHLCV không xác định tổ chức/cá nhân; rủi ro cao không định danh người đầu cơ.','CMF và A/D dùng cùng CLV; MFI/OBV cùng giá-volume, không cộng thành phiếu độc lập.','GTGD dùng close điều chỉnh × volume: xấp xỉ, không phải tiền mua ròng; ILLIQ là proxy theo tỷ VNĐ.'],evidenceLevel:families.size>=3?'NHIỀU NHÓM ĐỒNG THUẬN':families.size>=2?'CÓ HỖ TRỢ':'YẾU / CHƯA ĐỦ',signalAge:signalAge??(tags.length?0:null),rangeChange:r&&previous?Math.abs(r.low-previous.low)<=r.tolerance&&Math.abs(r.high-previous.high)<=r.tolerance?'Biên ổn định so 5 nến trước':'Biên đã đổi so 5 nến trước':r?'Vùng mới / chưa có vùng so sánh':'Chưa xác nhận trading range'};
}
