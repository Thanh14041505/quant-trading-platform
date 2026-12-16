import {turnovers} from '../liquidity';
import {deskRegime} from './engine';
import type {Candle} from '../quant/types';import type {Feed} from '../model';import {daily} from '../overview/market';import {vnDateFromUnix as day,sessionIndex} from '../quant/dates';
export function breakoutAt(c:Candle[],i:number){if(i<20)return null;const prev=c.slice(i-20,i),level=Math.max(...prev.map(b=>b.high)),v=prev.reduce((a,b)=>a+b.volume,0)/20,b=c[i],loc=b.high>b.low?(b.close-b.low)/(b.high-b.low):.5;return b.close>level&&v>0&&b.volume/v>=1.3&&loc>=.65?{level}:null;}
export function marketInternals(feeds:Record<string,Feed>,scope:string[],membership:Record<string,{id:string;name:string}|null|undefined>={},demo=/demo/i.test(feeds.VNINDEX?.source??'')){
 const b=daily(feeds.VNINDEX,demo),session=b.length?day(b.at(-1)!.time):null,priorSession=b.length>=6?day(b.at(-6)!.time):null;
 // Use consecutive VNINDEX sessions for every denominator, including the five-day comparison.
 const dates=b.slice(-200).map(bar=>day(bar.time));
 const rows=scope.flatMap(symbol=>{
   const bars=daily(feeds[symbol],demo);
   let n=0;
   while(n<dates.length&&n<bars.length){
     const bar=bars.at(-1-n)!;
     if(!(bar.close>0&&Number.isFinite(bar.close)&&bar.time>0&&bar.time<8.64e12-86400)||
       day(bar.time)!==dates.at(-1-n))break;
     n++;
   }
   return n>=21&&bars.at(-1)!.volume>0?[{symbol,c:bars.slice(-n)}]:[];
 });
 const above=(c:Candle[],n:number,at=c.length-1)=>at>=n-1?c[at].close>c.slice(at-n+1,at+1).reduce((a,b)=>a+b.close,0)/n:null;
 const breadth=([20,50,200] as const).map(period=>{const valid=rows.filter(x=>x.c.length>=period);return {period,n:valid.length,above:valid.filter(x=>above(x.c,period)).length,pct:valid.length?valid.filter(x=>above(x.c,period)).length/valid.length*100:null};});
 const comparison=priorSession?rows.map(x=>({...x,at:sessionIndex(x.c,priorSession)})).filter(x=>x.at>=49):[];
 const prior50=comparison.length?comparison.filter(x=>above(x.c,50,x.at)).length/comparison.length*100:null,current50=comparison.length?comparison.filter(x=>above(x.c,50)).length/comparison.length*100:null;
 const delta50=prior50!=null&&current50!=null?current50-prior50:null,index5=b.length>=6?(b.at(-1)!.close/b.at(-6)!.close-1)*100:null;
 let currentBreakouts=0,matured=0,failed=0,pending=0,newHigh20=0,newLow20=0;const breakoutRows:{symbol:string;date:string;level:number;failed:boolean|null}[]=[];
 for(const {symbol,c} of rows){const i=c.length-1,w=c.slice(i-20,i);if(c[i].high>Math.max(...w.map(b=>b.high)))newHigh20++;if(c[i].low<Math.min(...w.map(b=>b.low)))newLow20++;if(breakoutAt(c,i))currentBreakouts++;
  for(let j=Math.max(20,c.length-20);j<c.length;j++){const event=breakoutAt(c,j);if(!event)continue;if(j+5>=c.length){pending++;breakoutRows.push({symbol,date:day(c[j].time),level:event.level,failed:null});continue;}const fail=c.slice(j+1,j+6).some(b=>b.close<event.level);matured++;if(fail)failed++;breakoutRows.push({symbol,date:day(c[j].time),level:event.level,failed:fail});}
 }
 const sectorMap=new Map<string,{name:string;scope:number;n:number;above50:number;return20:number;
   previous:number;recent:number;cashN:number;positive:number;largest:number;leader:string}>();
 for(const symbol of scope){
   const industry=membership[symbol];
   if(!industry)continue;
   const group=sectorMap.get(industry.id)??{name:industry.name,scope:0,n:0,above50:0,return20:0,
     previous:0,recent:0,cashN:0,positive:0,largest:0,leader:''};
   group.scope++;
   sectorMap.set(industry.id,group);
 }
 let recentTotal=0,previousTotal=0,estimated=0,cashN=0;
 for(const {symbol,c} of rows){
   if(!sectorMap.size||c.length<50)continue;
   const industry=membership[symbol],group=industry?sectorMap.get(industry.id):null;
   const {values,basis}=turnovers(demo?undefined:feeds[symbol],c.slice(-10),feeds[symbol].fetchedAt);
   if(values.every(v=>Number.isFinite(v)&&v>=0)){
     const previous=values.slice(0,5).reduce((a,b)=>a+b,0);
     const recent=values.slice(5).reduce((a,b)=>a+b,0);
     previousTotal+=previous;recentTotal+=recent;cashN++;
     if(basis==='ESTIMATED')estimated++;
     if(group){group.previous+=previous;group.recent+=recent;group.cashN++;}
   }
   if(!group)continue;
   group.n++;
   const change=100*(c.at(-1)!.close/c.at(-21)!.close-1);
   group.return20+=change;
   group.positive+=Math.max(0,change);
   if(change>group.largest){group.largest=change;group.leader=symbol;}
   if(above(c,50))group.above50++;
 }
 const index20=b.length>20?(b.at(-1)!.close/b.at(-21)!.close-1)*100:null;
 const sectors=[...sectorMap.values()].map(g=>{
   const rs20=g.n&&index20!=null?g.return20/g.n-index20:null;
   const pct=g.n?g.above50/g.n*100:null;
   const deltaShare=recentTotal>0&&previousTotal>0&&g.cashN===g.n&&cashN>=scope.length*.7?
     100*(g.recent/recentTotal-g.previous/previousTotal):null;
   const confirmed=g.n>=3&&g.n>=.7*g.scope&&Number(rs20)>0&&Number(deltaShare)>0;
   const label=!confirmed?'Chưa xác nhận':g.largest>g.positive*.5?'Tập trung · '+g.leader:
     Number(pct)>=50?'Lan tỏa':'Độ rộng yếu';
   return {...g,rs20,coverage:g.n/g.scope*100,pct,deltaShare,label};
 }).sort((a,b)=>(b.pct??-1)-(a.pct??-1));
 const narrowRecovery=index5!=null&&index5>0&&delta50!=null&&delta50<=0&&current50!=null&&current50<60,fragileBreakouts=matured>=10&&failed/matured>=.5;
 const commentary=[narrowRecovery?`VNINDEX tăng ${index5!.toFixed(2)}% trong 5 phiên nhưng độ rộng MA50 trên cùng ${comparison.length} mã đổi ${delta50!.toFixed(1)} điểm %. Nhịp hồi chưa lan rộng trong mẫu.`:index5!=null&&delta50!=null?`VNINDEX 5 phiên ${index5.toFixed(2)}% · độ rộng MA50 cùng mẫu đổi ${delta50.toFixed(1)} điểm %.`: 'Chưa đủ mẫu chung để so sự cải thiện 5 phiên.',fragileBreakouts?`${failed}/${matured} breakout đủ 5 phiên đánh giá đã đóng lại dưới mốc phá. Ưu tiên kiểm tra retest. Dữ liệu này chưa ủng hộ tự tăng mức rủi ro.`:matured<10?'Số breakout đã đủ kỳ còn ít. Chưa kết luận xác suất thất bại.':`${failed}/${matured} breakout đủ kỳ đã thất bại theo định nghĩa. Xem thêm từng mã, không suy ra lợi thế lệnh tới.`];
 return {cashN,estimated,session,index20,regime:deskRegime(b),n:rows.length,scope:scope.length,breadth,comparisonN:comparison.length,prior50,current50,delta50,index5,currentBreakouts,matured,failed,pending,newHigh20,newLow20,sectors,classified:scope.filter(s=>!!membership[s]).length,commentary,breakoutRows};
}
