// Nối "mã hợp chiến thuật nào" với "chiến thuật đó có báo mua ở phiên cuối không".
import type {SymbolFit} from './rule-detail';
import type {TodaySignal} from './family-store';

export function todayPicks(fits:readonly SymbolFit[],today:readonly TodaySignal[],all:boolean){
  const fired=new Set(today.map(t=>t.symbol+'|'+t.key));
  const bySymbol=new Map<string,SymbolFit[]>();
  for(const f of fits){
    if(!fired.has(f.symbol+'|'+f.key)||(!all&&!f.solid))continue;
    bySymbol.set(f.symbol,[...(bySymbol.get(f.symbol)??[]),f]);
  }
  return [...bySymbol].map(([symbol,list])=>{
    const matches=list.sort((a,b)=>Number(b.solid)-Number(a.solid)||b.score-a.score);
    return {symbol,matches,best:matches[0]};
  }).sort((a,b)=>Number(b.best.solid)-Number(a.best.solid)||b.best.score-a.best.score);
}
