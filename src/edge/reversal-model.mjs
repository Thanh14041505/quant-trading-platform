import {boardFor,estimate,limitsFor,limitNames,roundDown,solveEntry} from '../entry-pricing';
import {sizeShares} from '../risk-sizing';
import {liquidityFloor} from '../liquidity';
import {vnDateFromUnix} from '../quant/dates';
import {lockedSide,firstTouch,fillPrice,tickSize} from '../quant/fills';
import {tradingCosts} from '../trading-costs';

// Giả thuyết cố định trước khi đo. Mỗi họ chỉ tạo một kế hoạch cho mỗi mã mỗi ngày.
export const reversalVersion='HOI-1';
export const setups={
 shock:{title:'Hồi sau bán tháo',ids:['SHOCK_RECLAIM'],low:2,buffer:.25,cap:20,days:10,
  confirm:'Sau phiên bán mạnh, đóng xanh trên nửa biên nến trước và cao hơn giá đóng trước.',target:'MA20'},
 spring:{title:'Rũ bỏ rồi lấy lại hỗ trợ',ids:['WYCKOFF_SPRING_TEST','WYCKOFF_DRYUP','BASE_WYCKOFF','DIV_RECLAIM','BOTTOM_REVERSAL'],low:5,buffer:.2,cap:20,days:15,
  confirm:'Đóng trên đáy 10 phiên trước và ở nửa trên biên ngày.',target:'Đỉnh 20 phiên trước'},
 demand:{title:'Hấp thụ cung',ids:['ABSORB'],low:2,buffer:.15,cap:10,days:10,
  confirm:'Nến trước rút chân với khối lượng cao, nay đóng vượt đỉnh nến đó.',target:'Đỉnh 10 phiên trước'},
 mean:{title:'Hồi về trung bình',ids:['RSI2','RSI5','BB_MEAN_RECLAIM','MEAN'],low:3,buffer:.15,cap:20,days:7,
  confirm:'Giá đóng tăng và quay lại phía trên dải Bollinger dưới.',target:'MA20'},
 flow:{title:'Phân kỳ có dòng tiền',ids:['DIV_WATCH','FLOW_DIVERGENCE_RECLAIM','BASE_RSI','BASE_MACD','BASE_MFI','BASE_CMF'],low:5,buffer:.25,cap:30,days:15,
  confirm:'Đóng tăng và CMF20 cải thiện so với 5 phiên trước.',target:'Đỉnh 30 phiên trước'},
};
// Hai giả thuyết theo đà chỉ dùng ở bảng cuối phiên. Giữ nguyên phạm vi kiểm định HOI-1.
export const dailySetups={
 ...setups,
 pull:{title:'Giữ EMA21 hoặc MA20',ids:['EMA21','SMA20'],low:5,buffer:.2,cap:60,days:10,
  confirm:'Giá hồi trên đường đang tăng, giữ MA50 và tăng nhanh hơn VNINDEX trong 20 phiên.',target:'Đỉnh 60 phiên trước'},
 drive:{title:'Đà tăng vượt đỉnh 5 phiên',ids:['DRIVE5'],low:3,buffer:.2,cap:120,days:10,
  confirm:'Vượt đỉnh 5 phiên trên MA20 tăng, RS20 dương, khối lượng từ 1,2 lần bình quân 20 phiên trước.',target:'Đỉnh 120 phiên trước'},
};
const minimum=(x,i,n)=>Math.min(...x.slice(i-n+1,i+1));
const maximum=(x,i,n)=>Math.max(...x.slice(i-n+1,i+1));
const day=b=>vnDateFromUnix(b.time);

// Giá và khối lượng chỉ mô tả bán mạnh, không đủ kết luận nguyên nhân giải chấp.
export function shockBar({a,f},i){
 const b=a[i],vol=f.volMa20[i-1];
 return i>=20&&vol>0&&b.volume>=1.6*vol&&b.close<=.92*a[i-5].close&&b.low<=minimum(f.low,i-1,20);
}
export function shockAt(data,i){
 const b=data.a[i-1],c=data.a[i];
 return shockBar(data,i-1)&&c.close>Math.max(c.open,b.close,(b.high+b.low)/2);
}

