import {boardFor} from '../entry-pricing';
import {vnDateFromUnix} from '../quant/dates';
import {fillPrice,lockedSide,firstTouch,tickSize} from '../quant/fills';
import {tradingCosts} from '../trading-costs';

export const entries={SUPPORT:'Hỗ trợ MA20',GAP:'Mở cửa không vượt 1 ATR',SPLIT:'Nửa mở cửa, nửa tại MA20',OPEN:'Mở phiên sau',BREAK:'Vượt đỉnh tín hiệu',RETEST:'Chờ kiểm định lại giá đóng',LATE:'Trễ một phiên'};
export const exits={BASE:'SL 2 ATR',TIME:'Chỉ theo thời gian',SWING:'Đáy 10 / 2R',TRAIL:'Chandelier 3 ATR',MA:'Mất MA20',CAP:'Cản 60 phiên',HALF:'Bán nửa 1R + bám đỉnh'};
export const horizons=[3,5,10,20,60];

export function simulator({a,f,off},index,symbol,settings){
 const boards=a.map(b=>boardFor(settings,symbol,vnDateFromUnix(b.time)));
 const normal=tradingCosts(settings),stress=tradingCosts(Object.fromEntries(['buyFee','sellFee','sellTax','slippage'].map(k=>[k,settings[k]*2])));
 const buy=(p,j,c)=>fillPrice(p,'BUY',c.slip,boards[j])*(1+c.buyFeeRate);
 const sell=(p,j,c)=>fillPrice(p,'SELL',c.slip,boards[j])*(1-c.sellFeeRate);
 const blocked=(j,side)=>lockedSide(a[j],a[j-1].close,boards[j],side);
 function levels(i,p,mode){
  const stop=mode==='SWING'?Math.min(...f.low.slice(i-9,i+1))-.25*f.atr14[i]:p-2*f.atr14[i];
  const target=mode==='CAP'?Math.max(...f.high.slice(i-59,i+1)):mode==='SWING'?p+2*(p-stop):mode==='HALF'?2*p-stop:null;
  if(!(stop>0&&stop<p)||target!=null&&target<=p)return null;
  return {stop:mode==='TIME'?null:stop,target,risk:p-stop};
 }
 function support(i){
  const limit=Math.min(a[i].close,f.ma20[i]);
  const tick=tickSize(limit,boards[i]);
  return Math.floor(limit/tick)*tick;
 }
 function plan(i,entry,mode){
  const b=a[i],p=entry==='BREAK'?b.high+tickSize(b.high,boards[i]):entry==='SUPPORT'?support(i):entry==='SPLIT'?(support(i)+b.close)/2:b.close;
  const l=levels(i,p,mode);
  return l?{entry:p,stop:l.stop,target:l.target}:null;
 }
 // Đo phản ứng giá độc lập. Không loại các tín hiệu chồng nhau ở bảng này.
 function forward(i){
  const j=i+1;
  if(!a[j]||blocked(j,'BUY'))return [];
  const debit=buy(a[j].open,j,normal);
  return horizons.map(h=>{
   let k=i+h;
   while(a[k]&&blocked(k,'SELL'))k++;
   if(!a[k])return null;
   const net=100*(sell(a[k].close,k,normal)/debit-1);
   return {net,excess:net-100*(index[k+off].close/index[j+off].open-1)};
  });
 }
 function trade(i,entry='OPEN',mode='BASE',duration=10,retestPrice=a[i].close,queueEarlyStop=false){
  const j=i+(entry==='LATE'?2:1),b=a[j];
  if(!b)return {state:'pending'};
  const trigger=a[i].high+tickSize(a[i].high,boards[j]);
  if(blocked(j,'BUY')||entry==='BREAK'&&b.high<trigger||entry==='RETEST'&&b.low>retestPrice)return {state:'miss'};
  if(entry==='GAP'&&b.open>a[i].close+f.atr14[i])return {state:'miss'};
  const limit=support(i),retest=entry==='SUPPORT'||entry==='SPLIT';
  if(retest&&!(limit>0))return {state:'miss'};
  if(entry==='SUPPORT'&&b.low>limit)return {state:'miss'};
  const second=b.low<=limit?Math.min(b.open,limit):null;
  const p=entry==='SUPPORT'?second:entry==='SPLIT'&&second?(b.open+second)/2:entry==='BREAK'?Math.max(b.open,trigger):entry==='RETEST'?Math.min(b.open,retestPrice):b.open;
  const l=levels(i,p,mode);
  if(!l)return {state:'miss'};
  let {stop,target}=l;
  const paid=c=>entry==='SPLIT'&&second?(buy(b.open,j,c)+buy(second,j,c))/2:buy(p,j,c);
  const debit=paid(normal),expensive=paid(stress),fraction=entry==='SPLIT'&&!second ? .5 : 1;
  let weight=1,credit=0,heavy=0,mae=0,mfe=0,real=0,breach=false,queued=false,peak=p;
  const take=(x,k,size)=>{
   credit+=size*sell(x,k,normal);heavy+=size*sell(x,k,stress);weight-=size;
  };
  // Dữ liệu ngày không cho biết thứ tự khớp chiều T+2. Lần đầu bán là mở cửa T+3.
  for(let k=j;k<a.length;k++){
   const bar=a[k],eligible=k>=j+3;
   const hit=stop==null?null:firstTouch(bar,stop,target);
   const locked=blocked(k,'SELL');
   const time=k>=j+duration,ma=mode==='MA'&&a[k-1].close<f.ma20[k-1];
   if(!eligible&&hit?.barrier==='SL'){
    breach=true;
    // Nghiên cứu kỳ thoát đặt trước lệnh bán khi hàng về. Giữ nguyên phép đo Radar cũ.
    if(queueEarlyStop)queued=true;
   }
   const openExit=eligible&&(queued||time||ma);
   const exit=openExit?bar.open:hit?.price;
   const partial=mode==='HALF'&&hit?.barrier==='TP1'&&!openExit;
   const done=eligible&&!locked&&exit!=null&&!partial;
   // Không lấy cực trị sau khi bán. Với hai rào cùng nến ưu tiên lỗ.
   const mark=done?exit:bar.low;
   mae=Math.min(mae,100*(mark/p-1));
   const top=done?exit:k===j&&['BREAK','RETEST','SPLIT','SUPPORT'].includes(entry)?bar.close:bar.high;
   mfe=Math.max(mfe,100*(top/p-1));
   if(eligible&&!locked)real=Math.max(real,100*(top/p-1));
   if(eligible&&locked&&(openExit||hit?.barrier==='SL'))queued=true;
   if(eligible&&!locked&&exit!=null){
    if(partial){take(exit,k,.5);target=null;}
    else{
     take(exit,k,weight);
     const net=100*(credit/debit-1);
     return {state:'done',debit,credit,fraction,risk:l.risk,start:i+off,end:k+off,net,heavy:100*(heavy/expensive-1),r:(credit-debit)/l.risk,
      excess:net-100*(index[k+off].open/index[j+off].open-1),mae,mfe,real,breach:+breach,
      reason:queued?'Hoãn bán':time?'Thời gian':ma?'MA20':hit.barrier};
    }
   }
   peak=Math.max(peak,k===j&&(retest||entry==='RETEST')?bar.close:bar.high);
   if(mode==='TRAIL'||mode==='HALF'&&weight<1)stop=Math.max(stop,peak-3*f.atr14[k]);
  }
  return {state:'pending'};
 }
 return {plan,forward,trade};
}
