import type {DecisionRun} from '../decision/record';
import type {Feed} from '../model';
import {vnDateFromUnix} from '../quant/dates';
import type {Candle} from '../quant/types';
import {daily,type Quote} from './market';

// Mỗi đoạn nến liên tục có vị trí riêng trên lịch. Không nối giá qua phiên mất dữ liệu.
export type FamilyQuote=Pick<Quote,'symbol'|'sessions'|'industry'> & {
  start?:number;
  active?:boolean[];
};

export function savedUniverse(index:Candle[], history:readonly {observedAt:number;snapshot:Pick<DecisionRun['snapshot'],'asOf'|'scope'|'mode'|'cutoffICT'>}[], feeds:Record<string,Feed>, demo:boolean){
  const days=index.map(b=>vnDateFromUnix(b.time));
  const positions=new Map(days.map((day,i)=>[day,i]));
  const scopes=new Map<number,Set<string>>();
  for(const {snapshot:s,observedAt} of [...history].sort((a,b)=>a.observedAt-b.observedAt)){
    const i=positions.get(s.asOf??'');
    if(i===undefined||scopes.has(i)||s.mode!==(demo?'demo':'live')||!s.cutoffICT||!Array.isArray(s.scope))continue;
    // Chỉ nhận rổ đã biết sau chốt phiên và trước lần mở cửa kế tiếp.
    const until=days[i+1]?Date.parse(days[i+1]+'T09:00:00+07:00'):Infinity;
    if(!(observedAt>=Date.parse(s.cutoffICT)&&observedAt<until))continue;
    const scope=new Set(s.scope.filter(k=>k!=='VNINDEX'&&k!=='VN30'));
    if(scope.size)scopes.set(i,scope);
  }
  const symbols=new Set([...scopes.values()].flatMap(s=>[...s]));
  const quotes:FamilyQuote[]=[];
  let covered=0;
  for(const symbol of symbols){
    let segment:FamilyQuote|undefined;
    for(const bar of daily(feeds[symbol],demo)){
      const i=positions.get(vnDateFromUnix(bar.time));
      if(i===undefined||!(bar.close>0&&Number.isFinite(bar.close)))continue;
      if(!segment||segment.start!+segment.sessions.length!==i){
        // Bản lưu chỉ giữ phiên bản phân ngành, không thể suy ra ngành cũ từ ngành hôm nay.
        segment={symbol,industry:null,start:i,sessions:[],active:[]};
        quotes.push(segment);
      }
      segment.sessions.push(bar);
      const active=scopes.get(i)?.has(symbol)??false;
      segment.active!.push(active);
      if(active&&segment.sessions.length>=50)covered++;
    }
  }
  return {quotes:quotes.filter(q=>q.active!.some((active,i)=>active&&i>=49)),days:scopes.size,
    expected:[...scopes.values()].reduce((n,s)=>n+s.size,0),covered};
}
