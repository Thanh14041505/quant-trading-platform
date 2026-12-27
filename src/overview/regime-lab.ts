// Backtest ba chiến thuật đơn giản theo 5 trạng thái thị trường.
// Đây là quy tắc NGHIÊN CỨU, không phải setup của Scanner. Ngưỡng là đề xuất ban đầu, chưa tối ưu.
import type {Candle} from '../quant/types';
import type {FamilyQuote} from './family-history';
import type {Quote} from './market';
import {lockedSide} from '../quant/fills';
import {sessionInterval,sleeveDrawdown,walkForward} from './regime-validation';

export const REGIMES={STRONG_BULL:'Bull mạnh',BULL:'Bull',NEUTRAL:'Trung tính',BEAR:'Bear',STRONG_BEAR:'Bear mạnh'} as const;
export type Regime=keyof typeof REGIMES;
export const STRATEGIES={breakout:'Breakout 20 phiên',pullback:'Mua ở hỗ trợ MA20',reversal:'Đảo chiều sau giảm sâu'} as const;
export type Strategy=keyof typeof STRATEGIES;

export const COST=0.4;     // % khứ hồi: phí, thuế, trượt giá
export const MIN_HOLD=3;   // bán sớm nhất sau T+2.5 (tính tròn 3 phiên)
export const MAX_HOLD=10;
export const SHRINK=30;    // k: mã ít lệnh được kéo về trung bình ngành
export const ENOUGH=30;

const mean=(v:number[])=>v.reduce((a,b)=>a+b,0)/v.length;
const sma=(c:Candle[],i:number,n:number)=>{let s=0;for(let j=i-n+1;j<=i;j++)s+=c[j].close;return s/n;};

// Nhãn từng phiên chỉ dùng dữ liệu đến phiên đó. Trạng thái mới phải giữ 3 phiên mới đổi.
export function regimeSeries(index:Candle[],quotes:FamilyQuote[]):(Regime|null)[]{
  const above=Array<number>(index.length).fill(0),count=Array<number>(index.length).fill(0);
  for(const q of quotes){
    const c=q.sessions,offset=q.start??(index.length-c.length); // sessions khớp với đuôi lịch VNINDEX
    let s=0;
    for(let i=0;i<c.length;i++){
      s+=c[i].close;if(i>=50)s-=c[i-50].close;
      if(i>=49&&(q.active?.[i]??true)){count[offset+i]++;if(c[i].close>s/50)above[offset+i]++;}
    }
  }
  let current:Regime|null=null,pending:Regime|null=null,streak=0;
  return index.map((bar,i)=>{
    if(i<204||!count[i]){pending=null;current=null;streak=0;return null;}
    const b=above[i]/count[i]*100,m50=sma(index,i,50),m200=sma(index,i,200),slope=m50-sma(index,i-5,50),x=bar.close;
    const raw:Regime=x<m50&&x<m200&&slope<0&&b<20?'STRONG_BEAR':x>m50&&x>m200&&slope>0&&b>65?'STRONG_BULL'
      :x<m50&&b<35?'BEAR':x>m50&&b>=50?'BULL':'NEUTRAL';
    streak=raw===pending?streak+1:1;pending=raw;
    if(current===null||streak>=3)current=raw;
    return current;
  });
}

export function signal(c:Candle[],i:number,s:Strategy){
  if(i<50)return false;
  const bar=c[i],prev=c[i-1];
  if(s==='breakout'){
    const high=Math.max(...c.slice(i-20,i).map(b=>b.high)),vol=mean(c.slice(i-20,i).map(b=>b.volume));
    return bar.close>high&&bar.volume>vol*1.5;
  }
  const m20=sma(c,i,20);
  if(s==='pullback')return m20>sma(c,i,50)&&bar.low<=m20*1.01&&bar.close>m20&&bar.close>bar.open;
  return prev.close<c[i-11].close*.88&&bar.close>prev.high;
}

export interface Trade {
  symbol:string;industry:string|null;strategy:Strategy;regime:Regime;
  signal:number;entry:number;exit:number;r:number;net:number;marks:number[];
}

