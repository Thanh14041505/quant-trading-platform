// Backtest ba chiến thuật đơn giản theo 5 trạng thái thị trường.
// Đây là quy tắc NGHIÊN CỨU, không phải setup của Scanner. Ngưỡng là đề xuất ban đầu, chưa tối ưu.
import type {Candle} from '../quant/types';
import type {Quote} from './market';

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
export function regimeSeries(index:Candle[],quotes:Quote[]):(Regime|null)[]{
  const above=Array<number>(index.length).fill(0),count=Array<number>(index.length).fill(0);
  for(const q of quotes){
    const c=q.sessions,offset=index.length-c.length; // sessions khớp với đuôi lịch VNINDEX
    let s=0;
    for(let i=0;i<c.length;i++){
      s+=c[i].close;if(i>=50)s-=c[i-50].close;
      if(i>=49){count[offset+i]++;if(c[i].close>s/50)above[offset+i]++;}
    }
  }
  let current:Regime|null=null,pending:Regime|null=null,streak=0;
  return index.map((bar,i)=>{
    if(i<204||!count[i])return null;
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

export interface Trade{symbol:string;industry:string|null;strategy:Strategy;regime:Regime;entry:number;r:number;net:number}

// Vào ở giá mở cửa phiên sau tín hiệu. Cắt lỗ 2×ATR14 xét theo giá đóng cửa, thoát muộn nhất sau 10 phiên.
export function simulate(q:Quote,regimes:(Regime|null)[]):Trade[]{
  const c=q.sessions,offset=regimes.length-c.length,out:Trade[]=[];
  for(const strategy of Object.keys(STRATEGIES) as Strategy[]){
    for(let i=50;i+1+MAX_HOLD<c.length;i++){
      const regime=regimes[offset+i];
      if(!regime||!signal(c,i,strategy))continue;
      const entry=c[i+1].open;
      // Mở cửa sát trần thì coi như không mua được.
      if(!(entry>0)||entry>=c[i].close*1.065)continue;
      const atr=mean(c.slice(i-13,i+1).map((b,j)=>{const p=c[i-14+j].close;return Math.max(b.high-b.low,Math.abs(b.high-p),Math.abs(b.low-p));}));
      const risk=2*atr/entry*100;
      if(!(risk>0))continue;
      let exit=i+1+MIN_HOLD;
      while(exit<i+1+MAX_HOLD&&c[exit].close>entry-2*atr)exit++;
      const net=(c[exit].close/entry-1)*100-COST;
      out.push({symbol:q.symbol,industry:q.industry,strategy,regime,entry:offset+i+1,r:net/risk,net});
      i=exit; // không chồng lệnh trên cùng mã và chiến thuật
    }
  }
  return out;
}

export interface Stat{n:number;win:number;avgR:number;recentR:number|null}
// recentR: 30% thời gian cuối, để thấy chiến thuật có đang suy giảm không.
export function stat(trades:Trade[],cut:number):Stat|null{
  if(!trades.length)return null;
  const recent=trades.filter(t=>t.entry>=cut);
  return {n:trades.length,win:trades.filter(t=>t.net>0).length/trades.length*100,
    avgR:mean(trades.map(t=>t.r)),recentR:recent.length?mean(recent.map(t=>t.r)):null};
}

export interface Fit{symbol:string;strategy:Strategy;n:number;score:number}
export function regimeReport(index:Candle[],quotes:Quote[]){
  const regimes=regimeSeries(index,quotes),trades=quotes.flatMap(q=>simulate(q,regimes));
  const first=regimes.findIndex(Boolean),cut=first+Math.floor((index.length-first)*.7);
  const current=regimes.at(-1)??null;
  const matrix=(Object.keys(STRATEGIES) as Strategy[]).map(strategy=>({strategy,
    cells:(Object.keys(REGIMES) as Regime[]).map(regime=>({regime,stat:stat(trades.filter(t=>t.strategy===strategy&&t.regime===regime),cut)}))}));
  // Độ hợp của mã trong trạng thái hiện tại, co về trung bình ngành.
  const groups=new Map<string,Trade[]>(),sectors=new Map<string,number[]>();
  for(const t of trades){
    if(t.regime!==current)continue;
    const key=t.symbol+'|'+t.strategy;groups.set(key,[...(groups.get(key)??[]),t]);
    const s=t.industry+'|'+t.strategy;if(!sectors.has(s))sectors.set(s,[]);sectors.get(s)!.push(t.r);
  }
  const fits:Fit[]=[...groups.values()].filter(g=>g.length>=5).map(g=>{
    const {symbol,strategy,industry}=g[0],base=mean(sectors.get(industry+'|'+strategy)!);
    return {symbol,strategy,n:g.length,score:(g.length*mean(g.map(t=>t.r))+SHRINK*base)/(g.length+SHRINK)};
  }).filter(f=>f.score>0).sort((a,b)=>b.score-a.score);
  return {current,matrix,fits,sessions:first<0?0:index.length-first};
}

export const THIN_EDGE=.15; // dưới mức này coi là lợi thế mỏng (ngưỡng đề xuất)
// Cổng thị trường luôn đứng trên backtest: đang hạn chế thì không gợi ý mua.
export function regimeAdvice(stance:string,best:{name:string;avgR:number}|null):string{
  const edge=best?`${best.name} (+${best.avgR.toFixed(2)}R${best.avgR<THIN_EDGE?', lợi thế mỏng':''})`:null;
  if(stance==='Hạn chế mua mới'||stance==='Chưa đủ dữ liệu')
    return `${stance==='Chưa đủ dữ liệu'?'Chưa đủ dữ liệu thị trường':'Thị trường đang hạn chế mua mới'}, nên đứng ngoài.${edge?` Chỉ để tham khảo, quá khứ nhỉnh nhất: ${edge}.`:''}`;
  return edge?`Đáng cân nhắc nhất: ${edge}.`:'Không chiến thuật nào đủ bằng chứng có lãi, nên đứng ngoài.';
}
