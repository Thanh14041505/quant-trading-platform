import {activeDivergences,DIVERGENCE_MAX_AGE,DIVERGENCE_VERSION} from '../quant/divergence-policy';
import {vnDateFromUnix} from '../quant/dates';
import type {FramePack} from '../research';
import type {EffortResult} from '../effort-result';

type Shape={sign:'tăng'|'giảm';family?:string;anchors?:{kind?:string;i:number}[]};
const up='tăng',down='giảm';
const direction=(a:number|null,b:number|null)=>a===null||b===null?null:a>b?1:a<b?-1:0;

// Each series in prepareFrame is causal. Read exactly through i. A weekly
// pivot's confirmation may become known later than the date on its candle.
export function technicalContext(pack:FramePack,i:number,shape?:Shape,knownAt?:readonly number[]){
  const {features:f,candles,cloudTop,cloudBot,tenkan,kijun}=pack;
  const close=candles[i].close,ma20=f.ma20[i],ma50=f.ma50[i],old=f.ma20[i-3];
  const ma=ma20==null||ma50==null||old==null?null:
    close>ma20&&ma20>ma50&&ma20>old?1:close<ma20&&ma20<ma50&&ma20<old?-1:0;
  const top=cloudTop[i],bottom=cloudBot[i],tk=direction(tenkan[i],kijun[i]);
  const cloud=top==null||bottom==null?null:close>top?1:close<bottom?-1:0;
  const upper=f.bbUpper[i],lower=f.bbLower[i],width=f.bbWidth[i],prev=f.bbWidth[i-1];
  const expanding=width!=null&&prev!=null&&width>prev;
  const bias=direction(close,ma20);
  const band=upper==null||lower==null?null:close>upper?1:close<lower?-1:0;
  const atr=f.atr14[i];
  const extended=atr!=null&&atr>0&&ma20!=null&&band===1&&close-ma20>=2.5*atr;
  // BB20 shares MA20 as its centre. Require expansion with at least 1σ
  // of progress, or a defended test of the middle band, not a second MA vote.
  const last=candles[i],prior=candles[i-1];
  const bbUp=upper!=null&&ma20!=null&&close>ma20&&
    (expanding&&close>=(upper+ma20)/2||last.low<=ma20&&close>last.open&&close>prior.close);
  const bbDown=lower!=null&&ma20!=null&&close<ma20&&
    (expanding&&close<=(lower+ma20)/2||last.high>=ma20&&close<last.open&&close<prior.close);
  const trend=ma===1&&cloud===1&&tk!=null&&tk>=0&&bbUp?1:
    ma===-1&&cloud===-1&&tk!=null&&tk<=0&&bbDown?-1:0;
  const all=pack.divergences.filter(d=>d.qualityVersion===DIVERGENCE_VERSION&&d.frame===pack.frame&&
    candles[d.a]?.time===d.aTime&&candles[d.b]?.time===d.bTime&&candles[d.confirmedAt]?.time===d.confirmationTime);
  // A historical divergence belonging to the shape is context, not a fresh
  // oscillator trigger. Never attach a nearby but unrelated swing.
  const bullish=shape?.sign!==down;
  const anchors=shape?.anchors?.filter(a=>a.kind===(bullish?'L':'H')).map(a=>a.i)??[];
  const structural=activeDivergences(candles,all,i,20).filter(d=>anchors.includes(d.a)&&anchors.includes(d.b)&&
    d.kind.startsWith(bullish?'bull':'bear')&&d.confirmedAt<=i);
  const describe=(d:typeof all[number])=>{
    const side=d.kind.startsWith('bull')?'dương':'âm';
    return 'PK '+side+(d.kind.endsWith('hid')?' ẩn ':' ')+d.indicator+' · '+vnDateFromUnix(knownAt?.[d.confirmedAt]??d.confirmationTime);
  };
  const fresh=activeDivergences(candles,all,i);
  const opposite=shape?fresh.filter(d=>d.kind.startsWith(bullish?'bear':'bull')):[];
  const matched=structural.some(d=>i-d.confirmedAt<=DIVERGENCE_MAX_AGE);
  const conflict=!!opposite.length||trend===(bullish?-1:1)||ma===(bullish?-1:1)&&cloud===(bullish?-1:1);
  const aligned=trend===(bullish?1:-1)&&!opposite.length;
  const maText=ma==null?'Thiếu MA50':ma===1?'Giá > MA20 tăng > MA50':ma===-1?'Giá < MA20 giảm < MA50':'MA20/50 chưa đồng thuận';
  const cloudText=cloud==null?'Thiếu mây Ichimoku':(cloud===1?'Trên':cloud===-1?'Dưới':'Trong')+' mây Ichimoku'+
    (tk==null?'':' · Tenkan '+(tk===1?'>':tk===-1?'<':'=')+' Kijun');
  const bbText=band==null?'Thiếu BB20':(band===1?'Trên dải trên':band===-1?'Dưới dải dưới':bias===1?'Nửa trên':bias===-1?'Nửa dưới':'Giữa dải')+
    ' BB20'+(expanding?' mở rộng':'')+(extended?' · cách MA20 ≥ 2,5 ATR':'');
  const tags:string[]=[];
  if(trend)tags.push('MA, BB và mây cùng chiều '+(trend===1?up:down));
  if(band&&expanding)tags.push(band===1?'Vượt dải BB trên mở rộng':'Thủng dải BB dưới mở rộng');
  if(extended)tags.push('Giãn trên MA20 ≥ 2,5 ATR');
  if(matched)tags.push(bullish?'PK dương mới tại đáy mẫu':'PK âm mới tại đỉnh mẫu');
  if(structural.length)tags.push(bullish?'PK dương cùng đáy mẫu':'PK âm cùng đỉnh mẫu');
  const label=!shape?(trend?'MA, BB và mây cùng chiều '+(trend===1?up:down):'Chưa đồng thuận'):conflict?'Chỉ báo trái chiều':matched&&aligned?'Phân kỳ và xu hướng đồng thuận':
    matched?'Phân kỳ mới cùng mẫu':aligned?'Xu hướng '+(trend===1?up:down)+' đồng thuận':
    structural.length?'Có phân kỳ trong mẫu':'Chờ chỉ báo xác nhận';
  return {ma,cloud,band,trend,expanding,extended,matched,aligned,conflict,label,tags,
    maText,cloudText,bbText,divergences:structural.map(describe),opposite:opposite.map(describe)};
}
export type TechnicalContext=ReturnType<typeof technicalContext>;

