// Nối "mã hợp chiến thuật nào" với "chiến thuật đó có báo mua ở phiên cuối không".
import {compareFits,provenFit,type SymbolFit} from './rule-detail';
import type {TodaySignal} from './family-store';

export function todayPicks(fits:readonly SymbolFit[],today:readonly TodaySignal[],all:boolean){
  const fired=new Set(today.map(t=>t.symbol+'|'+t.key));
  const bySymbol=new Map<string,SymbolFit[]>();
  for(const f of fits){
    if(!fired.has(f.symbol+'|'+f.key)||(!all&&!provenFit(f)))continue;
    bySymbol.set(f.symbol,[...(bySymbol.get(f.symbol)??[]),f]);
  }
  return [...bySymbol].map(([symbol,list])=>{
    const matches=list.sort(compareFits);
    return {symbol,matches,best:matches[0]};
  }).sort((a,b)=>compareFits(a.best,b.best));
}
