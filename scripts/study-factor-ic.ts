import {pathToFileURL} from 'node:url';
import {cache,config,publish} from './study-cache';
import {historicalFeed} from '../src/validation/study';
import {spearman,partition} from '../src/validation/statistics';
import {patternScore} from '../src/recommend/engine';
import {patternFrame} from '../src/recommend/pattern-history';
import {computeFeatures} from '../src/quant/indicators';
import {detectRegime} from '../src/quant/regime';
import {strengthRelative,strengthScore} from '../src/strength';
import {forwardWindow} from '../src/desk/forward-window';
import {tradingCosts} from '../src/trading-costs';
import type {Feed} from '../src/model';

const mean=(xs:number[])=>xs.reduce((a,b)=>a+b,0)/xs.length;
export function factorsAt(feed:Feed,index:Feed,date:string,minValue:number){
 const f=historicalFeed(feed,date,config.bars),bm=historicalFeed(index,date,config.bars);
 if(!f||!bm)return null;
 const c=f.candles,b=bm.candles,v=c.slice(-20).map(x=>x.close*x.volume);
 if(mean(v)<minValue||!c.at(-1)!.volume)return null;
 const features=computeFeatures(c);
 const s=strengthScore(c,b,{features,stockAt:f.fetchedAt,benchmarkAt:bm.fetchedAt,clock:f.fetchedAt,feed:f});
 const factors:Record<string,number|null>={strength:s.score,cmf20:features.cmf20.at(-1)??null,
  dScore:patternScore(patternFrame(f,'D').current).score,ratio:mean(v.slice(-5))/mean(v)};
 for(const group of s.groups.slice(0,4))factors[group.id]=group.terms.every(t=>t.value!=null)?group.points:null;
 for(const p of [20,60,120])factors['RS'+p]=strengthRelative(c,b,p)?.relative??null;
 return factors;
}

export function summary(xs:number[],h:number){
 if(!xs.length)return null;
 const avg=mean(xs),sd=xs.length>1?Math.sqrt(xs.reduce((a,b)=>a+(b-avg)**2,0)/(xs.length-1)):null;
 return {days:xs.length,independent:xs.length/h,avg,sd,icir:sd?avg/sd:null,positive:xs.filter(x=>x>0).length/xs.length};
}

export function study(input=cache()){
 const {feeds,dates,settings,symbols}=input;
 const groups=new Map<string,number[]>(),pairs=new Map<string,number[]>();
 const add=(map:Map<string,number[]>,key:string,value:number|null)=>{
  if(value==null)return;
  if(!map.has(key))map.set(key,[]);
  map.get(key)!.push(value);
 };
 const {sellFactor,buyFactor}=tradingCosts(settings.costs);
 const start=config.minBars-1,n=dates.length-start;
 for(let i=0;i<n;i+=settings.stride){
  const date=dates[start+i],segment=partition(i,n),bm=feeds.VNINDEX;
  const rows=symbols.flatMap(symbol=>{
   const f=factorsAt(feeds[symbol],bm,date,settings.minValue);
   return f?[{symbol,f}]:[];
  });
  if(rows.length<3)continue;
  const keys=Object.keys(rows[0].f),regime=detectRegime(bm.candles.slice(0,start+i+1)).regime;
  for(const [j,k] of keys.entries())for(const l of keys.slice(j+1)){
   const r=rows.filter(x=>x.f[k]!=null&&x.f[l]!=null);
   add(pairs,k+' / '+l,spearman(r.map(x=>x.f[k]!),r.map(x=>x.f[l]!)));
  }
  for(const h of config.horizons){
   if(i+h+1>=n||partition(i+h+1,n)!==segment)continue;
   const samples=rows.flatMap(({symbol,f})=>{
    const w=forwardWindow(feeds[symbol],bm,'live',date,date,h+1);
    if(w.state!=='COMPLETE')return [];
    const net=w.bars[h].close*sellFactor/(w.bars[0].open*buyFactor)-1;
    return [{f,net,excess:net-(w.benchmark[h].close/w.benchmark[0].open-1)}];
   });
   for(const k of keys){
    const r=samples.filter(x=>x.f[k]!=null);
    for(const y of ['net','excess'] as const){
     const ic=spearman(r.map(x=>x.f[k]!),r.map(x=>x[y]));
     for(const group of ['ALL',segment,segment+'/'+regime,regime])add(groups,[k,h,group,y].join('|'),ic);
    }
   }
  }
 }
 return {settings,symbols,observations:dates.length,ic:[...groups].map(([key,values])=>({key,...summary(values,+key.split('|')[1])!})),
  correlations:[...pairs].map(([key,x])=>({key,rho:mean(x),duplicate:Math.abs(mean(x))>config.duplicate}))};
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const data=study();
 const num=(n:number|null)=>n==null?'—':n.toFixed(3);
 publish('factor-ic-report','Sức dự báo theo thứ hạng',data,!data.ic.length?'Chưa đủ cache hợp lệ để tính IC.':'Các cửa sổ chồng lấn. Số ngày độc lập xấp xỉ n/h.\n\n|Yếu tố|Kỳ|Nhóm|Lợi suất|IC|SD|ICIR|Tỷ lệ IC dương|n|n/h|\n|---|---|---|---|---|---|---|---|---|---|\n'+
 data.ic.map(r=>[r.key,num(r.avg),num(r.sd),num(r.icir),num(r.positive),r.days,num(r.independent)].join('|')).join('\n')+
 '\n\n|Cặp|ρ trung bình|Cảnh báo|\n|---|---|---|\n'+data.correlations.map(r=>[r.key,num(r.rho),r.duplicate?'trùng lặp':''].join('|')).join('\n'));
}