// Nến ngày không cho biết hàng đợi. Khi sàn bị khóa, hoãn bán đến phiên khớp được.
function exitTrade(candles:Candle[],entryAt:number,stop:number){
  const due=entryAt+MAX_HOLD;
  let queued=false;
  for(let day=entryAt+MIN_HOLD;day<candles.length;day++){
    const bar=candles[day],previous=candles[day-1].close;
    if(queued||day>=due){
      if(!lockedSide(bar,previous,undefined,'SELL')&&bar.open>0)return {day,price:bar.open};
      queued=true;
    }else if(bar.close<=stop)queued=true;
  }
  return null;
}

export function simulateSignals(q:FamilyQuote,regimes:(Regime|null)[],keys:string[],fires:(i:number,key:string)=>boolean){
  const candles=q.sessions,offset=q.start??(regimes.length-candles.length),trades:Trade[]=[];
  let pending=0;
  for(const key of keys){
    const strategy=key as Strategy;
    for(let i=50;i+1<candles.length;i++){
      const regime=regimes[offset+i];
      if(!regime||q.active?.[i]===false||!fires(i,key))continue;
      const day=i+1,bar=candles[day],entry=bar.open;
      // Giữ lọc mở sát trần và bỏ phiên đứng giá không có khối lượng giao dịch.
      if(!(entry>0)||entry>=candles[i].close*1.065||lockedSide(bar,candles[i].close,undefined,'BUY'))continue;
      const atr=mean(candles.slice(i-13,i+1).map((b,j)=>{
        const previous=candles[i-14+j].close;
        return Math.max(b.high-b.low,Math.abs(b.high-previous),Math.abs(b.low-previous));
      }));
      const risk=2*atr/entry*100;
      if(!(risk>0))continue;
      const exit=exitTrade(candles,day,entry-2*atr);
      if(!exit){pending++;break;}
      const net=(exit.price/entry*(1-COST/100)-1)*100;
      const marks=candles.slice(day,exit.day).map(mark=>mark.close/entry);
      marks.push(1+net/100);
      trades.push({symbol:q.symbol,industry:q.industry,strategy,regime,signal:offset+i,
        entry:offset+day,exit:offset+exit.day,r:net/risk,net,marks});
      i=exit.day; // Không chồng lệnh của cùng một mã và chiến thuật.
    }
  }
  return {trades,pending};
}
const simulateSymbol=(q:Quote,regimes:(Regime|null)[])=>simulateSignals(q,regimes,Object.keys(STRATEGIES),(i,key)=>signal(q.sessions,i,key as Strategy));
export const simulate=(quote:Quote,regimes:(Regime|null)[])=>simulateSymbol(quote,regimes).trades;

export interface Stat{n:number;win:number;avgR:number;recentR:number|null;drawdown:number;interval:[number,number]|null}
export function stat(trades:Trade[],cut:number,symbols:number):Stat|null{
  if(!trades.length)return null;
  const recent=trades.filter(t=>t.signal>=cut);
  return {n:trades.length,win:trades.filter(t=>t.net>0).length/trades.length*100,
    avgR:mean(trades.map(t=>t.r)),recentR:recent.length?mean(recent.map(t=>t.r)):null,
    drawdown:sleeveDrawdown(trades,symbols),interval:sessionInterval(trades)};
}

