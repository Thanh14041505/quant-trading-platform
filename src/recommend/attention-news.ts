export interface EditorialItem {
  id:string;
  eventId:string;
  url:string;
  title:string;
  publishedAt:number|null;
  publishedDate:string|null;
  timePrecision:'time'|'day'|'unknown';
  firstSeenAt:number;
  correctionAt:number|null;
  sourceIds:string[];
  tickerMatches:{symbol:string;method:'alias'|'explicit';evidence:string}[];
}

export interface NewsPacket {
  schema:1;
  source:string;
  observedAt:number|null;
  supportedSymbols:string[];
  exchanges?:Record<string,string>;
  feeds:{id:string;label:string;url:string;status:'ok'|'partial'|'error';observedAt:number|null;itemCount:number;
    error:string|null;coverage:{from:number;to:number}[]}[];
  items:EditorialItem[];
}

export interface AttentionPeer {
  symbol:string;
  industry?:string;
  exchange?:string;
  liquidity:number|null;
  basis:string|null;
}

export interface EditorialRead {
  status:'LOW'|'NORMAL'|'MISSING'|'NO_PEERS'|'NO_DISPERSION';
  source:string|null;
  matched:boolean;
  checkedAt:number|null;
  count:number|null;
  covered:number;
  needed:20;
  from:string|null;
  to:string|null;
  percentile:number|null;
  peers:number;
  group:'industry'|'exchange'|null;
  trend:'PERSISTENT_LOW'|'FALLING'|null;
  articles:EditorialItem[];
  reason:string;
}

export const NEWS_WINDOW=20 as const;
const MIN_GROUP=5;
const boundary=(day:string)=>Date.parse(day+'T14:45:00+07:00');
const validTime=(t:number)=>Number.isFinite(t)&&t>0;

function covers(intervals:readonly {from:number;to:number}[],from:number,to:number) {
  let through=from;
  for (const range of [...intervals].sort((a,b)=>a.from-b.from)) {
    if(!validTime(range.from)||!validTime(range.to)||range.to<range.from)continue;
    if(range.from>through)break;
    through=Math.max(through,range.to);
    if(through>=to)return true;
  }
  return false;
}

export function attentionLiquidityBand(value:number|null) {
  if(value==null||!Number.isFinite(value)||value<=0)return null;
  return value<5e9?'UNDER_5':value<20e9?'5_TO_20':'OVER_20';
}

function published(item:EditorialItem) {
  if(item.timePrecision==='time')return item.publishedAt??NaN;
  // With only a date, assign availability after the close of that date.
  return item.timePrecision==='day'&&item.publishedDate?Date.parse(item.publishedDate+'T23:59:59+07:00'):NaN;
}

function windowFor(days:readonly string[], end:number, source:NewsPacket|null) {
  if(end<NEWS_WINDOW) return {from:null,to:null,covered:0,lower:NaN,upper:NaN};
  const start=end-NEWS_WINDOW+1;
  let covered=0;
  for(let i=start;i<=end;i++) {
    const from=boundary(days[i-1]),to=boundary(days[i]);
    if(source?.feeds.length&&source.feeds.every(feed=>covers(feed.coverage,from,to)))covered++;
  }
  return {from:days[start],to:days[end],covered,lower:boundary(days[start-1]),upper:boundary(days[end])};
}

function articlesBySymbol(packet:NewsPacket|null,lower:number,upper:number,now:number) {
  const result=new Map<string,Map<string,EditorialItem>>();
  for(const item of packet?.items??[]) {
    const time=published(item);
    if(!validTime(time)||time<lower||time>=upper||!validTime(item.firstSeenAt)||item.firstSeenAt>now||
      (item.correctionAt!=null&&item.correctionAt>now)||!/^https:\/\//i.test(item.url))continue;
    for(const match of item.tickerMatches) {
      const byId=result.get(match.symbol)??new Map<string,EditorialItem>();
      const id=item.eventId||item.id;
      if(!byId.has(id))byId.set(id,item);
      result.set(match.symbol,byId);
    }
  }
  return result;
}

/** Describes attention only within sources with continuous recorded coverage. */
export function readEditorialAttention(peers:readonly AttentionPeer[],calendar:readonly string[],day:string,packet:NewsPacket|null,now:number) {
  const known=packet&&packet.observedAt!=null&&packet.observedAt<=now?packet:null;
  const days=[...new Set(calendar)].sort();
  const end=days.indexOf(day)-1;
  const current=windowFor(days,end,known), previous=windowFor(days,end-NEWS_WINDOW,known);
  const currentItems=articlesBySymbol(known,current.lower,current.upper,now);
  const oldItems=articlesBySymbol(known,previous.lower,previous.upper,now);
  const tracked=new Set(known?.supportedSymbols??[]);
  const news=new Map<string,EditorialRead>();
  for(const peer of peers) {
    const {symbol}=peer;
    const articles=[...currentItems.get(symbol)?.values()??[]].sort((a,b)=>published(b)-published(a));
    const matched=tracked.has(symbol);
    const count=matched&&current.from&&known?articles.length:null;
    const base:EditorialRead={status:'MISSING',source:known?.source??null,matched,checkedAt:known?.observedAt??null,count,
      covered:current.covered,needed:NEWS_WINDOW,from:current.from,to:current.to,percentile:null,peers:0,group:null,trend:null,articles:articles.slice(0,8),
      reason:!known?'Chưa thu được dữ liệu tin biên tập.':!matched?'Chưa xác minh tên và mã cho bộ thu tin.':
        !current.from?'Thiếu lịch đủ 20 phiên trước phiên tín hiệu.':'Nguồn chưa được quan sát liên tục đủ 20 phiên.'};
    news.set(symbol,base);
    if(count==null||current.covered!==NEWS_WINDOW)continue;
    const band=attentionLiquidityBand(peer.liquidity);
    const comparable=band?peers.filter(p=>tracked.has(p.symbol)&&attentionLiquidityBand(p.liquidity)===band&&p.basis===peer.basis):[];
    const industry=peer.industry?comparable.filter(p=>p.industry===peer.industry):[];
    const exchange=peer.exchange?comparable.filter(p=>p.exchange===peer.exchange):[];
    const group=industry.length>=MIN_GROUP?'industry':exchange.length>=MIN_GROUP?'exchange':null;
    const cohort=group==='industry'?industry:group==='exchange'?exchange:[];
    if(!group){Object.assign(base,{status:'NO_PEERS',peers:Math.max(industry.length,exchange.length),reason:'Thiếu nhóm ngành hoặc sàn cùng dải thanh khoản để xếp hạng.'});continue;}
    const counts=cohort.map(p=>currentItems.get(p.symbol)?.size??0);
    if(counts.every(n=>n===count)){Object.assign(base,{status:'NO_DISPERSION',group,peers:counts.length,reason:'Các mã đối chứng có cùng số bài. Mẫu này không phân biệt được mức chú ý.'});continue;}
    const percentile=100*(counts.filter(n=>n<count).length+counts.filter(n=>n===count).length/2)/counts.length;
    const oldCount=oldItems.get(symbol)?.size??0;
    const low=percentile<=25;
    const trend=previous.covered!==NEWS_WINDOW?null:count<oldCount?'FALLING':low&&count===0&&oldCount===0?'PERSISTENT_LOW':null;
    Object.assign(base,{status:low?'LOW':'NORMAL',group,peers:counts.length,percentile,trend,
      reason:low?'Nằm trong 25% ít được nhắc trên nguồn đã theo dõi.':'Số bài quan sát được nằm trên ngưỡng ít chú ý của nhóm.'});
  }
  return news;
}
