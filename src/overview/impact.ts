import {turnovers} from '../liquidity';
import type {Feed} from '../model';
import type {Candle} from '../quant/types';
import type {overviewMarket} from './market';

const mean=(xs:number[])=>xs.reduce((a,b)=>a+b,0)/xs.length;

// Amihud (2002), eq. 1. Rescale decimal returns per VND to basis points per VND billion.
// A directional mean is conditional on the sign of the close-to-close return.
export function amihud20(bars:Candle[],feed?:Feed){
  if(bars.length<21||feed?.priceBasis==='UNVERIFIED'||feed?.unit==='INDEX_POINTS')return null;
  const series=bars.slice(-21);
  const {values,basis}=turnovers(feed,series.slice(1),feed?.fetchedAt??0);
  const all:number[]=[],up:number[]=[],down:number[]=[];
  for(const [i,value] of values.entries()){
    const prev=series[i],bar=series[i+1];
    if(!(bar.time>prev.time&&prev.close>0&&bar.close>0&&bar.volume>0&&value>0&&Number.isFinite(value)))continue;
    const change=bar.close/prev.close-1;
    const impact=Math.abs(change)*1e4/(value/1e9);
    if(!Number.isFinite(impact))continue;
    all.push(impact);
    if(change>0)up.push(impact);
    if(change<0)down.push(impact);
  }
  if(all.length<15)return null;
  const average=mean(all);
  return {average,basis,n:all.length,upN:up.length,downN:down.length,
    up:up.length>=4?mean(up):null,down:down.length>=4?mean(down):null,
    concentrated:Math.max(...all)>average*all.length*.5,
    raw:feed?.priceBasis==='RAW_OHLC'};
}

export function percentile(xs:number[],value:number|null,min=5){
  if(value==null||xs.length<min)return null;
  return 100*xs.reduce((sum,x)=>sum+(x<value?1:x===value?.5:0),0)/xs.length;
}

export function marketLiquidity(market:ReturnType<typeof overviewMarket>,feeds:Record<string,Feed>,demo:boolean){
  let recent=0,prior=0,n=0,estimated=0;
  const rows=market.quotes.flatMap(q=>{
    const feed=demo?undefined:feeds[q.symbol];
    // Same set of stocks and same turnover source per stock in both windows.
    if(q.sessions.length>=25){
      const {values,basis}=turnovers(feed,q.sessions.slice(-25),feed?.fetchedAt??0);
      if(values.every(v=>Number.isFinite(v)&&v>=0)){
        recent+=mean(values.slice(-5));
        prior+=mean(values.slice(0,20));
        n++;
        if(basis==='ESTIMATED')estimated++;
      }
    }
    const impact=amihud20(q.sessions,feed);
    return impact?[{...impact,symbol:q.symbol,industry:q.industry,adtv:q.avgValue20,rvol:q.rvol20,change:q.change}]:[];
  });
  const ratio=n>=5&&n>=market.requested*.7&&prior>0?recent/prior:null;
  const state=ratio==null?'Thiếu mẫu':ratio<.8?'Dòng tiền yếu':ratio>1.2?'Dòng tiền mạnh':'Ổn định';
  const ranks={up:new Map<string,number>(),down:new Map<string,number>()};
  for(const basis of ['ESTIMATED','MATCHED']){
    const peers=rows.filter(p=>p.basis===basis&&!p.raw&&!p.concentrated);
    for(const side of ['up','down'] as const){
      const sample=peers.filter(p=>p[side]!=null).sort((a,b)=>a[side]!-b[side]!);
      if(sample.length<5)continue;
      // Midranks preserve ties without scanning the whole universe for each name.
      for(let start=0;start<sample.length;){
        let end=start+1;
        while(end<sample.length&&sample[end][side]===sample[start][side])end++;
        const rank=50*(start+end)/sample.length;
        for(let i=start;i<end;i++)ranks[side].set(sample[i].symbol,rank);
        start=end;
      }
    }
  }
  const ranked=rows.map(r=>({...r,upRank:ranks.up.get(r.symbol)??null,downRank:ranks.down.get(r.symbol)??null}));
  return {ratio,state,n,estimated,rows:ranked};
}

export type Liquidity=ReturnType<typeof marketLiquidity>;
export type Impact=Liquidity['rows'][number];
export function liquidityPlan(r:Impact|undefined,ratio:number|null){
  if(r&&!r.raw&&!r.concentrated&&r.downRank!=null&&r.downRank>=75)
    return {priority:-1,text:'Nhạy khi giảm · dễ trượt giá khi thoát, tránh mua đuổi.'};
  if(!r||r.raw||r.concentrated||r.downRank==null||r.upRank==null||ratio==null)
    return {priority:0,text:'Chưa đủ căn cứ so độ nhạy hai chiều.'};
  if(ratio<.8){
    if(r.upRank>=75&&r.change>0&&Number(r.rvol)>=1.3&&Number(r.adtv)>=5e9)
      return {priority:1,text:'Dòng tiền yếu · nhạy khi tăng, có cầu tương đối. Chờ kiểm định lại với vị thế nhỏ.'};
    return {priority:0,text:'Dòng tiền yếu · chờ cầu trở lại, ưu tiên khả năng thoát.'};
  }
  if(ratio>1.2&&r.downRank<=25&&r.upRank<75&&Number(r.adtv)>=5e9)
    return {priority:1,text:'Dòng tiền mạnh · ít nhạy khi giảm, ưu tiên mã có thanh khoản ổn định.'};
  return {priority:0,text:'Theo kế hoạch T+ và giới hạn rủi ro của Scanner.'};
}

// Rank the full set before applying the dashboard's two available slots.
export function rankIdeas<T extends {symbol:string;score:number}>(list:T[],liquidity:Liquidity){
  const priority=new Map(liquidity.rows.map(r=>[r.symbol,liquidityPlan(r,liquidity.ratio).priority]));
  const baseline=[...list].sort((a,b)=>b.score-a.score||a.symbol.localeCompare(b.symbol));
  const adjusted=[...baseline].sort((a,b)=>(priority.get(b.symbol)??0)-(priority.get(a.symbol)??0));
  return {baseline,adjusted};
}
