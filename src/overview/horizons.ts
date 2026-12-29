// Toàn cảnh đa khung: gộp chỉ số, độ rộng, ngành, mã và tín hiệu Scanner vào một kết luận.
// Hàm thuần (không React) để test được và dùng lại cho trang Khuyến nghị sau này.
// Chỉ là bối cảnh: KHÔNG thay đổi các cổng mua của Scanner/Khuyến nghị.
import type {Candle} from '../quant/types';
import type {Quote} from './market';

export const HORIZONS=[1,5,20,60] as const;
export type Horizon=typeof HORIZONS[number];
const sum=(v:number[])=>v.reduce((a,b)=>a+b,0);
const median=(v:number[])=>{const s=[...v].sort((a,b)=>a-b),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2;};
const ret=(c:Candle[],h:number)=>c.length>h?(c.at(-1)!.close/c.at(-h-1)!.close-1)*100:null;
// Giá × khối lượng chỉ dùng để tính tỷ lệ, nên không phụ thuộc đơn vị giá.
const value=(c:Candle[])=>sum(c.map(b=>b.close*b.volume));
// Nền so sánh: các phiên liền TRƯỚC cửa sổ, tối thiểu 20 phiên để bớt nhiễu.
const baseLength=(h:number)=>Math.max(20,h);

// Xu hướng chỉ số: giá trên MA và MA đang dốc lên = tăng; ngược cả hai = giảm.
export function trendOf(index:Candle[],n:number):'up'|'down'|'side'|null{
  if(index.length<n+5)return null;
  const ma=(end:number)=>sum(index.slice(end-n,end).map(b=>b.close))/n;
  const now=ma(index.length),before=ma(index.length-5),close=index.at(-1)!.close;
  return close>now&&now>before?'up':close<now&&now<before?'down':'side';
}

export const MIN_SECTOR_SHARE=.5; // % giá trị giao dịch của rổ (ngưỡng đề xuất)
export interface SectorRow{name:string;count:number;change:number;breadth:number;share:number;shareDelta:number}
export interface Leader{symbol:string;industry:string|null;change:number;excess:number;valueRatio:number}

export function horizonView(index:Candle[],quotes:Quote[],h:Horizon){
  const indexChange=ret(index,h),base=baseLength(h);
  // Loại mã thiếu lịch sử thay vì tính trên cửa sổ ngắn hơn.
  const rows=indexChange===null?[]:quotes.filter(q=>q.sessions.length>=h+base).map(q=>{
    const now=value(q.sessions.slice(-h)),before=value(q.sessions.slice(-h-base,-h));
    const change=ret(q.sessions,h)!;
    return {symbol:q.symbol,industry:q.industry,change,excess:change-indexChange,now,before,
      valueRatio:before>0?(now/h)/(before/base):0};
  });
  const total=sum(rows.map(r=>r.now)),totalBefore=sum(rows.map(r=>r.before));
  const groups=new Map<string,typeof rows>();
  for(const r of rows)if(r.industry)groups.set(r.industry,[...(groups.get(r.industry)??[]),r]);
  // Ngành cần ≥ 3 mã; dùng trung vị để một mã tăng đột biến không kéo cả ngành.
  const sectors:SectorRow[]=[...groups].filter(([,g])=>g.length>=3).map(([name,g])=>{
    const share=total?sum(g.map(r=>r.now))/total*100:0;
    const prior=totalBefore?sum(g.map(r=>r.before))/totalBefore*100:0;
    return {name,count:g.length,change:median(g.map(r=>r.change)),
      breadth:g.filter(r=>r.change>0).length/g.length*100,share,shareDelta:share-prior};
  }).sort((a,b)=>b.change-a.change);
  const leaders:Leader[]=rows.filter(r=>r.excess>0&&r.change>0&&r.valueRatio>=1)
    .sort((a,b)=>b.excess-a.excess)
    .map(({symbol,industry,change,excess,valueRatio})=>({symbol,industry,change,excess,valueRatio}));
  return {h,indexChange,covered:rows.length,
    breadth:rows.length?rows.filter(r=>r.change>0).length/rows.length*100:null,
    sectors,leaders};
}
export type HorizonView=ReturnType<typeof horizonView>;

