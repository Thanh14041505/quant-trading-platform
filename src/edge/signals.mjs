import {computeFeatures} from '../quant/indicators';
import {emaSeries} from '../quant/math';
import {FAMILIES} from '../overview/families';
import {createRuleContext,smartExecutionAt} from '../strategy-lab/rules';
import {SMART_PRESETS} from '../smart-filters';

const extra={
 ...Object.fromEntries(['SMA9','SMA20','SMA50','SMA200','EMA9','EMA21','EMA20','EMA50','EMA200','Kijun26']
   .map(k=>[k,'Hồi giữ '+k+' đang tăng, đóng vượt lại đường'])),
 CROSS921:'EMA9 cắt lên EMA21',FLOW21:'Hồi EMA21, CMF và RS20 dương, tuần trên MA20',
 DC20:'Đóng vượt đỉnh 20 phiên',DC55:'Đóng vượt đỉnh 55 phiên',HIGH252:'Đóng vượt đỉnh 52 tuần (252 phiên)',
 BOX:'Hộp Darvas xấp xỉ · đỉnh giữ 3 phiên, biên 20 ngày ≤12%, vượt có lực',
 ABSORB:'Hấp thụ · phiên trước rút chân khối lượng lớn, nay vượt đỉnh',
 RSI2:'RSI2 vượt lại 10 trên MA200',RSI5:'RSI5 vượt lại 25 trên MA200',
 MEAN:'Hồi vào Bollinger từ dưới dải, RSI14 dưới 40',
 CLOUD52:'Vượt mây 9/26/52, Tenkan trên Kijun',CLOUD26:'Vượt mây 9/17/26, Tenkan trên Kijun',
 ANCHOR:'Lấy lại VWAP từ đáy 60 phiên với RS20 dương',VOLUME:'Lấy lại vùng giá có khối lượng lớn nhất 60 phiên',
};
export const catalog=[...FAMILIES.flatMap(f=>f.ids.map(id=>({id,family:f.name,label:SMART_PRESETS.find(p=>p.id===id)?.name??id}))),
 ...Object.entries(extra).map(([id,label])=>({id,label,family:'Biến thể đối chứng'}))];
export const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const high=(v,i,n)=>Math.max(...v.slice(i-n+1,i+1));
const low=(v,i,n)=>Math.min(...v.slice(i-n+1,i+1));

function rsi(c,n){
 let u=0,d=0;
 return c.map((p,i)=>{
  if(!i)return null;
  const delta=p-c[i-1],decay=i<=n?1:(n-1)/n;
  u=u*decay+Math.max(0,delta);d=d*decay+Math.max(0,-delta);
  return i<n?null:u+d?100*u/(u+d):50;
 });
}

// Giá điển hình đại diện cả thanh ngày. Không có sổ lệnh để phân bổ theo từng bước giá.
export function volumeLevels(a){
 if(!a.length)return {};
 const l=Math.min(...a.map(b=>b.low)),h=Math.max(...a.map(b=>b.high)),bins=Array(20).fill(0);
 let sum=0,v=0;
 for(const b of a){
  if(b.low===l){sum=0;v=0;}
  const p=(b.high+b.low+b.close)/3;
  sum+=p*b.volume;v+=b.volume;
  bins[h===l?0:Math.min(19,Math.floor(20*(p-l)/(h-l)))]+=b.volume;
 }
 return {anchor:v?sum/v:null,poc:Math.max(...bins)>0?l+(h-l)*(bins.indexOf(Math.max(...bins))+.5)/20:null};
}

