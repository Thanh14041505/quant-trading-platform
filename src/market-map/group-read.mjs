import {AXES,GROUPS} from './presets.mjs';

const format=(value,digits=3)=>value.toLocaleString('vi-VN',{maximumFractionDigits:digits});
const signed=(value,digits)=>`${value>0?'+':''}${format(value,digits)}`;
const finite=Number.isFinite;

export function changedConditions(a,b){
 const changes=[];
 for(const key of ['rs','momentum','flow','demand','stretch']){
  if(!finite(a[key])||!finite(b[key])||Math.sign(a[key])===Math.sign(b[key]))continue;
  if(key==='stretch'&&a.stretch<=0&&b.stretch>0)changes.push('Giá vừa lấy lại MA20');
  else if(key==='stretch'&&a.stretch>=0&&b.stretch<0)changes.push('Giá vừa mất MA20');
  else changes.push(`${AXES[key]} ${signed(a[key],4)} → ${signed(b[key],4)}`);
 }
 const near=x=>x>=-.5&&x<=1;
 if(finite(a.stretch)&&finite(b.stretch)&&near(a.stretch)!==near(b.stretch))changes.push(`Vùng quanh MA20 ${near(b.stretch)?'vừa đạt':'vừa mất'}`);
 if(finite(a.rvol)&&finite(b.rvol)&&(a.rvol<=1)!==(b.rvol<=1))changes.push(`RVOL20 ${format(a.rvol)} → ${format(b.rvol)}`);
 if(Boolean(a.priorLeaderDates.length)!==Boolean(b.priorLeaderDates.length))changes.push(`Leader trong 3 phiên trước ${b.priorLeaderDates.length?'vừa có':'đã hết'}`);
 return changes;
}

export function readGroupMember(stock,horizon,previousAsOf=null,unavailable='Chưa có dữ liệu giá để phân nhóm.'){
 const current=stock?.preset.current,previous=stock?.preset.previous;
 const group=current?.group??'UNKNOWN';
 let missing;
 if(!current)missing=unavailable;
 else if(current.traded===false)missing=stock.reason;
 else if(group==='UNKNOWN'){
  const inputs=Object.entries(AXES).filter(([key])=>!finite(current[key])).map(([,label])=>label);
  missing=inputs.length?`Thiếu ${inputs.join(', ')}. Kiểm tra lịch sử OHLCV và khối lượng phiên.`:'Chưa đủ dữ liệu để kiểm tra điều kiện leader trong ba phiên trước.';
 }

 let reason=missing;
 if(!missing){
  const position=current.stretch>0?'trên':current.stretch<0?'dưới':'đúng';
  const evidence=[`RS${horizon} ${signed(current.rs,2)}%`,`ΔRS5 ${signed(current.momentum,2)} điểm %`,`CMF20 ${signed(current.flow)}`,`Cầu tổng hợp ${signed(current.demand)}`,`Giá ${position} MA20 (${signed(current.stretch,2)} TR14)`];
  if(group==='REST')evidence.push(`RVOL20 ${format(current.rvol)}×`,`Leader phiên ${current.priorLeaderDates.join(', ')}`);
  reason=(group==='MIXED'?'Chưa hội đủ điều kiện của một nhóm. ':'')+evidence.join(' · ');
 }

 const comparisonDate=previous?.date??previousAsOf;
 let change='Chưa đủ dữ liệu để so với phiên trước.';
 if(previous?.traded===false)change='Phiên trước chưa có giao dịch (khối lượng bằng 0).';
 else if(previous?.group&&previous.group!=='UNKNOWN'&&group!=='UNKNOWN'){
  const transition=previous.group===group?`Giữ nhóm ${GROUPS[group]}`:`${GROUPS[previous.group]} → ${GROUPS[group]}`;
  const crossings=changedConditions(previous,current);
  const moves=['rs','momentum','flow','demand','stretch'].filter(key=>signed(previous[key])!==signed(current[key]));
  const values=moves.map(key=>`${AXES[key]} ${signed(previous[key])} → ${signed(current[key])}`);
  const changes=(crossings.length?crossings:values).slice(0,3);
  change=changes.length?`${transition}. ${changes.join(' · ')}`:`${transition}. Các chỉ số chính ổn định ở độ chính xác hiển thị.`;
 }else if(previous?.group&&previous.group!=='UNKNOWN'){
  change=`Phiên trước thuộc ${GROUPS[previous.group]}. Phiên này thiếu đầu vào để xác định chuyển nhóm.`;
 }
 return {group,reason,change,missing,previousAsOf:comparisonDate};
}
