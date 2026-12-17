import {dailyAtr,supportStop} from '../risk-levels';
import {darvasAt,boxState} from '../structure/boxes.mjs';
import {closedDaily} from '../money-flow/pack';
import {smcSwingPercent,smcSwingFraction,DEFAULT_SMC_SWING_PCT} from '../quant/smc-config';
import {activeDivergences} from '../quant/divergence-policy';
import {vnDateFromUnix} from '../quant/dates';
import {resample} from '../quant/indicators.ts';
import {prepareFrame,ruleAt,wyckoffAt} from '../research.ts';
import {bandRead} from '../technical.ts';
import {significantZigZag} from '../quant/smc.ts';

export const HOLD_ICHI={tenkanPeriod:9,kijunPeriod:17,spanBPeriod:26,displacement:26};
export const HOLD_FAMILIES=['MA','ICHIMOKU','SMC','BB','RSI','MACD','MFI','CMF','WYCKOFF','CONFLUENCE'];
const date=t=>vnDateFromUnix(t);
// Missing holiday calendars: a shortened period becomes known at the first close
// of the following period. Never release a Thursday aggregate on Thursday merely
// because a future Friday happens to be absent from the full dataset.
function calendarEnd(time,frame){
 const d=new Date(date(time)+'T12:00:00Z');
 if(frame==='W')return d.getUTCDay()===5;
 const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0,12));
 while(last.getUTCDay()===0||last.getUTCDay()===6)last.setUTCDate(last.getUTCDate()-1);
 return date(time)===last.toISOString().slice(0,10);
}
export function closedFrameSeries(daily,frame,clock=Date.now()){
 if(!['W','M'].includes(frame))throw Error('Hold hỗ trợ khung W hoặc M.');
 const closed=closedDaily(daily,clock);
 const all=resample(closed,frame==='W'?'week':'month'),index=new Map(closed.map((b,i)=>[b.time,i])),bars=[],available=[];
 for(let j=0;j<all.length;j++){
  const b=all[j],end=index.get(b.time),known=calendarEnd(b.time,frame)?end:j<all.length-1?end+1:null;
  if(known==null)continue;bars.push(b);available.push(known);
 }
 return {bars,available,pending:closed!==daily||all.length>bars.length};
}
const cache=new WeakMap();
export function holdWyckoff(bars){
 const primary=wyckoffAt(bars);
 const read=primary.low!=null?primary:wyckoffAt(bars,bars.length-1,40,'SHORT');
 const darvas=boxState(bars,darvasAt(bars,60));
 const boxText=darvas?' Darvas '+darvas.low.toLocaleString('vi-VN')+' – '+darvas.high.toLocaleString('vi-VN')+' đ · '+darvas.state+'.':'';
 if(read.low==null){
  const missing=bars.length<22;
  return {...read,darvas,eligible:missing?null:false,reason:(missing?
   'Có '+bars.length+'/22 nến đã đóng để bắt đầu kiểm tra nền ngắn.':
   'Đã xét nền trung hạn và nền ngắn. Chưa tìm được hai lần kiểm thử ở mỗi biên.')+boxText};
 }
 let phase=read.phase;
 if(phase==='RANGE'&&read.event==='SPRING_CANDIDATE'&&read.flow>0)phase='ACCUMULATION_CANDIDATE';
 if(phase==='RANGE'&&read.event==='UPTHRUST_CANDIDATE'&&read.flow<0)phase='DISTRIBUTION_CANDIDATE';
 if(phase==='RANGE'&&read.flow>0&&bars.length>=25){
  for(let age=1;age<=3;age++){
   const spring=bars[bars.length-1-age],after=bars.slice(-age);
   const prior=wyckoffAt(bars,bars.length-1-age,40,primary.low!=null?'MEDIUM':'SHORT');
   if(prior.event!=='SPRING_CANDIDATE'||prior.startTime!==read.startTime||prior.low!==read.low)continue;
   if(spring.low<read.low&&spring.close>=read.low&&after.every(b=>b.low>=read.low)&&after.at(-1).close>spring.high){
    phase='ACCUMULATION_CANDIDATE';
    return {...read,darvas,phase,eligible:true,reason:read.reason+' Lấy lại đáy, giữ biên rồi đóng vượt đỉnh nến rũ trong 1–3 nến; flow dương.'+boxText};
   }
  }
 }
 return {...read,darvas,phase,eligible:phase==='ACCUMULATION_CANDIDATE'||phase==='MARKUP',reason:read.reason+boxText+
  (phase==='ACCUMULATION_CANDIDATE'?' Spring trong nền và dòng tiền 20 nến dương.':phase==='DISTRIBUTION_CANDIDATE'?' Upthrust trong nền và dòng tiền 20 nến âm.':'')};
}
export function holdFrameAnalysis(daily,config={},clock=Date.now()){
 const closed=closedDaily(daily,clock),excluded=closed!==daily;
 const swing=smcSwingPercent(config),key=swing+':'+excluded,configWithSwing={...HOLD_ICHI,smcSwingPct:swing};let bySwing=cache.get(daily);if(!bySwing){bySwing=new Map();cache.set(daily,bySwing);}if(bySwing.has(key))return bySwing.get(key);
 const frames={};
 for(const frame of ['W','M']){
  const series=closedFrameSeries(closed,frame,clock),c=series.bars,i=c.length-1;
  const pending=excluded||series.pending;
  if(i<0){frames[frame]={frame,bars:0,score:null,coverage:0,terms:[],signals:[],levels:[],pending,asOf:null};continue;}
  const pack=prepareFrame(c,frame,configWithSwing),b=c[i],band=bandRead(c),w=holdWyckoff(c),zz=significantZigZag(c,smcSwingFraction(configWithSwing)),hs=zz.filter(p=>p.kind==='H'),ls=zz.filter(p=>p.kind==='L');
  const lastH=hs.at(-1),lastL=ls.at(-1),structure=hs.length>=2&&ls.length>=2?(lastH.price>hs.at(-2).price&&lastL.price>ls.at(-2).price?'HH_HL':lastH.price<hs.at(-2).price&&lastL.price<ls.at(-2).price?'LH_LL':'RANGE'):null;
  const get=p=>pack.ma[p][i]??null,m9=get(9),m20=get(20),m50=get(50),m200=get(200),kj=i>=16?(Math.max(...c.slice(-17).map(b=>b.high))+Math.min(...c.slice(-17).map(b=>b.low)))/2:null;
  const cloudTop=pack.cloudTop[i]??null,cloudBot=pack.cloudBot[i]??null;
  const recent=activeDivergences(c,pack.divergences,i),bull=recent.filter(e=>e.kind.startsWith('bull')),bear=recent.filter(e=>e.kind.startsWith('bear'));
  const signals=HOLD_FAMILIES.map(family=>({family,...ruleAt(pack,i,family,configWithSwing,2)}));
  const span=lastH&&lastL?lastH.price-lastL.price:0,ote=span>0&&lastH.i>lastL.i?{low:lastH.price-span*.786,high:lastH.price-span*.618}:null;
  const terms=[['MA9/20 thuận xu hướng',m20!=null&&m9!=null?b.close>m20&&m9>=m20:null,20],['Ichimoku: trên Kijun và Kumo',kj!=null&&cloudTop!=null?b.close>=kj&&b.close>=cloudTop:null,20],['SMC: cấu trúc HH/HL',structure==null?null:structure==='HH_HL',20],['BB: nền MA9 nén hoặc breakout',band.percentile==null?null:(band.squeeze&&band.maBase)||signals.find(x=>x.family==='BB').buy,15],['Phân kỳ: dương, không có âm mới hơn',i<35?null:bull.length>0&&(!bear.length||bull.at(-1).confirmedAt>bear.at(-1).confirmedAt),15],['Wyckoff: tích lũy / markup',w.eligible,10]];
  const coverage=terms.filter(x=>x[1]!=null).reduce((s,x)=>s+x[2],0),points=terms.filter(x=>x[1]===true).reduce((s,x)=>s+x[2],0),levels=[];
  for(const [label,value] of [['MA9',m9],['MA20',m20],['MA50',m50],['MA200',m200],['Tenkan',pack.tenkan[i]],['Kijun',kj],['DG65',pack.dg65[i]],['DG129',pack.dg129[i]],['Kumo trên',cloudTop],['Kumo dưới',cloudBot],['Swing high',lastH?.price],['Swing low',lastL?.price]])if(value>0)levels.push({label,frame,value,role:b.close>=value?'SUPPORT':'RESISTANCE',distancePct:(b.close/value-1)*100});
  if(ote){levels.push({label:'Fib OTE 78.6%',frame,value:ote.low,role:b.close>=ote.low?'SUPPORT':'RESISTANCE',distancePct:(b.close/ote.low-1)*100},{label:'Fib OTE 61.8%',frame,value:ote.high,role:b.close>=ote.high?'SUPPORT':'RESISTANCE',distancePct:(b.close/ote.high-1)*100});}
  frames[frame]={frame,bars:c.length,asOf:date(b.time),pending,score:coverage>=60?points:null,coverage,terms,signals,levels,structure,ote,wyckoff:w,band,divergences:recent,price:b.close,accumulating:(band.squeeze&&band.maBase)||w.phase==='ACCUMULATION_CANDIDATE',above20:m20!=null?b.close>m20:null};
 }
 const result={frames,atr:dailyAtr(closed),score:frames.W.score!=null&&frames.M.score!=null?frames.W.score*.65+frames.M.score*.35:null,coverage:frames.W.coverage*.65+frames.M.coverage*.35,terms:[...frames.W.terms.map(x=>[x[0]+' W',x[1],x[2]*.65]),...frames.M.terms.map(x=>[x[0]+' M',x[1],x[2]*.35])]};
 bySwing.set(key,result);if(bySwing.size>4)bySwing.delete(bySwing.keys().next().value);return result;
}
export function holdTechnicalSignals(candles,{frame='W',family='CONFLUENCE',smcSwingPct=DEFAULT_SMC_SWING_PCT}={}){
 const configWithSwing={...HOLD_ICHI,smcSwingPct:smcSwingPercent({smcSwingPct})};
 if(!HOLD_FAMILIES.includes(family))throw Error('Chiến thuật Hold không hợp lệ.');
 const {bars,available}=closedFrameSeries(candles,frame),pack=prepareFrame(bars,frame,configWithSwing),signals=new Map();
 for(let i=0;i<bars.length;i++)signals.set(available[i],{...ruleAt(pack,i,family,configWithSwing,2),reason:`${family} ${frame} · nến đã đóng · ${ruleAtDescription(family,configWithSwing)}`});
 return {signals,frameBars:bars.length};
}
const ruleAtDescription=(f,config)=>f==='CONFLUENCE'?'MA + Ichimoku + CMF':f==='SMC'?`ZigZag ${smcSwingPercent(config)}% HH/HL, retest đáy xác nhận`:f;
export function holdPlan(tech,current){
 const frames=tech.frames;if(!Number.isFinite(current)||!(current>0)||!frames)return null;
 const levels=Object.values(frames).flatMap(f=>f.levels||[]).filter(l=>Number.isFinite(l.value)&&l.value>0);
 const supports=levels.filter(l=>l.role==='SUPPORT'&&l.value<=current&&current/l.value-1<=.02).sort((a,b)=>(a.frame==='M'?-1:1)-(b.frame==='M'?-1:1)||b.value-a.value);
 const resistances=levels.filter(l=>l.value>current).sort((a,b)=>a.value-b.value);
 const s=supports[0],r=resistances[0],risk=frames.W.signals?.some(x=>x.sell)||frames.M.signals?.some(x=>x.sell);
 const invalidation=s?(tech.atr?supportStop(s.value,tech.atr):s.value*.98):null;
 return {state:risk?'Ưu tiên quản trị rủi ro':s?'Theo dõi test hỗ trợ':'Chờ pullback / breakout',pullback:s?`${s.label} ${s.frame}: ${Math.round(s.value*.985).toLocaleString('vi-VN')}–${Math.round(s.value*1.015).toLocaleString('vi-VN')} đ; đóng lại trên đường, dừng nếu thủng mốc vô hiệu.`:'Chưa có hỗ trợ W/M trong 2% giá hiện tại; tránh đuổi, xem các mức bên dưới.',breakout:r?`Chờ đóng nến ${r.frame} vượt ${r.label} ${Math.round(r.value).toLocaleString('vi-VN')} đ rồi retest giữ; tính lại rủi ro trước khi vào.`:'Chưa có cản W/M đủ dữ liệu; không tự bịa giá breakout.',exit:(s?`Với kịch bản pullback này, vùng vô hiệu tham chiếu dưới ${Math.round(invalidation).toLocaleString('vi-VN')} đ (${tech.atr?'đệm lớn hơn giữa 0,5 ATR14 và 0,5%':'thiếu ATR, dùng 2%'}); nếu gap, giá bán thực có thể thấp hơn. `:'Chưa đủ vùng hỗ trợ để tính mức vô hiệu cụ thể. ')+'Giảm khi có tín hiệu thoát trên khung đã chọn. Chốt từng phần ở cản phía trên giá mua thực tế; phần còn lại trailing MA9. Sau breakout phải lập lại vùng vô hiệu theo retest, không dùng mức cũ.',allocation:'Nếu kích hoạt: thăm dò tối đa 1/3 tỷ trọng dự kiến, thêm 1/3 sau retest, phần còn lại sau xác nhận xu hướng. Không bình quân xuống khi mất vùng vô hiệu; giới hạn rủi ro toàn lệnh theo vốn.',levels,support:s,resistance:r,invalidation};
}