export interface Fit{symbol:string;strategy:Strategy;n:number;score:number}
export function regimeReport(index:Candle[],quotes:Quote[]){
  const regimes=regimeSeries(index,quotes),simulations=quotes.map(q=>simulateSymbol(q,regimes));
  const trades=simulations.flatMap(result=>result.trades);
  const pending=simulations.reduce((sum,result)=>sum+result.pending,0);
  const first=regimes.findIndex(Boolean),cut=first+Math.floor((index.length-first)*.7);
  const current=regimes.at(-1)??null;
  const validation=(Object.keys(REGIMES) as Regime[]).map(regime=>({
    regime,...walkForward(trades,regime,first,index.length,ENOUGH),
  }));
  const matrix=(Object.keys(STRATEGIES) as Strategy[]).map(strategy=>({strategy,
    cells:(Object.keys(REGIMES) as Regime[]).map(regime=>({regime,stat:stat(trades.filter(t=>t.strategy===strategy&&t.regime===regime),cut,quotes.length)}))}));
  // Độ hợp của mã trong trạng thái hiện tại, co về trung bình ngành.
  const currentValidation=validation.find(row=>row.regime===current);
  const qualified=(currentValidation?.byStrategy??[]).filter(row=>{
    const full=matrix.find(m=>m.strategy===row.strategy)?.cells.find(cell=>cell.regime===current)?.stat;
    return row.n>=ENOUGH&&row.interval&&row.interval[0]>0&&full&&full.avgR>0&&(full.recentR??0)>0;
  });
  const validatedStrategies=new Set(qualified.map(row=>row.strategy));
  const groups=new Map<string,Trade[]>(),sectors=new Map<string,number[]>();
  for(const t of trades){
    if(t.regime!==current||!validatedStrategies.has(t.strategy))continue;
    const key=t.symbol+'|'+t.strategy;groups.set(key,[...(groups.get(key)??[]),t]);
    const s=t.industry+'|'+t.strategy;if(!sectors.has(s))sectors.set(s,[]);sectors.get(s)!.push(t.r);
  }
  const fits:Fit[]=[...groups.values()].filter(g=>g.length>=5).map(g=>{
    const {symbol,strategy,industry}=g[0],base=mean(sectors.get(industry+'|'+strategy)!);
    return {symbol,strategy,n:g.length,score:(g.length*mean(g.map(t=>t.r))+SHRINK*base)/(g.length+SHRINK)};
  }).filter(f=>f.score>0).sort((a,b)=>b.score-a.score);
  return {current,matrix,fits,qualified,validation:validation.map(row=>({regime:row.regime,byStrategy:row.byStrategy,windows:row.selected.length})),pending,sessions:first<0?0:index.length-first};
}

export const THIN_EDGE=.15; // dưới mức này coi là lợi thế mỏng (ngưỡng đề xuất)
// Cổng thị trường luôn đứng trên backtest: đang hạn chế thì không gợi ý mua.
export function regimeAdvice(stance:string,best:{name:string;avgR:number}|null):string{
  const edge=best?`${best.name} (+${best.avgR.toFixed(2)}R${best.avgR<THIN_EDGE?', lợi thế mỏng':''})`:null;
  if(stance==='Hạn chế mua mới'||stance==='Chưa đủ dữ liệu')
    return `${stance==='Chưa đủ dữ liệu'?'Chưa đủ dữ liệu thị trường':'Thị trường đang hạn chế mua mới'}, nên đứng ngoài.${edge?` Chỉ để tham khảo, quá khứ nhỉnh nhất: ${edge}.`:''}`;
  return edge?`Đáng cân nhắc nhất: ${edge}.`:'Không chiến thuật nào đủ bằng chứng có lãi, nên đứng ngoài.';
}

// Bảng cho các họ chiến thuật: cùng cách tính và cùng tiêu chí gợi ý với ba chiến thuật gốc.
export function familyReport(index:Candle[],symbols:number,regimes:(Regime|null)[],trades:Trade[],keys:string[]){
  const first=regimes.findIndex(Boolean),cut=first+Math.floor((index.length-first)*.7),current=regimes.at(-1)??null;
  const matrix=keys.map(strategy=>({strategy,cells:(Object.keys(REGIMES) as Regime[]).map(regime=>({regime,
    stat:stat(trades.filter(t=>t.strategy===strategy&&t.regime===regime),cut,symbols)}))}));
  // Chỉ công bố kiểm định của họ thực sự được chọn từ các lệnh đã đóng trước mỗi đoạn.
  const validation=(Object.keys(REGIMES) as Regime[]).map(regime=>{
    const {tested,byStrategy}=walkForward(trades,regime,first,index.length,ENOUGH,keys as Strategy[]);
    return {regime,sessions:regimes.filter(r=>r===regime).length,byStrategy:byStrategy.map(row=>{
      const rows=tested.filter(t=>t.strategy===row.strategy);
      return {...row,days:new Set(rows.map(t=>t.entry)).size,
        drawdown:rows.length?sleeveDrawdown(rows,symbols):null};
    })};
  });
  const tested=validation.find(v=>v.regime===current)?.byStrategy??[];
  const qualified=tested.filter(row=>{
    const full=matrix.find(m=>m.strategy===row.strategy)?.cells.find(c=>c.regime===current)?.stat;
    return row.n>=ENOUGH&&row.interval&&row.interval[0]>0&&full&&full.avgR>0&&(full.recentR??0)>0;
  });
  return {current,matrix,qualified,validation};
}
