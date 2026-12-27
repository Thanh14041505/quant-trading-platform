// Thống kê từng rule và từng mã. Cộng dồn theo mã để không phải giữ hàng trăm nghìn lệnh trong RAM.
import {REGIMES,SHRINK,ENOUGH,type Regime,type Trade} from './regime-lab';

interface Sample{symbol:string;n:number;avgR:number}
interface Sum{samples:Sample[];n:number;wins:number;r:number;recentN:number;recentR:number}
interface Own{symbol:string;industry:string|null;key:string;n:number;wins:number;r:number}
export interface Detail{rules:Map<string,Sum>;own:Own[]}
export const emptyDetail=():Detail=>({rules:new Map(),own:[]});

export function addTrades(d:Detail,trades:readonly Trade[],current:Regime|null,cut:number){
  const samples=new Map<string,Sample>();
  const mine=new Map<string,Own>();
  for(const t of trades){
    const key=t.strategy as string,id=key+'|'+t.regime;
    const s=d.rules.get(id)??{samples:[],n:0,wins:0,r:0,recentN:0,recentR:0};
    s.n++;s.r+=t.r;if(t.net>0)s.wins++;
    if(t.signal>=cut){s.recentN++;s.recentR+=t.r;}
    d.rules.set(id,s);
    const sample=samples.get(id)??{symbol:t.symbol,n:0,avgR:0};
    sample.avgR+=(t.r-sample.avgR)/++sample.n;
    samples.set(id,sample);
    if(t.regime!==current)continue;
    const o=mine.get(key)??{symbol:t.symbol,industry:t.industry,key,n:0,wins:0,r:0};
    o.n++;o.r+=t.r;if(t.net>0)o.wins++;mine.set(key,o);
  }
  // Mỗi lượt addTrades nhận trọn lịch sử của một mã. Giới hạn bộ nhớ và tránh chọn theo lãi.
  for(const [id,sample] of samples){
    const top=d.rules.get(id)!.samples;
    top.push(sample);
    top.sort((a,b)=>b.n-a.n||a.symbol.localeCompare(b.symbol));
    if(top.length>5)top.pop();
  }
  d.own.push(...mine.values());
}

export interface RuleStat{samples:Sample[];n:number;win:number;avgR:number;recentR:number|null;solid:boolean}
export interface SymbolFit{symbol:string;key:string;n:number;win:number;avgR:number;score:number;solid:boolean}

// Tách bằng chứng của mã khỏi thống kê của cả chiến thuật.
export const provenFit=(f:SymbolFit)=>f.solid && f.n>=5 && f.avgR>0 && f.score>0;
export function compareFits(a:SymbolFit,b:SymbolFit){
  return Number(provenFit(b))-Number(provenFit(a)) ||
    Number(b.avgR>0)-Number(a.avgR>0) || b.score-a.score ||
    a.symbol.localeCompare(b.symbol) || a.key.localeCompare(b.key);
}

export function finishDetail(d:Detail,current:Regime|null){
  const stats:Record<string,Partial<Record<Regime,RuleStat>>>={};
  for(const [id,s] of d.rules){
    const [key,regime]=id.split('|') as [string,Regime];
    const avgR=s.r/s.n,recentR=s.recentN?s.recentR/s.recentN:null;
    // "Ổn định": đủ mẫu, dương cả toàn kỳ lẫn 30% thời gian cuối.
    (stats[key]??={})[regime]={samples:s.samples,n:s.n,win:s.wins/s.n*100,avgR,recentR,solid:s.n>=ENOUGH&&avgR>0&&(recentR??0)>0};
  }
  const sectors=new Map<string,{n:number;r:number}>();
  for(const o of d.own){
    const id=o.industry+'|'+o.key,v=sectors.get(id)??{n:0,r:0};v.n+=o.n;v.r+=o.r;sectors.set(id,v);
  }
  // Mã ít lệnh được co về trung bình ngành, giống bảng gốc.
  const fits:SymbolFit[]=d.own.filter(o=>o.n>=5).map(o=>{
    const base=sectors.get(o.industry+'|'+o.key)!;
    return {symbol:o.symbol,key:o.key,n:o.n,win:o.wins/o.n*100,avgR:o.r/o.n,
      score:!o.industry?o.r/o.n:(o.r+SHRINK*base.r/base.n)/(o.n+SHRINK),
      solid:!!(current&&stats[o.key]?.[current]?.solid)};
  }).filter(f=>f.score>0).sort(compareFits);
  return {stats,fits,regimes:Object.keys(REGIMES) as Regime[]};
}
export type DetailReport=ReturnType<typeof finishDetail>;