// Interpret the current balance, independently of the historical confirmation.
export function structureView(t:TechnicalContext,effort:EffortResult,bullish=true) {
  const high=(effort.mid??0)>=.75||(effort.long??0)>=.75;
  const low=effort.mid!=null&&effort.mid<=.25&&effort.long!=null&&effort.long<=.25;
  if(!bullish){
    if(t.conflict||effort.supportive)return 'Mẫu giảm gặp lực đỡ. Chờ đóng lại trên mốc.';
    if(t.aligned||t.matched||effort.caution)return 'Áp lực giảm được củng cố. Kiểm tra rủi ro vị thế.';
    return 'Chờ kiểm tra lại mốc thủng.';
  }
  if(t.conflict||effort.caution)return 'Còn áp lực ngược chiều. Chờ lấy lại hỗ trợ.';
  if(high||t.extended)return 'Giá ở vùng cao hoặc đã giãn. Tránh mua đuổi.';
  if(t.matched&&low)return 'Phân kỳ tại đáy và giá còn thấp. Chờ giữ mốc xác nhận.';
  if(t.aligned&&effort.supportive)return 'Xu hướng có cầu xác nhận. Đối chiếu vùng vào và rủi ro.';
  if(t.aligned||t.matched)return 'Có hỗ trợ kỹ thuật. Chờ cầu duy trì qua nhiều phiên.';
  return 'Theo dõi phản ứng khi kiểm định lại mốc.';
}
