import {catalog} from './signals.mjs';
import {emaSeries} from '../quant/math';
import {SMART_PRESETS} from '../smart-filters';

const additions=[
 ['KC','Kênh Keltner','Vượt biên trên','Lần đầu đóng vượt EMA20 + 2 ATR14.'],
 ['KC_DI','Kênh Keltner','Vượt biên có xu hướng','KC, ADX14 ≥25 đang tăng và +DI > −DI.','KC'],
 ['BAND','Nén biến động','Thoát vùng nén','Dải Bollinger 20 nằm trong Keltner phiên trước. Nay đóng trên cả hai biên trên.'],
 ['BAND_VOL','Nén biến động','Thoát nén có cầu','BAND, khối lượng ≥1,3 lần trung bình 20 phiên trước và CMF20 dương.','BAND'],
 ['RANGE50','Hồi trong xu hướng','RSI lấy lại 50','MA50 tăng 5 phiên, giá trên MA50, RSI14 giữ 40 trong 10 phiên và vừa vượt 50.'],
 ['RANGE_FLOW','Hồi trong xu hướng','RSI có dòng tiền','RANGE50, CMF20 dương và giá vượt đỉnh phiên trước.','RANGE50'],
 ['EMA_GROUP','Đồng thuận ngành','EMA21 cùng ngành','EMA21 hồi giữ, ngành dẫn và mã mạnh hơn chỉ số trong 20 phiên.','EMA21'],
 ['HIGH_GROUP','Đồng thuận ngành','Đỉnh 20 cùng ngành','DC20, ngành dẫn và mã mạnh hơn chỉ số trong 20 phiên.','DC20'],
];
const groupOf=id=>/^(EMA|SMA|CROSS|FLOW)/.test(id)?'Đường trung bình':
 /^(DC|HIGH|BOX)/.test(id)?'Vượt đỉnh':/^(RSI|MEAN)/.test(id)?'Hồi trung bình':
 /^(CLOUD|Kijun)/.test(id)?'Ichimoku':'Giá và khối lượng';
export const methods=[
 ...catalog.map(r=>({...r,family:r.family==='Biến thể đối chứng'?groupOf(r.id):r.family,
  note:SMART_PRESETS.find(p=>p.id===r.id)?.note??r.label})),
 ...additions.map(([id,family,label,note,base])=>({id,family,label,note,base})),
];

// Cùng phiên VNINDEX, bỏ chính mã xét. Không dùng hạng ngành hôm nay cho phiên cũ.
export function sectorContext(quotes,index){
 const groups=new Map();
 for(const q of quotes){
  if(!q.industry)continue;
  if(!groups.has(q.industry))groups.set(q.industry,Array.from(index,()=>({n:0,rs:0,above:0})));
  const days=groups.get(q.industry),a=q.sessions;
  let sum=0;
  for(let i=0;i<a.length;i++){
   sum+=a[i].close;
   if(i<20)continue;
   sum-=a[i-20].close;
   if(!a[i].volume)continue;
   const d=days[index.length-a.length+i];
   d.n++;d.rs+=a[i].close/a[i-20].close;d.above+=Number(a[i].close>sum/20);
  }
 }
 return (industry,{f,off},i)=>{
  const d=groups.get(industry)?.[i+off];
  if(!d||d.n<4)return null;
  const n=d.n-1,own=f.close[i]/f.close[i-20],market=index[i+off].close/index[i+off-20].close;
  const breadth=(d.above-Number(f.close[i]>f.ma20[i]))/n,rs=100*((d.rs-own)/n-market);
  return {n,breadth,rs,strong:breadth>=.6&&rs>0&&own>market};
 };
}

export function radarRules(data,industry,context){
 const {a,f}=data,ema=emaSeries(f.close,20),upper=i=>ema[i]+2*f.atr14[i];
 return i=>{
  const c=f.close[i],p=f.close[i-1],j=i-1;
  const ids=data.triggers(i),peer=context(industry,data,i);
  const kc=c>upper(i)&&p<=upper(j);
  if(kc){
   ids.push('KC');
   if(f.adx14[i]>=25&&f.adx14[i]>f.adx14[j]&&f.plusDi[i]>f.minusDi[i])ids.push('KC_DI');
  }
  if(f.bbUpper[j]<=upper(j)&&f.bbLower[j]>=ema[j]-2*f.atr14[j]&&c>Math.max(upper(i),f.bbUpper[i])){
   ids.push('BAND');
   if(a[i].volume>=1.3*f.volMa20[j]&&f.cmf20[i]>0)ids.push('BAND_VOL');
  }
  if(c>f.ma50[i]&&f.ma50[i]>f.ma50[i-5]&&f.rsi14[j]<=50&&f.rsi14[i]>50&&Math.min(...f.rsi14.slice(i-9,i))>=40){
   ids.push('RANGE50');
   if(f.cmf20[i]>0&&c>a[j].high)ids.push('RANGE_FLOW');
  }
  if(peer?.strong){
   if(ids.includes('EMA21'))ids.push('EMA_GROUP');
   if(ids.includes('DC20'))ids.push('HIGH_GROUP');
  }
  const warnings=[];
  if(c<ema[i]&&p>=ema[j])warnings.push('Mới mất EMA20');
  if(c<Math.min(...f.low.slice(i-10,i)))warnings.push('Thủng đáy 10 phiên');
  if(f.rsi14[j]>=70&&f.rsi14[i]<70)warnings.push('RSI rơi khỏi 70');
  if(c<ema[i]-2*f.atr14[i]&&p>=ema[j]-2*f.atr14[j])warnings.push('Thủng biên dưới Keltner');
  return {ids,peer,warnings};
 };
}

// Chỉ xét thông tin của mã, chỉ báo và ngành. Không nhận pha, vé hay điểm Focus.
// Dùng chung cho phiên chốt, lịch sử Radar và đối chứng chính sách.
export function opportunityAt(read,data,i){
 if(i<60||!data.a[i]?.volume)return {ids:[],warnings:[]};
 return read(i);
}
