import type {Feed} from '../model';
import {vnDateFromUnix} from '../quant/dates';
import {closedDaily} from '../money-flow/pack';
export function sectorSpread(feeds:Record<string,Feed>,membership:Record<string,{name:string}>,symbols:string[]){
 const bench=feeds.VNINDEX;
 if(!bench)return {};
 const days=closedDaily(bench.candles,bench.fetchedAt).slice(-25).map(b=>vnDateFromUnix(b.time));
 if(days.length<25)return {};
 const groups=new Map<string,{now:number;old:number;pos:number;prev:number;values:{symbol:string;value:number}[]}>();
 let total=0,oldTotal=0,totalN=0;
 for(const s of symbols){
  const f=feeds[s];if(!f?.activity)continue;
  const activity=new Map(f.activity.rows.map(x=>[x.date,x.matchedValue]));
  const now=activity.get(days[24]),old=activity.get(days[19]);
  if(now==null||old==null||now<=0||old<=0)continue;
  const bars=closedDaily(f.candles,f.fetchedAt).slice(-25);
  if(bars.length!==25||bars.some((b,i)=>vnDateFromUnix(b.time)!==days[i]))continue;
  const flow=(start:number)=>bars.slice(start,start+20).reduce((v,b)=>v+(b.high>b.low?(2*b.close-b.high-b.low)/(b.high-b.low):0)*b.volume,0);
  totalN++;total+=now;oldTotal+=old;
  const name=membership[s]?.name;if(!name)continue;
  const g=groups.get(name)??{now:0,old:0,pos:0,prev:0,values:[]};
  g.now+=now;g.old+=old;g.pos+=Number(flow(5)>0);g.prev+=Number(flow(0)>0);g.values.push({symbol:s,value:now});groups.set(name,g);
 }
 return Object.fromEntries([...groups].map(([name,g])=>{
  const leaders=g.values.sort((a,b)=>b.value-a.value||a.symbol.localeCompare(b.symbol)).slice(0,2)
   .map(item=>({symbol:item.symbol,share:100*item.value/g.now}));
  return [name,{totalN,n:g.values.length,share:100*g.now/total,delta:100*(g.now/total-g.old/oldTotal),pos:g.pos,prev:g.prev,
   concentration:leaders.reduce((sum,item)=>sum+item.share,0),leaders,day:days[24],old:days[19]}];
 }));
}
