import {smcSwingFraction} from '../quant/smc-config';
import {SMART_CONTEXT,type SmartId,type SmartContextId} from '../smart-filters';
import type {FramePack,RuleSignal,DivEvent} from '../research';
import {bandRead} from '../technical';
import {significantZigZag} from '../quant/smc';
import {rangeAt} from '../money-flow/range';
import type {SignalQuality,QualityTerm,EventStage} from './types';
export type Profile='VSA'|'RETEST'|'ICHI_TEST'|'ICHI_RIDE'|'LEADER_REST'|'MA_BASE'|'BREAKOUT'|'DONCHIAN'|'NR7'|'WYCKOFF_BREAK'|'BASE_BREAK'|'RETEST_BREAK'|'COMPRESSION'|'QUIET'|'RISING'|'DRYUP'|'DIVERGENCE'|'MACD_CROSS'|'RSI_RESET'|'SMC'|'RISK'|'CONTEXT';
export interface Recipe {profile:Profile;weights:[number,number,number,number];note:string}
const recipe=(profile:Profile,weights:Recipe['weights'],note:string):Recipe=>({profile,weights,note});
/** Exhaustive per-rule registry. Weights are design hypotheses fixed before audit. */
const contextRecipes=Object.fromEntries([...SMART_CONTEXT].map(id=>[id,recipe('CONTEXT',[25,25,25,25],'Bối cảnh quan sát, không xếp như trigger')])) as Record<SmartContextId,Recipe>;
export const SIGNAL_RECIPES:Record<SmartId,Recipe>={
 ...contextRecipes,
 VSA_BREAKOUT_RETEST:recipe('VSA',[30,30,20,20],'Phá nền rồi test cạn cung'),
 VSA_EMA_RSI:recipe('VSA',[30,30,20,20],'Cạn cung quanh EMA và RSI phục hồi'),
 VSA_CMF_MFI:recipe('VSA',[30,30,20,20],'Hấp thụ và hai quan sát dòng tiền'),
 VSA_KIJUN_RETEST:recipe('VSA',[30,30,20,20],'Kiểm test cung quanh Kijun'),
 VSA_BB_DRY:recipe('VSA',[30,30,20,20],'Test cạn cung sau BB nén'),
 ICHI_TRIPLE_SWORD:recipe('ICHI_TEST',[30,30,20,20],'Kijun W/M đã chốt và xác nhận riêng D'),
 ICHI_CHIKOU_CLEAR:recipe('BREAKOUT',[30,30,20,20],'Chikou vượt cản lùi và xác nhận D'),
 VSA_STOP_TEST_SOS:recipe('VSA',[30,30,20,20],'Hấp thụ → test cung → vượt mốc'),
 VSA_PULLBACK_NS:recipe('VSA',[35,25,25,15],'Hỗ trợ xu hướng và test cạn cung'),
 WYCKOFF_SPRING_TEST:recipe('VSA',[35,25,20,20],'Spring trong nền biết trước và test cạn cung'),
 ICHI_DOUBLE_KUMO:recipe('BREAKOUT',[30,25,25,20],'Phá cụm và Chikou được kiểm tra từ giá đã có'),
 ICHI_ATTRACTION:recipe('ICHI_TEST',[35,25,20,20],'Retest Kijun sau phá cụm'),
 VN_MOMENTUM_FLOW:recipe('BREAKOUT',[25,25,25,25],'Dòng tiền, động lượng, xu hướng và RVOL'),
 MA_CROSS_RETEST:recipe('RETEST',[30,30,25,15],'Giữ MA50 sau Golden Cross'),
 BB_FLOW_BREAK:recipe('BREAKOUT',[25,25,25,25],'Breakout sau nén có dòng tiền'),
 BB_MEAN_RECLAIM:recipe('RSI_RESET',[30,25,25,20],'Lấy lại dải dưới sau quá bán'),
 FLOW_DIVERGENCE_RECLAIM:recipe('DIVERGENCE',[35,25,20,20],'Hai phân kỳ flow và lấy lại EMA20'),

 BASE_MA:recipe('RETEST',[30,30,25,15],'MA20/50 và phản ứng quanh MA9/20'),
 MA_FAST:recipe('RETEST',[35,30,25,10],'MA9/20: ưu tiên giữ mốc và hồi phục'),
 MA_SLOW:recipe('RETEST',[30,25,35,10],'MA50/200: trọng số xu hướng cao hơn'),
 MA_FLOW:recipe('RETEST',[30,25,20,25],'Retest có CMF; flow chỉ trong một nhóm'),
 BASE_ICHIMOKU:recipe('ICHI_TEST',[35,30,20,15],'DG/Tenkan/Kijun theo đúng rule Lab'),
 DG_D:recipe('ICHI_TEST',[35,30,20,15],'Nến D test đường DG D'),
 DG_W:recipe('ICHI_TEST',[35,25,25,15],'Nến D test đường DG W đã khả dụng'),
 DG_M:recipe('ICHI_TEST',[35,25,25,15],'Nến D test đường DG M đã khả dụng'),
 ICHI_PULLBACK:recipe('ICHI_TEST',[25,35,25,15],'Lấy lại Tenkan sau nhịp mất Kijun'),
 ICHI_RIDE:recipe('ICHI_RIDE',[25,30,30,15],'Bám đường là chuẩn bị, chưa phải breakout'),
 W_TREND_D_TEST:recipe('RETEST',[30,25,35,10],'Xu hướng W là gate; chấm phản ứng D'),
 ACCUM_FVG_OB:recipe('SMC',[35,30,20,15],'Tích lũy yên lặng trong FVG/OB tăng, chờ xác nhận cầu'),
 BASE_CONFLUENCE:recipe('ICHI_TEST',[30,25,25,20],'MA + Ichimoku + flow; không cộng nhiều phiếu tương quan'),
 BASE_BB:recipe('BREAKOUT',[25,30,25,20],'Vượt đỉnh5 sau nén theo rule Lab'),
 BB_BREAK:recipe('BREAKOUT',[25,25,25,25],'Vượt dải trên sau nén'),
 DONCHIAN_RS:recipe('DONCHIAN',[30,30,25,15],'Đỉnh20 + RS là gate; vượt biên có cầu'),
 NR7_BREAK:recipe('NR7',[25,30,25,20],'Vượt nến NR7; độ nén của nến trước'),
 SQUEEZE_RS:recipe('BREAKOUT',[25,30,20,25],'BB + RS + volume; cùng nhóm breakout'),
 BREAK_RETEST:recipe('RETEST_BREAK',[35,30,20,15],'Giữ biên breakout, volume retest co'),
 BASE_WYCKOFF:recipe('WYCKOFF_BREAK',[30,30,25,15],'SOS range swing, chưa suy ra pha/nhà đầu tư'),
 BASE_SMC:recipe('SMC',[35,30,20,15],'HH/HL swing theo ngưỡng SMC chung đã xác nhận'),
 BASE_RSI:recipe('DIVERGENCE',[30,30,20,20],'RSI: độ sâu30/70, chênh≥5'),
 BASE_MFI:recipe('DIVERGENCE',[35,25,20,20],'MFI: gate25/75 riêng của app, chênh≥5'),
 BASE_MACD:recipe('DIVERGENCE',[30,35,20,15],'MACD line cùng phía0; chuẩn hóa ATR'),
 BASE_CMF:recipe('DIVERGENCE',[35,30,15,20],'CMF ±0.10 và chênh0.05; không đo tiền tổ chức'),
 DIV_WATCH:recipe('DIVERGENCE',[35,30,25,10],'PK dương còn trong xu hướng giảm: chuẩn bị'),
 DIV_RECLAIM:recipe('DIVERGENCE',[25,25,20,30],'Phân kỳ + lấy lại đáy trước, trọng số phản ứng giá lớn hơn'),
 MACD_TREND:recipe('MACD_CROSS',[30,30,25,15],'Cắt signal, khác MACD phân kỳ'),
 RSI_PULLBACK:recipe('RSI_RESET',[30,30,25,15],'Reset40–55 rồi lấy lại50 trong xu hướng tăng'),
 BB_WATCH:recipe('COMPRESSION',[40,30,20,10],'Co biến động không xác định hướng'),
 BB_BASE:recipe('COMPRESSION',[35,25,25,15],'Nền BB bám MA9 có CMF hỗ trợ'),
 LEADER_REST:recipe('LEADER_REST',[25,25,35,15],'Nghỉ giữ MA20, không tự chứng minh RS leader'),
 VSA_TEST:recipe('VSA',[30,30,20,20],'Phản ứng tại hỗ trợ và volume co trên nến test cung'),
 QUIET_RANGE:recipe('QUIET',[30,30,20,20],'Thời gian volume thấp, vị trí trong range và giá giữ'),
 QUIET_FIB:recipe('QUIET',[25,35,20,20],'Thêm nhịp RVOL co; Fib không tự là Wyckoff range'),
 RISING_BASE:recipe('RISING',[30,30,25,15],'Nền nhích lên: độ dốc nhẹ, volume co, độ hẹp'),
 WYCKOFF_DRYUP:recipe('DRYUP',[30,30,25,15],'Vol5/5 trước và20 trước, spread co, vị trí nền'),
 VCP_TIGHTEN:recipe('RISING',[30,30,25,15],'Nền co thắt dần, đáy nâng, volume cạn; chờ pivot vượt đỉnh'),
 BOTTOM_REVERSAL:recipe('DIVERGENCE',[30,25,25,20],'Vị trí thấp, lực giảm yếu dần; ứng viên bắt đáy chưa xác nhận'),
};
const clamp=(v:number)=>Math.max(0,Math.min(1,v)),good=(v:number|null|undefined):v is number=>v!=null&&Number.isFinite(v),round=(v:number)=>Math.round(v*10)/10;
const value=(v:number|null|undefined)=>good(v)?v:null;
export function signalQuality(p:FramePack,i:number,r:RuleSignal,config:Recipe,stage:EventStage,div?:DivEvent,side:'BULL'|'BEAR'|'NEUTRAL'='BULL'):SignalQuality {
 const c=p.candles,b=c[i],prev=c[i-1],f=p.features,atr=f.atr14[i],a=r.anchor;
 const terms:QualityTerm[]=[],deductions:SignalQuality['deductions']=[],profile=config.profile,w=config.weights;
 const add=(label:string,v:number|null|undefined,unit:string,k:number,normalized:number|null,formula:string)=>terms.push({label,value:value(v),unit,max:w[k],points:good(v)&&good(normalized)?round(w[k]*clamp(normalized)):0,formula});
 if(!b||!prev)return {version:'SIG-1',profile,score:null,coverage:0,terms,deductions,limits:['Thiếu nến xác nhận']};
 const loc=b.high>b.low?(b.close-b.low)/(b.high-b.low):.5,prior=i>=20?c.slice(i-20,i).reduce((s,b)=>s+b.volume,0)/20:0,rv=prior>0?b.volume/prior:null;
 const ma20=p.ma[20][i],old20=p.ma[20][i-3],slope=good(ma20)&&good(old20)&&good(atr)&&atr>0?(ma20-old20)/atr:null;
 const proximity=good(a)&&a>0?Math.abs(b.low/a-1)*100:null,reclaim=good(a)&&good(atr)&&atr>0?(b.close-a)/atr:null,flow=f.cmf20[i];
 const band=bandRead(c.slice(Math.max(0,i-141),i+1)),v5=i>=24?c.slice(i-4,i+1).reduce((s,b)=>s+b.volume,0)/5:null,v20=i>=24?c.slice(i-24,i-4).reduce((s,b)=>s+b.volume,0)/20:null,dry=good(v5)&&good(v20)&&v20>0?v5/v20:null;
 const closeTerm=(k:number)=>add(side==='BEAR'?'Đóng gần đáy nến':'Đóng gần đỉnh nến',side==='BEAR'?1-loc:loc,'tỷ lệ',k,((side==='BEAR'?1-loc:loc)-.5)/.4,'q=clamp((vị trí đóng theo hướng−0.5)/0.4)');
 const flowTerm=(k:number)=>add(side==='NEUTRAL'?'Độ lệch CMF20 · không chọn hướng':'CMF20 theo hướng',flow,'',k,good(flow)?(side==='NEUTRAL'?Math.abs(flow):side==='BEAR'?-flow:flow)/.2:null,side==='NEUTRAL'?'q=clamp(|CMF|/.20); cả âm/dương, không diễn giải là xác nhận tăng':'q=clamp(CMF theo hướng/0.20)');
 const touchTerm=(k:number)=>add('Low cách mốc test',proximity,'%',k,proximity==null?null:1-proximity/2.5,'q=clamp(1−|low/mốc−1|/2.5%)');
 const trendTerm=(k:number)=>add('MA20 đổi3 nến / ATR',slope,'ATR',k,slope==null?null:(side==='BEAR'?-slope:slope),'q=clamp(độ dốc MA20 theo hướng /1 ATR)');
 if(profile==='VSA'){
  const history=c.slice(i-20,i);
  const mean=history.length===20?history.reduce((sum,x)=>sum+x.high-x.low,0)/20:0;
  const spread=mean>0?(b.high-b.low)/mean:null;
  const support=history.length>=10?Math.min(...history.slice(-10).map(x=>x.low)):null;
  const gap=support&&support>0?Math.abs(b.low/support-1)*100:null;
  add('RVOL nến test',rv,'×',0,rv==null?null:1-rv/1.2,'q=clamp(1−RVOL/1.2)');
  add('Biên nến so với TB20 trước',spread,'×',1,spread==null?null:1-spread/1.2,'q=clamp(1−biên tương đối/1.2)');
  closeTerm(2);
  add('Low cách hỗ trợ 10 phiên',gap,'%',3,gap==null?null:1-gap/2,'q=clamp(1−khoảng cách/2%)');
 }else if(profile==='DIVERGENCE'){
  let depth:number|null=null,leg:number|null=null,depthQ:number|null=null,legQ:number|null=null;
  if(div){const bull=div.kind.startsWith('bull'),low=div.indicator==='MFI'?25:30,hi=div.indicator==='MFI'?75:70,delta=Math.abs(div.oscB-div.oscA),pa=f.atr14[div.b];
   if(div.indicator==='RSI'||div.indicator==='MFI'){depth=bull?Math.min(div.oscA,div.oscB):Math.max(div.oscA,div.oscB);depthQ=.25+.75*(bull?low-depth:depth-hi)/20;leg=delta;legQ=(delta-5)/15;}
   else if(div.indicator==='MACD'&&good(pa)&&pa>0){depth=Math.max(Math.abs(div.oscA),Math.abs(div.oscB))/pa;depthQ=.25+.75*(depth-.5);leg=delta/pa;legQ=(leg-.1)/.4;}
   else if(div.indicator==='CMF'){depth=Math.max(Math.abs(div.oscA),Math.abs(div.oscB));depthQ=.25+.75*(depth-.1)/.2;leg=delta;legQ=(delta-.05)/.15;}
  }
  add('Độ sâu oscillator tại hai pivot',depth,div?.indicator==='MACD'?'ATR':div?.indicator??'',0,depthQ,'RSI/MFI: q=.25+.75×độ sâu vượt ngưỡng/20; MACD: .25+.75×(depthATR−.5); CMF: .25+.75×(depth−.10)/.20');
  add('Chênh hai chân oscillator',leg,div?.indicator==='MACD'?'ATR':'',1,legQ,'RSI/MFI: q=(Δ−5)/15; MACD: (ΔATR−.10)/.40; CMF: (Δ−.05)/.15; clamp0…1');
  const pa=div?f.atr14[div.b]:null,priceLeg=div&&good(pa)&&pa>0?Math.abs(div.bPrice-div.aPrice)/pa:null;
  add('Độ rõ chân giá',priceLeg,'ATR',2,priceLeg==null?null:(priceLeg-.25)/1.25,'q=clamp((|giá B−A|/ATR tại B−.25)/1.25)');closeTerm(3);
 }else if(['BREAKOUT','BASE_BREAK','DONCHIAN','NR7','WYCKOFF_BREAK'].includes(profile)){
  add('Close vượt mốc',reclaim,'ATR',0,reclaim==null?null:reclaim/.8,'q=clamp((close−mốc)/ATR/.8)');
  add('RVOL so20 nến trước',rv,'×',1,rv==null?null:(rv-1)/1.5,'q=clamp((RVOL−1)/1.5), không gồm nến xác nhận trong TB20');closeTerm(2);
  if(profile==='DONCHIAN'){const rs=(r as RuleSignal&{rs20?:number|null}).rs20;add('RS20 cùng kỳ so VNINDEX',rs,'%',3,good(rs)?rs/10:null,'q=clamp(RS20/10%); không trộn điểm Sức mạnh CP');}
  else if(profile==='NR7'){const ranges=c.slice(Math.max(0,i-7),i).map(b=>b.high-b.low),mean=ranges.reduce((s,v)=>s+v,0)/ranges.length,v=mean>0?(prev.high-prev.low)/mean:null;add('Biên NR7 / biên TB7 trước',v,'×',3,v==null?null:1-v,'q=clamp(1−range nến trước/mean range7 trước)');}
  else if(profile==='WYCKOFF_BREAK'){const range=rangeAt(c,i,'MEDIUM'),touch=range?Math.min(range.lowTouches,range.highTouches):null;add('Số kiểm thử ít hơn của hai biên',touch,'lần',3,touch==null?null:(touch-1)/3,'q=clamp((min(test đáy,test đỉnh)−1)/3); cùng rangeAt của rule SOS');}
  else {const priorBand=bandRead(c.slice(Math.max(0,i-141),i)),compression=priorBand.percentile;add('Percentile BB trước breakout',compression,'%',3,compression==null?null:1-compression/100,'q=1−percentile/100; chỉ mô tả nén trước, không dự báo hướng');}
 }else if(profile==='RETEST'||profile==='RETEST_BREAK'||profile==='ICHI_TEST'){
  touchTerm(0);closeTerm(1);
  if(profile==='RETEST_BREAK')add('Volume5 /20 trước',dry,'×',2,dry==null?null:(1-dry)/.7,'q=clamp((1−Vol5/20trước)/.7)');else trendTerm(2);
  flowTerm(3);
 }else if(profile==='MACD_CROSS'){
  const macd=f.macd[i],hist=f.macdHist[i],old=f.macdHist[i-1],depth=good(macd)&&good(atr)&&atr>0?-macd/atr:null,delta=good(hist)&&good(old)&&good(atr)&&atr>0?(hist-old)/atr:null;
  add('MACD dưới0 / ATR',depth,'ATR',0,depth==null?null:depth,'q=clamp(−MACD/ATR); phía trên0 không nhận điểm độ sâu đảo chiều');
  add('Histogram cải thiện / ATR',delta,'ATR',1,delta==null?null:delta/.15,'q=clamp(Δhist/ATR/.15)');trendTerm(2);flowTerm(3);
  let crosses=0;for(let j=Math.max(1,i-9);j<=i;j++)if(good(f.macdHist[j])&&good(f.macdHist[j-1])&&Math.sign(f.macdHist[j]!)!==Math.sign(f.macdHist[j-1]!))crosses++;
  if(crosses>=3)deductions.push({points:Math.min(15,(crosses-2)*5),reason:`MACD đổi phía signal ${crosses} lần/10 nến: cảnh báo whipsaw.`});
 }else if(profile==='RSI_RESET'){
  const rs=f.rsi14[i];add('RSI lấy lại50',rs,'',0,good(rs)?(rs-50)/10:null,'q=clamp((RSI−50)/10), không phải phân kỳ RSI');touchTerm(1);trendTerm(2);flowTerm(3);
 }else if(profile==='ICHI_RIDE'){
  const tk=p.tenkan[i],kj=p.kijun[i],hits=c.slice(Math.max(0,i-4),i+1).filter((b,k)=>{const j=Math.max(0,i-4)+k;return [p.tenkan[j],p.kijun[j]].some(v=>v!=null&&b.close>=v*.995&&b.close<=v*1.03);}).length;
  add('Số nến bám đường trong5 nến',hits,'nến',0,hits/5,'q=số nến bám Tenkan/Kijun /5');
  const slope=good(tk)&&good(p.tenkan[i-3])&&good(atr)&&atr>0?(tk-p.tenkan[i-3]!)/atr:null;add('Tenkan đi lên / ATR',slope,'ATR',1,slope,'q=clamp((Tenkan−Tenkan[t−3])/ATR)');
  const gap=good(tk)&&tk>0?(b.close/tk-1)*100:null;add('Giá giãn khỏi Tenkan',gap,'%',2,gap==null?null:1-gap/5,'q=clamp(1−độ giãn/5%)');flowTerm(3);void kj;
 }else if(profile==='LEADER_REST'){
  const ret=i>=60?(b.close/c[i-60].close-1)*100:null,w6=c.slice(Math.max(0,i-5),i+1),width=(Math.max(...w6.map(b=>b.close))/Math.min(...w6.map(b=>b.close))-1)*100;
  add('Giá tăng60 nến',ret,'%',0,ret==null?null:(ret-10)/20,'q=clamp((return60−10%)/20%); không thay RS thị trường');add('Biên close6 nến',width,'%',1,1-width/6,'q=clamp(1−biên close6/6%)');add('Volume5 /20 trước',dry,'×',2,dry==null?null:(1-dry)/.7,'q=clamp((1−Vol5/20trước)/.7)');flowTerm(3);
 }else if(profile==='MA_BASE'){
  const hits=c.slice(Math.max(0,i-4),i+1).filter((b,k)=>{const j=Math.max(0,i-4)+k,m=p.ma[9][j];return m!=null&&Math.abs(b.close/m-1)<=.02;}).length;
  add('Close bám MA9 trong5 nến',hits,'nến',0,hits/5,'q=hits/5');add('Volume5 /20 trước',dry,'×',1,dry==null?null:(1-dry)/.7,'q=clamp((1−Vol5/20trước)/.7)');const dist=p.ma[9][i]!=null?Math.abs(b.close/p.ma[9][i]!-1)*100:null;add('Close cách MA9',dist,'%',2,dist==null?null:1-dist/2,'q=clamp(1−|C/MA9−1|/2%)');flowTerm(3);
 }else if(profile==='QUIET'){
  const q=r.quiet;add('Chuỗi RVOL thấp',q?.lowRun,'nến',0,q?(q.lowRun-5)/15:null,'q=clamp((số nến−5)/15); 60+ là giới hạn đo, không bịa độ dài');
  add('RVOL median của nền',q?.medianRvol,'×',1,q?(0.8-q.medianRvol)/.5:null,'q=clamp((.8−medianRVOL)/.5)');
  add('Vị trí trong vùng đáy',q?.location,'tỷ lệ',2,q?1-q.location:null,'q=clamp(1−vị trí); gần đáy cũng tăng rủi ro bục nền');
  add('Biên close của nền',q?.closeWidthPct,'%',3,q?1-q.closeWidthPct/6:null,'q=clamp(1−biên close/6%)');
 }else if(profile==='RISING'||profile==='DRYUP'){
  const ext=r as RuleSignal&{baseBars?:number;ma9SlopePct?:number;volumeRatio?:number;volumeRatio20?:number;spreadRatio?:number;location?:number};
  if(profile==='RISING'){add('Độ dài nền',ext.baseBars,'nến',0,ext.baseBars==null?null:(ext.baseBars-12)/18,'q=clamp((nền−12)/18)');add('Độ dốc MA9 vừa phải',ext.ma9SlopePct,'%',1,ext.ma9SlopePct==null?null:1-Math.abs(ext.ma9SlopePct-1)/1.5,'q=clamp(1−|dốcMA9−1%|/1.5%)');}
  else {add('Spread co',ext.spreadRatio,'×',0,ext.spreadRatio==null?null:(1-ext.spreadRatio)/.6,'q=clamp((1−spreadRatio)/.6)');add('Vị trí trong range',ext.location,'tỷ lệ',1,ext.location==null?null:1-ext.location/.35,'q=clamp(1−vị trí/.35)');}
  const v=profile==='RISING'?ext.volumeRatio:ext.volumeRatio20;add('Volume co',v,'×',2,v==null?null:(1-v)/.7,'q=clamp((1−ratio volume)/.7)');flowTerm(3);
 }else if(profile==='COMPRESSION'){
  add('Độ co so lịch sử',band.ratio,'×',0,band.ratio==null?null:1-band.ratio,'q=clamp(1−width/median120); cùng nhóm với percentile, không cộng phiếu thứ hai');
  let duration=0;for(let j=i;j>=Math.max(20,i-9);j--){if(!bandRead(c.slice(Math.max(0,j-141),j+1)).squeeze)break;duration++;}
  add('Số nến BB nén liên tiếp',duration,'nến',1,duration/10,'q=min(số nến nén,10)/10');
  const distance=good(ma20)&&ma20>0?Math.abs(b.close/ma20-1)*100:null;add('Giữ gần MA20',distance,'%',2,distance==null?null:1-distance/5,'q=clamp(1−|close/MA20−1|/5%)');flowTerm(3);
 }else if(profile==='SMC'){
  const given=(r as RuleSignal&{qualitySwingLows?:number[]}).qualitySwingLows,lows=given??significantZigZag(c.slice(0,i+1),smcSwingFraction(p)).filter(z=>z.kind==='L').slice(-2).map(z=>z.price),low=lows.at(-1),old=lows.at(-2),step=good(low)&&good(old)&&good(atr)&&atr>0?(low-old)/atr:null;
  add('Đáy swing nâng / ATR',step,'ATR',0,step==null?null:step/2,'q=clamp((đáy xác nhận cuối−đáy trước)/ATR/2); không dùng pivot chưa xác nhận');touchTerm(1);closeTerm(2);flowTerm(3);
 }else if(profile==='RISK'){
  const breach=good(a)&&good(atr)&&atr>0?(a-b.close)/atr:null;
  add('Độ xuyên mốc',breach,'ATR',0,breach==null?null:breach,'q=clamp((mốc−close)/ATR)');
  add('RVOL khi cảnh báo',rv,'×',1,rv==null?null:(rv-1)/1.5,'q=clamp((RVOL−1)/1.5)');closeTerm(2);flowTerm(3);
 }else{touchTerm(0);closeTerm(1);trendTerm(2);flowTerm(3);}
 if(stage==='TRIGGER'&&profile!=='DIVERGENCE'&&good(reclaim)&&reclaim>1.5)deductions.push({points:round(Math.min(15,(reclaim-1.5)*10)),reason:'Close đã xa mốc hơn1.5 ATR; không thưởng vô hạn cho vượt quá xa.'});
 const coverage=terms.filter(t=>t.value!=null).reduce((s,t)=>s+t.max,0),score=coverage>=70?Math.max(0,Math.min(100,Math.round(terms.reduce((s,t)=>s+t.points,0)-deductions.reduce((s,t)=>s+t.points,0)))):null;
 return {version:'SIG-1',profile,score,coverage,terms,deductions,limits:[config.note,'Chỉ so với cùng rule, khung và chiều; không phải xác suất thắng hay điểm Sức mạnh cổ phiếu.','Trọng số/ngưỡng là giả thuyết, chưa kiểm chứng lợi thế VN; chỉ dùng dữ liệu tới ngày xác nhận.','Thiếu số đo không phân bổ lại điểm. Tín hiệu tương quan giữa nhiều bộ không là nhiều bằng chứng độc lập.']};
}
