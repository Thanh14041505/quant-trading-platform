import {liquidity20,type ValueBasis} from '../liquidity';
import {relativeVolume20} from '../quant/relative-volume';
import type {Feed} from '../model';
import type {Candle} from '../quant/types';
import {closedDaily} from '../money-flow/pack';
import {vnDateFromUnix} from '../quant/dates';
import {detectRegime,volatilityPercentile} from '../quant/regime';
import type {TradingMembership} from '../workspace/sector-context';

export interface Quote {
  symbol:string;
  price:number;
  change:number;
  volume:number;
  rvol20:number|null;
  industry:string | null;
  avgValue20?:number|null;
  valueBasis?:ValueBasis;
  closes:number[];
  sessions:Candle[];
}

export function daily(feed:Feed|undefined,demo:boolean) {
  if (!feed || !Array.isArray(feed.candles) || /demo/i.test(feed.source)!==demo ||
      (feed.frequency && !/^(?:D1?|1D)$/i.test(feed.frequency)) ||
      !(feed.fetchedAt>0 && feed.fetchedAt<8.64e15-86400000)) return [];
  const last=feed.candles.at(-1);
  if (!last || !(last.time>0 && last.time<8.64e12-86400) ||
      vnDateFromUnix(last.time)>vnDateFromUnix(feed.fetchedAt/1000)) return [];
  return closedDaily(feed.candles,feed.fetchedAt);
}

function valid(bars:Candle[]) {
  return bars.every((bar,i)=>Number.isFinite(bar.close) && bar.close>0 && bar.time>0 && bar.time<8.64e12-86400 &&
    (!i || vnDateFromUnix(bar.time)>vnDateFromUnix(bars[i-1].time)));
}

// Compare identical VN sessions. A suspended stock must not turn a multi-day move into a one-day return.
export function overviewMarket(feeds:Record<string,Feed>,symbols:string[],membership:TradingMembership,demo:boolean) {
  const index=daily(feeds.VNINDEX,demo);
  const benchmark=valid(index)?index:[];
  const trend=detectRegime(benchmark);
  const regime=trend.regime==='UNKNOWN'?null:trend;
  const asOf=vnDateFromUnix(benchmark.at(-1)?.time??0);
  const previous=vnDateFromUnix(benchmark.at(-2)?.time??0);
  const scope=[...new Set(symbols)].filter(s=>s!=='VNINDEX' && s!=='VN30');
  const quotes:Quote[]=[];
  const calendar=benchmark.slice(-50);
  const dates=benchmark.map(b=>vnDateFromUnix(b.time));
  const ma50:Record<string,boolean>={};
  let above=0,covered=0;
  const excluded:string[]=[];
  for (const symbol of scope) {
    const closed=daily(feeds[symbol],demo),w=closed.slice(-50),bars=closed.slice(-20);
    if (w.length===50&&calendar.length===50&&valid(w)&&w.at(-1)!.volume>0&&
      w.every((b,i)=>vnDateFromUnix(b.time)===vnDateFromUnix(calendar[i].time))) {
      covered++;
      ma50[symbol]=w.at(-1)!.close>w.reduce((sum,b)=>sum+b.close,0)/50;
      if(ma50[symbol])above++;
    }
    const last=bars.at(-1), prior=bars.at(-2);
    if (!previous || !last || !prior || !valid(bars) || !Number.isFinite(last.volume) || last.volume<0 ||
        vnDateFromUnix(last.time)!==asOf || vnDateFromUnix(prior.time)!==previous) {
      excluded.push(symbol);
      continue;
    }
    // Giữ toàn bộ chuỗi khớp lịch liên tục để theo dõi cả nến tăng cũ.
    // Không nối qua phiên thiếu vì có thể đã có giá đóng cửa phá biên.
    let length=0;
    while(length<Math.min(closed.length,dates.length)){
      const b=closed.at(-length-1)!;
      if(!(b.time>0&&b.time<8.64e12-86400&&b.close>0&&Number.isFinite(b.close))||
        vnDateFromUnix(b.time)!==dates.at(-length-1))break;
      length++;
    }
    const sessions=length===closed.length?closed:closed.slice(-length);
    const rvol20=relativeVolume20(sessions.slice(-21));
    quotes.push({symbol,sessions,rvol20,...liquidity20(demo?undefined:feeds[symbol],sessions,feeds[symbol].fetchedAt),price:last.close,change:(last.close/prior.close-1)*100,volume:last.volume,
      industry:membership[symbol]?.name||null,closes:bars.map(b=>b.close)});
  }
  const up=quotes.filter(q=>q.change>0).length;
  const down=quotes.filter(q=>q.change<0).length;
  const groups=new Map<string,Quote[]>();
  for (const q of quotes) {
    if(!q.industry)continue;
    if(!groups.has(q.industry))groups.set(q.industry,[]);
    groups.get(q.industry)!.push(q);
  }
  const sectors=Array.from(groups,([name,rows])=>({
    name,count:rows.length,change:rows.reduce((n,r)=>n+r.change,0)/rows.length,
    up:rows.filter(q=>q.change>0).length,down:rows.filter(q=>q.change<0).length,
  })).sort((a,b)=>b.change-a.change||a.name.localeCompare(b.name,'vi'));
  return {benchmark,regime,volatility:volatilityPercentile(benchmark),breadth50:{above,covered},ma50,asOf,quotes,excluded,requested:scope.length,up,down,flat:quotes.length-up-down,sectors};
}

export function linePoints(values:number[],width:number,height:number){
  const min=Math.min(...values),max=Math.max(...values);
  return values.map((v,i)=>({x:i*width/Math.max(1,values.length-1),y:max===min?height/2:(max-v)/(max-min)*height}));
}

export const volumeFilters={all:'Tất cả',spike:'Bùng nổ ≥ 2×',dry:'KL thấp ≤ 0,7×'};
export type VolumeFilter=keyof typeof volumeFilters;

export function passesLiquidity(q:Quote,floor:number|null){
  return floor===null||(q.avgValue20!=null&&q.avgValue20>=floor);
}

export function volumeLeaders(quotes:Quote[],filter:VolumeFilter,floor:number|null=null) {
  return quotes.filter((q):q is Quote & {rvol20:number}=>q.rvol20!==null && passesLiquidity(q,floor) &&
    (filter==='all'||(filter==='spike'?q.rvol20>=2:q.rvol20>0&&q.rvol20<=.7)))
    .sort((a,b)=>(filter==='dry'?a.rvol20-b.rvol20:b.rvol20-a.rvol20)||a.symbol.localeCompare(b.symbol));
}
