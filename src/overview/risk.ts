import type {Settings} from '../model';
import type {Pick} from '../recommend/engine';
import {tradingCosts} from '../trading-costs';
import type {Quote} from './market';

export function exitSessions(value:number,turnover:number|null|undefined,rate:number){
  if(!turnover||![value,turnover,rate].every(v=>Number.isFinite(v)&&v>0)||rate>100)return null;
  return Math.ceil(value/(turnover*rate/100));
}

export function positions(text:string,quotes:Quote[]){
  const held=new Map<string,number>();
  const prices=new Map(quotes.map(q=>[q.symbol,q]));
  const sectors=new Map<string,number>();
  let total=0;
  for(const line of text.toUpperCase().split(/\r?\n/)){
    if(!line.trim())continue;
    const [symbol,num,extra]=line.trim().split(/[,;\s]+/);
    const q=prices.get(symbol),shares=Number(num);
    if(!q||extra!=null||!Number.isSafeInteger(shares)||shares<=0||held.has(symbol))
      return {error:'Kiểm tra mã, số CP, dòng trùng hoặc giá thiếu ở dòng '+line};
    const value=shares*q.price,group=q.industry??'Khác';
    sectors.set(group,(sectors.get(group)??0)+value);
    held.set(symbol,value);
    total+=value;
  }
  return {held,sectors,total};
}

export function sizeOrder(p:Pick,q:Quote,settings:Settings,portfolio:ReturnType<typeof positions>,
  probe:boolean,participation:number,sectorLimit:number,cap?:number){
  if(!portfolio.held||!p.stop||p.stop>=p.price||!(participation>0&&participation<=100&&sectorLimit>0&&sectorLimit<=100))return;
  if(!q.avgValue20||q.avgValue20<=0)return;
  const {buyFactor,sellFactor}=tradingCosts(settings);
  const entry=p.price*buyFactor,loss=entry-p.stop*sellFactor;
  const capital=settings.capital,sector=portfolio.sectors!.get(q.industry??'Khác')??0;
  const limits=[
    ['Tiền còn lại',(capital-portfolio.total!)/entry],
    ['Rủi ro lệnh',capital*settings.risk/100*(probe?.5:1)/loss],
    ['Tỷ trọng mã',(capital*settings.maxPosition/100-(portfolio.held.get(q.symbol)??0))/entry],
    ['Tỷ trọng ngành',(capital*sectorLimit/100-sector)/entry],
    ['GTGD',q.avgValue20*participation/100/p.price],
    ['Kế hoạch',cap??Infinity],
  ] as const;
  const [binding,max]=limits.reduce((a,b)=>a[1]<b[1]?a:b);
  const shares=Math.max(0,Math.floor(max/100)*100);
  return {shares,binding,loss:loss*shares,stress:(entry-p.stop*.97*sellFactor)*shares,
    weight:100*(sector+shares*p.price)/capital,cost:entry*shares};
}
