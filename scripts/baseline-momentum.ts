import {rsRating} from '../src/alpha/rs-rank';
import {pathToFileURL} from 'node:url';
import {cache,publish,config} from './study-cache';
import {strengthRelative} from '../src/strength';
import {vnDateFromUnix as day,sessionIndex} from '../src/quant/dates';
import {tradingCosts} from '../src/trading-costs';
import {fillPrice,lockedSide} from '../src/quant/fills';
import type {Candle} from '../src/quant/types';

export const baseline={version:'MOM-1',period:20,top:.2,weights:[.25,.4,.35],year:252,capital:1e10};
type Series=Record<string,Candle[]>;
const avg=(xs:number[])=>xs.reduce((a,b)=>a+b,0)/xs.length;

export function selection(series:Series,bm:Candle[],i:number,minValue:number,mode:string){
 const index=bm.slice(0,i+1);
 if(mode==='B3'&&bm[i].close<=avg(index.slice(-200).map(b=>b.close)))return [];
 const pool=Object.keys(series).sort().flatMap(symbol=>{
  const bars=series[symbol],at=sessionIndex(bars,day(bm[i].time));
  if(at<119)return [];
  const c=bars.slice(0,at+1);
  if(avg(c.slice(-20).map(b=>b.close*b.volume))<minValue)return [];
  const rs=[20,60,120].map(p=>strengthRelative(c,index,p)?.relative);
  return mode==='B1'||rs.every(v=>v!=null)?[{symbol,rs}]:[];
 });
 if(mode==='B1')return pool.map(x=>x.symbol);
 // Đối chứng vẫn chạy được trên rổ nhỏ để kiểm tra chi phí, không phát tín hiệu.
 const rank=rsRating(pool.map(({symbol,rs})=>({symbol,rs20:rs[0]!,rs60:rs[1]!,rs120:rs[2]!})),2);
 const ratings=pool.map(x=>({symbol:x.symbol,rating:rank.get(x.symbol)?.rating??0}));
 return ratings.sort((a,b)=>b.rating-a.rating||a.symbol.localeCompare(b.symbol)).slice(0,Math.ceil(pool.length*baseline.top)).map(x=>x.symbol);
}

export function simulate(series:Series,bm:Candle[],minValue:number,mode:'B1'|'B2'|'B3'|'VNINDEX'){
 const {buyFeeRate,sellFeeRate,slip}=tradingCosts(config.costs);
 const start=config.minBars,end=bm.length-1;
 if(end<=start)return null;
 const nav=[baseline.capital],positions=new Map<string,number>();
 let cash=baseline.capital,turnover=0,trades=0,peak=cash,drawdown=0;
 const fills:{symbol:string;decision:string;date:string;side:string}[]=[];
 for(let i=start;i<=end;i++){
  const date=day(bm[i].time),decision=day(bm[i-1].time);
  const quote=(symbol:string)=>{
   const c=series[symbol],at=sessionIndex(c,date);
   return {bar:c[at],prior:c[at-1]};
  };
  const rebalance=i===start||mode!=='B1'&&(i-start)%baseline.period===0;
  if(mode==='VNINDEX')cash=baseline.capital*bm[i].open/bm[start].open;
  else if(rebalance||i===end){
   for(const [symbol,qty] of positions){
    const {bar,prior}=quote(symbol);
    // Không xóa lệnh kẹt hay tính lợi nhuận trên một rổ khác khi thiếu phiên bán.
    if(!bar||!prior||lockedSide(bar,prior.close,undefined,'SELL'))return null;
    const value=qty*fillPrice(bar.open,'SELL',slip);
    cash+=value*(1-sellFeeRate);turnover+=value/nav.at(-1)!;positions.delete(symbol);
    fills.push({symbol,date,decision,side:'SELL'});
   }
   if(i<end&&end-i>=3){
    const picks=selection(series,bm,i-1,minValue,mode),budget=cash/picks.length;
    for(const symbol of picks){
     const {bar,prior}=quote(symbol);
     if(!bar||!prior||day(prior.time)!==decision||lockedSide(bar,prior.close,undefined,'BUY'))continue;
     const cost=fillPrice(bar.open,'BUY',slip)*(1+buyFeeRate),qty=100*Math.floor(budget/cost/100);
     if(!qty)continue;
     positions.set(symbol,qty);cash-=qty*cost;turnover+=qty*cost/nav.at(-1)!;trades++;
     fills.push({symbol,date,decision,side:'BUY'});
    }
   }
  }
  let value=cash;
  for(const [symbol,qty] of positions){
   const {bar}=quote(symbol);if(!bar)return null;
   value+=qty*bar.open;
  }
  peak=Math.max(value,peak);drawdown=Math.min(drawdown,value/peak-1);nav.push(value);
 }
 const returns=nav.slice(1).map((v,i)=>v/nav[i]-1),mean=avg(returns);
 const sd=Math.sqrt(avg(returns.map(v=>(v-mean)**2))),multiple=nav.at(-1)!/baseline.capital;
 return {mode,net:multiple-1,cagr:multiple**(baseline.year/(end-start))-1,drawdown,
  sharpe:sd?Math.sqrt(baseline.year)*mean/sd:null,turnover,trades,fills};
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const {settings,feeds,symbols}=cache();
 const series=Object.fromEntries(symbols.map(s=>[s,feeds[s].candles]));
 const results=(['B1','B2','B3','VNINDEX'] as const).map(m=>symbols.length?simulate(series,feeds.VNINDEX?.candles??[],settings.minValue,m):null);
 publish('baseline-momentum','Đối chứng mua giữ và động lượng',{settings,baseline,symbols,results},
 'Giả định HOSE. Tái lập toàn bộ vị thế mỗi 20 phiên ở giá mở, B3 kiểm tra MA200 tại mỗi kỳ. VNINDEX là chỉ số lý thuyết. Vòng quay hai chiều. Bỏ trống nếu thiếu dữ liệu hoặc bị khóa bán.\n\n|Nhóm|Ròng|CAGR|Drawdown|Sharpe|Vòng quay|Lệnh mua|\n|---|---|---|---|---|---|---|\n'+results.map(r=>r?[r.mode,...[r.net,r.cagr,r.drawdown].map(v=>(100*v).toFixed(2)+'%'),r.sharpe?.toFixed(2)??'—',r.turnover.toFixed(2),r.trades].join('|'):'').join('\n'));
}
