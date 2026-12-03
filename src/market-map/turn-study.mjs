import {vnDateFromUnix} from '../quant/dates.ts';
import {closedFeed,labels,measures,turnState,validTurnSeries} from './flow-turns.mjs';
const day=b=>vnDateFromUnix(b.time);
export function turnStudy(feeds,symbols,demo=false){
 const base=feeds.VNINDEX,original=closedFeed(base),stats={};
 if(!original.length||!validTurnSeries(original)||!demo&&/demo/i.test(base.source))throw Error('Thiếu VNINDEX hợp lệ.');
 const originalKeys=original.map(day);
 const calendar=new Set(originalKeys),originalMap=new Map(originalKeys.map((k,i)=>[k,original[i]])),bySymbol=new Map();
 for(const s of new Set(symbols)){
  if(['VNINDEX','VN30'].includes(s))continue;
  const f=feeds[s];
  if(!f||!demo&&/demo/i.test(f.source))continue;
  const bars=closedFeed(f);
  if(!bars.length||!validTurnSeries(bars))continue;
  bySymbol.set(s,bars);
  for(const bar of bars){const d=day(bar);if(bar.volume>0&&d>=originalKeys[0]&&d<=originalKeys.at(-1))calendar.add(d);}
 }
 const keys=[...calendar].sort(),b=keys.map(k=>originalMap.get(k));
 let coverage=0,first=null,last=null;
 for(const bars of bySymbol.values()){
  const dictionary=new Map(bars.map(v=>[day(v),v])),c=keys.map(k=>dictionary.get(k));
  let run=0,prev=null,oldState=null;
  for(let i=0;i<b.length;i++){
   run=c[i]&&b[i]?run+1:0;
   if(run<21){prev=null;oldState=null;continue;}
   const m=measures(c,b,i),state=prev?turnState(prev,m):null;
   if(keys[i]>='2020-01-01'&&oldState&&state&&c[i].volume>0&&c[i-1].volume>0){
    coverage++;if(!first||keys[i]<first)first=keys[i];if(!last||keys[i]>last)last=keys[i];
    if(state!==oldState&&labels[state]){
     for(const h of [5,10]){
      const id=state+h,stat=stats[id]??={n:0,unavailable:0,sum:0,relative:0,rising:0};
      const w=c.slice(i+1,i+h+1);
      if(w.length<h||w.some((x,j)=>!x||!b[i+1+j])||!w[0].volume||!w.at(-1).volume){stat.unavailable++;continue;}
      const ret=100*(w.at(-1).close/w[0].open-1),market=100*(b[i+h].close/b[i+1].open-1);
      stat.n++;stat.sum+=ret;stat.relative+=ret-market;stat.rising+=Number(ret>0);
     }
    }
   }
   prev=m;oldState=state;
  }
 }
 return {stats,first,last,coverage,missingBench:keys.length-originalKeys.length};
}
