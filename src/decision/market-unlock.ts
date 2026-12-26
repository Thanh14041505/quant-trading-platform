import type {Analysis,Feed} from '../model';
import {closedDaily} from '../money-flow/pack';
import {computeFeatures,lastSnapshot} from '../quant/indicators';
import {detectRegime,regimeFactors} from '../quant/regime';
import {liquidity20} from '../liquidity';

export type Condition={label:string;met:boolean;points:number;detail:string};
export type Unlock={regime:'BEAR'|'STRONG_BEAR';score:number;need:number;conditions:Condition[]};

const n=(v:number)=>Math.round(v*100)/100;

/**
 * VNINDEX còn thiếu gì để hết bị khoá. Điểm từng điều kiện phản chiếu `classifyRegime`
 * (đổi từ không đạt sang đạt = gấp đôi trọng số). Đổi luật ở đó thì phải đổi ở đây; test sẽ bắt lệch.
 * STRONG_BEAR cần ≥40 (ở đúng 30 còn bị vùng đệm giữ lại); BEAR cần ≥50 để về đi ngang.
 */
export function marketUnlock(index?:Feed):Unlock|null{
 if(!index)return null;
 const bars=closedDaily(index.candles,index.fetchedAt);
 const state=detectRegime(bars);
 if(state.regime!=='BEAR'&&state.regime!=='STRONG_BEAR')return null;
 const s=lastSnapshot(computeFeatures(bars));
 const conditions=regimeFactors(s).map(({met,points},i)=>{
  if(i>=3)return {label:['MA20 dốc lên','MA50 dốc lên','CMF20 dương'][i-3],met,points,detail:met?'Đạt':'Chưa đạt'};
  const label=['MA20','MA50','MA200'][i],ma=[s.ma20!,s.ma50!,s.ma200!][i];
  return {label:'Đóng cửa trên '+label,met,points,
   detail:label+' '+n(ma)+', hiện '+n(s.close)+(met?'':' (cách '+n((ma/s.close-1)*100)+'%)')};
 });
 return {regime:state.regime,score:state.score,need:state.regime==='STRONG_BEAR'?40:50,conditions};
}

export type Strong={symbol:string;rs20:number;rs60:number;rs120:number|null;diff20:number;stretch:number;atrs:number|null;hot:boolean};
/** Cách MA20 bao nhiêu % và bao nhiêu ATR14. Trên 3 ATR coi là quá nóng: mạnh nhưng không nên đuổi. Ngưỡng tham khảo, chưa backtest. */
export const HOT_ATR=3;
export function stretchOf(b:readonly {high:number;low:number;close:number}[]){
 const close=b.at(-1)!.close,ma=b.slice(-20).reduce((t,x)=>t+x.close,0)/Math.min(20,b.length);
 const tr=b.slice(-15).slice(1).map((x,i,_)=>{const prev=b[b.length-_.length+i-1].close;return Math.max(x.high-x.low,Math.abs(x.high-prev),Math.abs(x.low-prev));});
 const atr=tr.reduce((t,x)=>t+x,0)/tr.length;
 const atrs=Number.isFinite(atr)&&atr>0&&b.length>=20?(close-ma)/atr:null;
 return {stretch:(close/ma-1)*100,atrs,hot:atrs!=null&&atrs>HOT_ATR};
}
/** Mã khoẻ hơn thị trường ở cả 20 và 60 phiên, trên MA20 và MA50, đủ thanh khoản. Chỉ để canh, không phải lệnh mua. */
export function strongerThanMarket(analyses:readonly Analysis[],feeds:Record<string,Feed>,minValue:number,limit=8):Strong[]{
 const index=feeds.VNINDEX;
 if(!index)return [];
 const base=new Map(closedDaily(index.candles,index.fetchedAt).map(b=>[b.time,b.close]));
 const dates=[...base.keys()],last=dates.at(-1);
 return analyses.flatMap(a=>{
  const symbol=a.row.symbol,f=feeds[symbol];
  if(!f)return [];
  const b=closedDaily(f.candles,f.fetchedAt),now=b.at(-1);
  // Phải cùng phiên với VNINDEX, nếu không phép so sánh vô nghĩa.
  if(!now||now.time!==last||b.length<61||(liquidity20(f,b,f.fetchedAt).avgValue20??0)<minValue)return [];
  const avg=(k:number)=>b.slice(-k).reduce((t,x)=>t+x.close,0)/k;
  // Lùi trên lịch chỉ số. Một mã nghỉ giao dịch không được tự kéo dài kỳ.
  const prices=new Map(b.slice(-121).map(x=>[x.time,x.close]));
  const rel=(k:number)=>{
   const t=dates.at(-1-k),p=t!=null?prices.get(t):null,i=t!=null?base.get(t):null;
   if(!p||!i||p<=0||i<=0||!(base.get(now.time)!>0))return null;
   const stock=now.close/p,index=base.get(now.time)!/i;
   return {rs:(stock/index-1)*100,diff:(stock-index)*100};
  };
  const short=rel(20),rs20=short?.rs,rs60=rel(60)?.rs;
  return rs20!=null&&rs60!=null&&rs20>0&&rs60>0&&now.close>avg(20)&&now.close>avg(50)?[{symbol,rs20,rs60,rs120:rel(120)?.rs??null,diff20:short!.diff,...stretchOf(b)}]:[];
 }).sort((x,y)=>y.rs20-x.rs20||x.symbol.localeCompare(y.symbol)).slice(0,limit);
}