export function prepare(q,index,settings,requested){
 // Các phần nghiên cứu chỉ cần một số quy tắc vẫn dùng cùng hàm xác nhận như Radar.
 const ids=FAMILIES.flatMap(f=>f.ids).filter(id=>!requested||requested.has(id));
 const a=q.sessions,f=computeFeatures(a),c=f.close;
 const ctx=createRuleContext(a,index,settings),off=q.start??index.length-a.length;
 const mid=(i,n)=>(high(f.high,i,n)+low(f.low,i,n))/2;
 const curves={SMA9:f.ma9,SMA20:f.ma20,SMA50:f.ma50,SMA200:f.ma200,
  Kijun26:c.map((_,i)=>i<25?null:mid(i,26))};
 for(const n of [9,21,20,50,200])curves['EMA'+n]=emaSeries(c,n);
 const fast=rsi(c,2),slow=rsi(c,5);
 function triggers(i){
  const b=a[i],p=a[i-1],price=c[i],hits=[];
  if(i<60||!b.volume||q.active?.[i]===false)return hits;
  for(const id of ids)if(smartExecutionAt(ctx,i,id,'D').buy)hits.push(id);
  const hit=(k,yes)=>{if(yes)hits.push(k);};
  const rs=price/c[i-20]>index[i+off].close/index[i+off-20].close;
  for(const [id,v] of Object.entries(curves))hit(id,v[i-5]>0&&v[i]>v[i-5]&&b.low<=v[i]&&price>v[i]&&price>p.close);
  hit('CROSS921',curves.EMA9[i]>curves.EMA21[i]&&curves.EMA9[i-1]<=curves.EMA21[i-1]);
  const w=ctx.wIndex[i];
  hit('FLOW21',hits.includes('EMA21')&&rs&&f.cmf20[i]>0&&w>=19&&ctx.w.candles[w].close>ctx.w.ma[20][w]);
  for(const n of [20,55,252])hit(n===252?'HIGH252':'DC'+n,i>=n&&price>high(f.high,i-1,n));
  const cap=high(f.high,i-1,20);
  hit('BOX',price>cap&&high(f.high,i-1,3)<cap&&cap/low(f.low,i-1,20)<=1.12&&b.volume>1.3*f.volMa20[i-1]);
  hit('ABSORB',p.volume>1.5*f.volMa20[i-2]&&p.close-p.low>.65*(p.high-p.low)&&p.low<=low(f.low,i-2,10)&&price>p.high);
  hit('RSI2',i>=199&&price>f.ma200[i]&&fast[i-1]<=10&&fast[i]>10);
  hit('RSI5',i>=199&&price>f.ma200[i]&&slow[i-1]<=25&&slow[i]>25);
  hit('MEAN',p.close<f.bbLower[i-1]&&price>=f.bbLower[i]&&f.rsi14[i]<40);
  for(const [k,n] of [[26,52],[17,26]]){
   const cloud=j=>Math.max((mid(j-26,9)+mid(j-26,k))/2,mid(j-26,n));
   hit('CLOUD'+n,i>=n+26&&mid(i,9)>mid(i,k)&&price>cloud(i)&&p.close<=cloud(i-1));
  }
  const {anchor,poc}=volumeLevels(a.slice(i-60,i));
  hit('ANCHOR',rs&&anchor>0&&price>anchor&&p.close<=anchor);
  hit('VOLUME',poc>0&&price>poc&&p.close<=poc);
  return hits;
 }
 return {a,f,off,triggers,week:i=>{
  const w=ctx.wIndex[i];return w>=19&&ctx.w.candles[w].close>ctx.w.ma[20][w];
 }};
}

const changes=v=>v.slice(1).map((x,i)=>x/v[i]-1);
function relation(x,y,beta=false){
 if(x.length!==y.length||x.length<20||!y.every(Number.isFinite))return null;
 const mx=mean(x),my=mean(y),cov=mean(x.map((p,i)=>(p-mx)*(y[i]-my)));
 const v=mean(y.map(p=>(p-my)**2)),d=beta?v:Math.sqrt(v*mean(x.map(p=>(p-mx)**2)));
 return d>0?cov/d:null;
}

export function character({a,f,off},index,sector){
 const c=f.close,i=c.length-1;
 if(i<60)return {};
 const moves=changes(c.slice(-61)),bench=changes(index.slice(i+off-60,i+off+1).map(b=>b.close));
 let peak=0,dd=0,under=0,recovery=0,bounces=0,touches=0,fail=0,breaks=0;
 for(let j=Math.max(i-251,1);j<=i;j++){
  peak=Math.max(peak,c[j]);dd=Math.min(dd,c[j]/peak-1);
  under=c[j]===peak?0:under+1;recovery=Math.max(recovery,under);
  if(j<20||j>i-5)continue;
  if(f.low[j]<=f.ma20[j]&&c[j]>=f.ma20[j]){touches++;if(c[j+5]>c[j])bounces++;}
  const cap=high(f.high,j-1,20);
  if(c[j]>cap){breaks++;if(c[j+5]<cap)fail++;}
 }
 const path=mean(c.slice(-60).map((x,j)=>Math.abs(x-c[i-60+j])))*60;
 return {'ATR14 %':100*f.atr14[i]/c[i],'ADX14':f.adx14[i],'Hiệu suất đường giá 60':path?Math.abs(c[i]-c[i-60])/path:null,
  'Gap tuyệt đối TB %':100*mean(a.slice(-60).map((b,j)=>Math.abs(b.open/c[i-60+j]-1))),
  'Tự tương quan':relation(moves.slice(1),moves.slice(0,-1)),'Beta 60':relation(moves,bench,true),
  'Tương quan ngành 60':sector?relation(moves,sector):null,'RS60 %':100*(c[i]/c[i-60]/(index[i+off].close/index[i+off-60].close)-1),
  'Sụt đỉnh %':100*dd,'Lâu nhất dưới đỉnh (phiên)':recovery,'Số lần giữ MA20':touches,'Tăng sau 5 phiên %':touches?100*bounces/touches:null,
  'Số lần vượt đỉnh':breaks,'Thất bại sau 5 phiên %':breaks?100*fail/breaks:null};
}