export function reversalPlans(data,i,symbol,ids,settings,benchmark=null){
 const {a,f}=data,b=a[i];
 if(i<60||!(b?.volume>0))return [];
 const seen=new Set(ids);
 if(shockAt(data,i))seen.add('SHOCK_RECLAIM');
 const j=i+data.off,rs=benchmark&&b.close/a[i-20].close>benchmark[j].close/benchmark[j-20].close;
 const pivot=benchmark?maximum(f.high,i-1,5):null;
 if(benchmark&&i>=120&&rs&&b.close>pivot&&b.close>f.ma20[i]&&f.ma20[i]>f.ma20[i-5]&&b.volume>=1.2*f.volMa20[i-1])seen.add('DRIVE5');
 const candidates=Object.entries(benchmark?dailySetups:setups).filter(([,spec])=>spec.ids.some(id=>seen.has(id)));
 if(!candidates.length)return [];
 const atr=f.atr14[i],price=b.close,prev=a[i-1],support=minimum(f.low,i-1,10);
 const confirmed={
  pull:!!rs&&price>f.ma50[i],drive:seen.has('DRIVE5'),
  shock:shockAt(data,i),spring:price>support&&price>=(b.high+b.low)/2,
  demand:price>prev.high,mean:price>prev.close&&Number.isFinite(f.bbLower[i])&&price>=f.bbLower[i],
  flow:price>prev.close&&Number.isFinite(f.cmf20[i])&&Number.isFinite(f.cmf20[i-5])&&f.cmf20[i]>f.cmf20[i-5],
 };
 const anchors={pull:seen.has('SMA20')?f.ma20[i]:data.ema21?.[i],drive:pivot,shock:(prev.high+prev.low)/2,spring:support,demand:prev.high,mean:f.bbLower[i],flow:prev.close};
 const board=boardFor(settings,symbol,day(b)),rules=limitsFor('PROBE',settings,board);
 const value=a.slice(i-19,i+1).reduce((t,bar)=>t+bar.close*bar.volume,0)/20;
 const floor=liquidityFloor('entry',settings.minValue*1e6);
 return candidates.map(([family,spec])=>{
  const base={family,ids:spec.ids.filter(id=>seen.has(id)),price,value,atr,board,confirmed:confirmed[family]};
  if(!(atr>0&&Number.isFinite(anchors[family])))return {...base,reasons:['Thiếu ATR hoặc mốc xác nhận'],eligible:false};
  const reasons=[];
  if(!confirmed[family])reasons.push(spec.confirm);
  if(price<settings.minPrice)reasons.push('Giá dưới '+settings.minPrice+' đ');
  if(!(value>=floor))reasons.push('GTGD20 ước tính dưới '+(floor/1e9)+' tỷ');
  const stop=roundDown(minimum(f.low,i,spec.low)-spec.buffer*atr,board);
  const target=roundDown(spec.target==='MA20'?f.ma20[i]:maximum(f.high,i-1,spec.cap),board);
  // Không sửa SL hoặc nới cản để đủ R:R. Xác nhận cuối D, chỉ chấp nhận giá mở cửa D+1.
  const low=Math.max(anchors[family],price-.65*atr,stop+tickSize(stop,board)),high=price+.25*atr;
  const quote=stop>0&&target>low?solveEntry(low,high,stop,target,atr,rules,settings):null;
  if(!quote?.zone)reasons.push(quote?'Không đủ biên · '+limitNames[quote.binding]:'Không còn cản phía trên vùng hoặc SL không hợp lệ');
  const shares=quote?.zone?sizeShares({capital:settings.capital,riskPct:settings.risk,maxPositionPct:settings.maxPosition,
   riskMultiplier:.5,unitBuyCost:quote.atCap.buy,unitLoss:quote.atCap.risk}):0;
  if(quote?.zone&&!shares)reasons.push('Ngân sách thăm dò không đủ 1 lô');
  return {...base,stop,target,zone:quote?.zone??null,rr:quote?.zone?quote.atCap.netRR:null,shares,
   risk:shares?quote.atCap.risk*shares:null,eligible:!reasons.length,reasons};
 });
}

