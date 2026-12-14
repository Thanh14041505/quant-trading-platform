import type {Candle} from './quant/types';
import type {Features} from './quant/indicators';
import {computeFeatures} from './quant/indicators';
import {closedDaily} from './money-flow/pack';
import {vnDateFromUnix as day} from './quant/dates';

/** Fixed, auditable heuristic; not calibrated win probability or a trade gate. */
import {liquidity20} from './liquidity';
import type {Feed} from './model';
export const STRENGTH_VERSION='STRENGTH-1';
export interface StrengthTerm {label:string;value:number|null;unit:string;points:number;max:number;formula:string}
export interface StrengthGroup {id:string;label:string;points:number;max:number;terms:StrengthTerm[]}
export interface StrengthAdjustment {label:string;points:number;reason:string}
export interface RelativeRead {period:number;stock:number;benchmark:number;relative:number;from:string;to:string}
export interface StrengthScore {
 version:string;score:number|null;raw:number;coverage:number;asOf:string|null;excludedIntraday:boolean;
 groups:StrengthGroup[];adjustments:StrengthAdjustment[];caps:{max:number;reason:string}[];
 relative:RelativeRead[];missing:string[];label:string;summary:string;
}
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const finite=(v:number|null|undefined):v is number=>v!=null&&Number.isFinite(v);
const round=(v:number)=>Math.round(v*10)/10;
const maps=new WeakMap<Candle[],Map<string,Candle>>();
function dated(c:Candle[]){let map=maps.get(c);if(!map){map=new Map(c.map(b=>[day(b.time),b]));maps.set(c,map);}return map;}
/** Exact sessions, no forward fill/interpolation or carrying an older index close. */
export function strengthRelative(c:Candle[],bm:Candle[],period:number):RelativeRead|null {
 if(c.length<=period||!bm.length||day(c.at(-1)!.time)!==day(bm.at(-1)!.time))return null;
 const w=c.slice(-period-1),bw=bm.slice(-period-1),map=dated(bm);
 if(bw.length!==w.length||w.some((b,k)=>day(b.time)!==day(bw[k].time)))return null;
 const first=w[0],last=w.at(-1)!,b0=map.get(day(first.time))!,b1=map.get(day(last.time))!;
 if(![first.close,last.close,b0.close,b1.close].every(v=>finite(v)&&v>0))return null;
 const stock=(last.close/first.close-1)*100,benchmark=(b1.close/b0.close-1)*100;
 return {period,stock,benchmark,relative:(last.close/first.close/(b1.close/b0.close)-1)*100,from:day(first.time),to:day(last.time)};
}
export function strengthLabel(score:number|null){return score==null?'Chưa đủ dữ liệu':score>=85?'Rất mạnh theo quy tắc':score>=70?'Mạnh':score>=55?'Khá / cần chọn lọc':score>=40?'Trung bình':'Yếu';}
export function strengthScore(candles:Candle[],benchmark:Candle[],options:{stockAt:number;benchmarkAt:number;features?:Features;feed?:Feed;clock?:number}):StrengthScore {
 const c=closedDaily(candles,options.stockAt),bm=closedDaily(benchmark,options.benchmarkAt),n=c.length,i=n-1,last=c[i];
 // All consumed feature arrays are trailing/causal. A raw feature pack can be
 // indexed at the last CLOSED bar even if its final raw bar is still forming.
 // This avoids computing thousands of indicators again merely to drop one bar.
 const f=options.features??computeFeatures(c);
 const missing:string[]=[],groups:StrengthGroup[]=[],adjustments:StrengthAdjustment[]=[],caps:StrengthScore['caps']=[];
 const relative=[20,60].map(p=>strengthRelative(c,bm,p)).filter((r):r is RelativeRead=>!!r);
 const rel=(p:number)=>relative.find(r=>r.period===p),ret20=rel(20),ret60=rel(60);
 const term=(label:string,value:number|null|undefined,unit:string,max:number,lo:number,hi:number,formula:string,reverse=false):StrengthTerm=>{
  const valid=finite(value);if(!valid)missing.push(label);
  return {label,value:valid?value:null,unit,max,points:valid?round(max*clamp(reverse?(hi-value)/(hi-lo):(value-lo)/(hi-lo))):0,formula};
 };
 const group=(id:string,label:string,max:number,terms:StrengthTerm[])=>groups.push({id,label,max,terms,points:round(terms.reduce((s,t)=>s+t.points,0))});
 const ratio=(a:number|null|undefined,b:number|null|undefined)=>finite(a)&&finite(b)&&b>0?(a/b-1)*100:null;
 const p=last?.close,ma20=f.ma20[i],ma50=f.ma50[i],ma200=f.ma200[i];
 group('RELATIVE','Sức mạnh so VNINDEX',30,[
  term('RS20',ret20?.relative,'%',15,0,10,'15 × clamp(RS20 / 10%; 0; 1)'),
  term('RS60',ret60?.relative,'%',15,0,20,'15 × clamp(RS60 / 20%; 0; 1)'),
 ]);
 group('TREND','Xu hướng giá',25,[
  term('Giá so MA50',ratio(p,ma50),'%',10,0,10,'10 × clamp((C/MA50 − 1) / 10%; 0; 1)'),
  term('MA20 so MA50',ratio(ma20,ma50),'%',5,0,5,'5 × clamp((MA20/MA50 − 1) / 5%; 0; 1)'),
  term('Độ dốc MA50 qua 10 phiên',ratio(ma50,f.ma50[i-10]),'%',5,0,3,'5 × clamp((MA50/MA50[t−10] − 1) / 3%; 0; 1)'),
  term('Giá so MA200',ratio(p,ma200),'%',5,0,15,'5 × clamp((C/MA200 − 1) / 15%; 0; 1)'),
 ]);
 const w=c.slice(-20),vol=w.reduce((s,b)=>s+b.volume,0);
 let signed=0;for(let k=Math.max(1,n-20);k<n;k++)signed+=Math.sign(c[k].close-c[k-1].close)*c[k].volume;
 group('FLOW','Hành vi giá–volume',20,[
  term('CMF20',vol>0&&n>=20?f.cmf20[i]:null,'',10,0,.2,'10 × clamp(CMF20 / 0.20; 0; 1)'),
  term('Cân bằng volume tăng/giảm 20 phiên',vol>0&&n>=21?signed/vol:null,'',10,0,.35,'10 × clamp(Σ sign(ΔC)×V / ΣV / 0.35; 0; 1)'),
 ]);
 let peak=0,mdd=0;for(const b of w){peak=Math.max(peak,b.close);if(peak>0)mdd=Math.max(mdd,(1-b.close/peak)*100);}
 let down=0,ownDown=0,count=0;const map=dated(bm);
 for(let k=Math.max(1,n-20);k<n;k++){
  const a=map.get(day(c[k-1].time)),b=map.get(day(c[k].time));if(!a||!b||a.close<=0)continue;
  const br=b.close/a.close-1;if(br<0){count++;down-=br;ownDown+=Math.max(0,1-c[k].close/c[k-1].close);}
 }
 group('RESILIENCE','Khả năng giữ giá',15,[
  term('Drawdown close trong 20 phiên',n>=20?mdd:null,'%',10,0,15,'10 × clamp(1 − MDD20 / 15%; 0; 1)',true),
  term('Mức giảm khi VNINDEX giảm',count>=3&&down>0?ownDown/down:null,'×',5,0,1.5,'5 × clamp(1 − downsideCapture / 1.5; 0; 1); cần ≥3 phiên chỉ số giảm',true),
 ]);
 const {avgValue20:value,valueBasis}=liquidity20(options.feed,c,options.clock??options.stockAt);
 // Absolute liquidity is stable across scan subsets; no percentile rescaling.
 const liquid=term(valueBasis==='MATCHED'?'GTGD20 khớp lệnh':'GTGD20 xấp xỉ',value!=null&&value>0?value/1e9:null,'tỷ VNĐ',10,1,50,'10 × clamp(log(GTGD20 / 1 tỷ) / log(50); 0; 1); 1 tỷ→0, 50 tỷ→10');
 liquid.points=value!=null&&value>0?round(10*clamp(Math.log(value/1e9)/Math.log(50))):0;
 group('LIQUIDITY','Thanh khoản',10,[liquid]);
 const atr=f.atr14[i],stretch=finite(p)&&finite(ma20)&&finite(atr)&&atr>0?(p-ma20)/atr:null;
 if(stretch!=null&&stretch>2)adjustments.push({label:'Giá kéo dài khỏi MA20',points:round(12*clamp((stretch-2)/4)),reason:`(C−MA20)/ATR14 = ${stretch.toFixed(2)}×; chỉ trừ phần >2×, tối đa12 điểm tại6×.`});
 let supply=0;
 for(let k=Math.max(20,n-5);k<n;k++){
  const b=c[k],avg=c.slice(k-20,k).reduce((s,b)=>s+b.volume,0)/20,loc=b.high>b.low?(b.close-b.low)/(b.high-b.low):.5;
  if(avg>0&&b.volume/avg>=1.5&&b.close<b.open&&b.close<c[k-1].close&&loc<=.3)supply++;
 }
 if(supply)adjustments.push({label:'Áp lực cung gần đây',points:Math.min(8,supply*4),reason:`${supply}/5 phiên: RVOL≥1.5× TB20 trước phiên, nến đỏ, close giảm và ở≤30% biên nến; tối đa8 điểm.`});
 if(n<200)missing.push('Cần ít nhất200 nến D đã chốt để so sánh đầy đủ');
 if(!bm.length||!last||day(last.time)!==day(bm.at(-1)!.time))missing.push('Phiên chốt cổ phiếu và VNINDEX không khớp');
 if(last&&last.volume<=0)missing.push('Phiên chốt cuối không có khối lượng');
 if(ret20&&ret60&&ret20.stock<0&&ret60.stock<0)caps.push({max:59,reason:'Giá giảm cả20 và60 phiên: mạnh tương đối chưa đồng nghĩa xu hướng tăng tuyệt đối.'});
 if(n>=51&&finite(ma50)&&finite(f.ma50[i-1])&&last.close<ma50&&c[i-1].close<f.ma50[i-1]!)caps.push({max:59,reason:'Hai phiên đóng dưới MA50: không xếp nhóm mạnh chỉ nhờ một nhóm khác.'});
 const raw=round(groups.reduce((s,g)=>s+g.points,0)),coverage=groups.flatMap(g=>g.terms).filter(t=>t.value!=null).reduce((s,t)=>s+t.max,0);
 const ready=n>=200&&!!ret20&&!!ret60&&!!last&&last.volume>0&&value!=null&&value>0&&finite(ma200);
 const score=ready?Math.max(0,Math.min(...[100,...caps.map(c=>c.max)],Math.round(raw-adjustments.reduce((s,a)=>s+a.points,0)))):null;
 return {version:STRENGTH_VERSION,score,raw,coverage,groups,adjustments,caps,relative,missing,asOf:last?day(last.time):null,excludedIntraday:c.length<candles.length||bm.length<benchmark.length,label:strengthLabel(score),summary:score==null?'Chưa đủ dữ liệu đồng bộ để xếp hạng sức mạnh.':`Tổng nhóm ${raw.toFixed(1)} − khoản trừ ${round(adjustments.reduce((s,a)=>s+a.points,0))}${caps.length?' · có trần bảo vệ':''} → ${score}/100. Điểm kỹ thuật D20/60, không phải định giá doanh nghiệp hay quyền mua.`};
}

export type StrengthBand='all'|'strong'|'veryStrong'|'weak';
export function strengthMatches(s:StrengthScore|undefined,band:StrengthBand){return band==='all'||s?.score!=null&&(band==='strong'?s.score>=70:band==='veryStrong'?s.score>=85:s.score<40);}
export function strengthRank(symbol:string,score:StrengthScore|undefined,rows:{row:{symbol:string;status?:string};strength?:StrengthScore}[]){
 if(score?.score==null)return null;
 const eligible=rows.filter(a=>a.row.status==='OK'&&a.strength?.score!=null&&a.strength.asOf===score.asOf);
 if(!eligible.some(a=>a.row.symbol===symbol))return null;
 return {rank:1+eligible.filter(a=>a.strength!.score!>score.score!).length,n:eligible.length};
}