export function marketStance(index:Candle[],breadth50:{above:number;covered:number}){
  const trends={short:trendOf(index,10),medium:trendOf(index,20),long:trendOf(index,50)};
  const breadth=breadth50.covered?breadth50.above/breadth50.covered*100:null;
  if(breadth===null||Object.values(trends).includes(null))
    return {trends,breadth,label:'Chưa đủ dữ liệu',note:'Cần ít nhất 55 phiên VNINDEX và độ rộng MA50.'};
  if(trends.medium==='down'||breadth<35)
    return {trends,breadth,label:'Hạn chế mua mới',note:'Ưu tiên giữ tiền và rà điểm cắt lỗ.'};
  if(trends.short==='up'&&trends.medium==='up'&&breadth>=50)
    return {trends,breadth,label:'Mở mua có chọn lọc',note:'Chỉ mua mã đã qua cổng Scanner.'};
  return {trends,breadth,label:'Thăm dò tỷ trọng nhỏ',note:'Xu hướng và độ rộng chưa đồng thuận.'};
}

// Dùng chung cho màn hình và sổ gợi ý, để danh sách được ghi đúng là danh sách được xem.
export function liquidViews(index:Candle[],quotes:Parameters<typeof horizonView>[1],floor:number|null){
  const liquid=new Set(quotes.filter(q=>floor===null||(q.avgValue20??0)>=floor).map(q=>q.symbol));
  return HORIZONS.map(h=>{
    const view=horizonView(index,quotes,h);
    return {...view,leaders:view.leaders.filter(l=>liquid.has(l.symbol))};
  });
}

// Nối các điểm: mỗi mã được cộng bằng chứng từ khung giá, ngành và Scanner.
export function connectDots(views:HorizonView[],actionable:string[]){
  const found=new Map<string,{symbol:string;industry:string|null;horizons:Horizon[];sectorLead:boolean;actionable:boolean}>();
  for(const v of views){
    if(v.h===1)continue; // một phiên quá nhiễu để chấm mã
    const top=new Set(v.sectors.filter(s=>s.share>=MIN_SECTOR_SHARE&&s.change>0&&s.shareDelta>0).slice(0,3).map(s=>s.name));
    for(const l of v.leaders.slice(0,20)){
      const row=found.get(l.symbol)??{symbol:l.symbol,industry:l.industry,horizons:[],sectorLead:false,actionable:actionable.includes(l.symbol)};
      row.horizons.push(v.h);
      row.sectorLead||=!!l.industry&&top.has(l.industry);
      found.set(l.symbol,row);
    }
  }
  const score=(r:{horizons:Horizon[];sectorLead:boolean;actionable:boolean})=>r.horizons.length+(r.sectorLead?1:0)+(r.actionable?2:0);
  return [...found.values()].map(r=>({...r,score:score(r)}))
    .sort((a,b)=>b.score-a.score||a.symbol.localeCompare(b.symbol));
}

// Cắt bỏ k phiên cuối để tính lại "đúng như lúc đó", không nhìn trước tương lai.
function asOfBack(index:Candle[],quotes:Quote[],k:number){
  return {index:index.slice(0,index.length-k),quotes:quotes.map(q=>({...q,sessions:q.sessions.slice(0,q.sessions.length-k)}))};
}
function topSymbols(index:Candle[],quotes:Quote[]){
  return connectDots(([5,20,60] as const).map(h=>horizonView(index,quotes,h)),[]).slice(0,10).map(r=>r.symbol);
}
// Mã mới vào và mã rớt so với phiên trước. Không dùng điểm Scanner vì không dựng lại được quá khứ.
export function pickChanges(index:Candle[],quotes:Quote[]){
  const prior=asOfBack(index,quotes,1);
  const now=topSymbols(index,quotes),before=topSymbols(prior.index,prior.quotes);
  if(!before.length)return {added:[],removed:[]};
  return {added:now.filter(s=>!before.includes(s)),removed:before.filter(s=>!now.includes(s))};
}

// Xếp cả danh sách trước khi thu gọn. Ngành thiếu phiên luôn đứng cuối để không lẫn với mức 0.
export function sortSectorNames(names: string[], views: HorizonView[], metric: 'change'|'shareDelta',
  column: Horizon|'name', ascending: boolean) {
  const values = new Map(views.find(v => v.h === column)?.sectors.map(s => [s.name, s[metric]]));
  const sign = ascending ? 1 : -1;
  return [...names].sort((a,b) => {
    if (column === 'name') return sign * a.localeCompare(b,'vi');
    const x = values.get(a), y = values.get(b);
    if (x == null || y == null) return Number(x == null) - Number(y == null);
    return sign * (x-y) || a.localeCompare(b,'vi');
  });
}