export function playReversal(plan,data,i,index,symbol,settings,retest=false,horizon=dailySetups[plan.family]?.days,policy=null){
 if(!plan.eligible)return {state:'blocked'};
 const {a,off}=data,j=i+1,b=a[j],{zone,stop,target,shares}=plan;
 if(!b)return {state:'new'};
 const board=boardFor(settings,symbol,day(b));
 const miss=reason=>({state:'miss',reason,open:b.open});
 if(lockedSide(b,a[i].close,board,'BUY'))return miss(b.volume?'Khóa trần':'Không giao dịch');
 if(b.open<zone.low)return miss('Mở dưới vùng');
 const pullback=b.open>zone.high;
 if(pullback&&!retest)return miss('Mở trên vùng');
 // Nến chỉ chạm biên chưa chắc đã khớp. Đòi hỏi đi qua một bước giá, tính giá mua trước trượt ở biên trên.
 if(pullback&&b.low>roundDown(zone.high-1,board))return miss('Chưa lùi qua biên trên');
 const priceIn=pullback?zone.high:b.open;
 const buy=estimate(priceIn,stop,target,settings,board);
 if(!buy||buy.netRR<limitsFor('PROBE',settings,board).rr||board!==plan.board)return miss('Bước giá, sàn hoặc R:R thay đổi');
 const entry={open:b.open,priceIn,pullback,entry:day(b),fill:buy.fill};
 const stress=tradingCosts(Object.fromEntries(['buyFee','sellFee','sellTax','slippage'].map(k=>[k,settings[k]*2])));
 const heavyBuy=fillPrice(priceIn,'BUY',stress.slip,board)*(1+stress.buyFeeRate),cost=tradingCosts(settings);
 let queued=false,breach=false,mae=0,switched=false,trendStop=false;
 for(let k=j;k<a.length;k++){
  const bar=a[k],venue=boardFor(settings,symbol,day(bar)),elapsed=k-j;
  const hit=firstTouch(bar,stop,target);
  if(elapsed<3&&hit?.barrier==='SL'){breach=true;queued=true;}
  // Nếu vi phạm khi hàng chưa về thì thoát ở lần mở cửa bán được, kể cả đã hồi.
  if(policy&&elapsed===horizon&&!queued)switched=policy.extend(data,k-1,index,priceIn);
  if(switched&&a[k-1].close<data.f.ma20[k-1]&&a[k-2].close<data.f.ma20[k-2])trendStop=true;
  const expired=trendStop||elapsed>=(switched?policy.limit:horizon);
  const reason=queued?'Chờ bán SL':trendStop?'Mất MA20':expired?'Hết hạn':hit?.barrier;
  const price=queued||expired?bar.open:hit?.price;
  if(elapsed>=3&&reason&&!lockedSide(bar,a[k-1].close,venue,'SELL')){
   const credit=fillPrice(price,'SELL',cost.slip,venue)*(1-cost.sellFeeRate);
   const heavy=fillPrice(price,'SELL',stress.slip,venue)*(1-stress.sellFeeRate);
   const net=100*(credit/buy.buy-1);
   return {...entry,...(policy?{switched}:{}),state:'done',exit:day(bar),end:k+off,reason,net,stress:100*(heavy/heavyBuy-1),
    pnl:(credit-buy.buy)*shares,breach,mae:Math.min(mae,100*(price/priceIn-1)),
    excess:net-100*(index[k+off].open/index[j+off].open-1)};
  }
  if(elapsed>=3&&hit?.barrier==='SL')queued=true;
  mae=Math.min(mae,100*(bar.low/priceIn-1));
 }
 return {...entry,...(policy?{switched}:{}),state:'open',breach,mae};
}
