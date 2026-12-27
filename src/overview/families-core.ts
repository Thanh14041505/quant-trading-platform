import {vnDateFromUnix} from '../quant/dates';
// Phần tính toán của bảng họ chiến thuật, tách khỏi worker để chia việc cho nhiều luồng và test được.
import {createRuleContext,smartExecutionAt} from '../strategy-lab/rules';
import type {Candle} from '../quant/types';
import type {Settings} from '../model';
import type {SmartId} from '../smart-filters';
import type {FamilyQuote as Quote} from './family-history';
import {FAMILIES} from './families';
import {familyReport,simulateSignals,type Regime,type Trade} from './regime-lab';
import {emptyDetail,addTrades,finishDetail} from './rule-detail';

const familyKeys=FAMILIES.map(f=>f.key),rules=FAMILIES.flatMap(f=>f.ids);

export interface SymbolResult{order:number;symbol:string;failed:boolean;family:Trade[];single:Trade[];today:{symbol:string;key:string}[]}

// regimes phải tính từ TOÀN BỘ rổ (độ rộng thị trường), nên được truyền vào chứ không tính theo nhóm.
export function runSymbol(order:number,q:Quote,index:Candle[],regimes:(Regime|null)[],settings:Settings):SymbolResult{
  const out:SymbolResult={order,symbol:q.symbol,failed:false,family:[],single:[],today:[]};
  try{
    const ctx=createRuleContext(q.sessions,index,settings);
    // Mỗi rule trên mỗi phiên chỉ tính một lần, dùng chung cho rule và họ.
    const memo=new Map<string,boolean>();
    const fires=(i:number,id:string)=>{const k=id+':'+i;let v=memo.get(k);if(v===undefined){v=smartExecutionAt(ctx,i,id as SmartId,'D').buy;memo.set(k,v);}return v;};
    const family=simulateSignals(q,regimes,familyKeys,(i,key)=>FAMILIES.find(f=>f.key===key)!.ids.some(id=>fires(i,id))).trades;
    // Thống kê từng rule không dùng đường giá từng phiên: bỏ đi để chuyển giữa các luồng nhẹ hơn.
    const single=simulateSignals(q,regimes,rules,fires).trades.map(t=>({...t,marks:[]}));
    // Tín hiệu phiên cuối. Mã không giao dịch phiên đó thì bỏ, tránh lấy tín hiệu cũ.
    const end=q.sessions.length-1,today:SymbolResult['today']=[];
    if(q.sessions[end]&&index.length&&q.active?.[end]!==false&&vnDateFromUnix(q.sessions[end].time)===vnDateFromUnix(index.at(-1)!.time)){
      for(const id of rules)if(fires(end,id))today.push({symbol:q.symbol,key:id});
      for(const f of FAMILIES)if(f.ids.some(id=>fires(end,id)))today.push({symbol:q.symbol,key:f.key});
    }
    return {...out,family,single,today};
  }catch{return {...out,failed:true};} // một mã lỗi không làm hỏng cả lượt
}

// Gộp đúng thứ tự mã ban đầu, nên kết quả không phụ thuộc luồng nào xong trước.
export function buildReport(index:Candle[],regimes:(Regime|null)[],results:SymbolResult[]){
  const ordered=[...results].sort((a,b)=>a.order-b.order);
  const current=regimes.at(-1)??null,first=regimes.findIndex(Boolean),cut=first+Math.floor((index.length-first)*.7);
  const detail=emptyDetail(),trades:Trade[]=[],failed:string[]=[],today:SymbolResult['today']=[];
  const grouped=new Map<string,Trade[]>();
  for(const r of ordered){
    if(r.failed){failed.push(r.symbol);continue;}
    for(const t of r.family)trades.push(t);
    const rows=grouped.get(r.symbol)??[];
    rows.push(...r.family,...r.single);grouped.set(r.symbol,rows);
    today.push(...r.today);
  }
  for(const rows of grouped.values())addTrades(detail,rows,current,cut);
  return {report:familyReport(index,grouped.size,regimes,trades,familyKeys),detail:finishDetail(detail,current),today,failed};
}
