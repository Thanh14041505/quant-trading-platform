// Chạy trong worker vì 354 mã × 56 rule × nhiều năm sẽ làm treo giao diện.
import {createRuleContext,smartExecutionAt} from '../strategy-lab/rules';
import type {Candle} from '../quant/types';
import type {Settings} from '../model';
import type {Quote} from './market';
import {FAMILIES} from './families';
import {emptyDetail,addTrades,finishDetail} from './rule-detail';
import type {SmartId} from '../smart-filters';
import {familyReport,simulateSignals,regimeSeries,type Trade} from './regime-lab';

self.onmessage=(e:MessageEvent<{index:Candle[];quotes:Quote[];settings:Settings}>)=>{
  const {index,quotes,settings}=e.data,regimes=regimeSeries(index,quotes),trades:Trade[]=[],failed:string[]=[];
  const current=regimes.at(-1)??null,first=regimes.findIndex(Boolean),cut=first+Math.floor((index.length-first)*.7);
  const detail=emptyDetail(),rules=FAMILIES.flatMap(f=>f.ids),familyKeys=FAMILIES.map(f=>f.key);
  const today:{symbol:string;key:string}[]=[],last=index.at(-1)?.time;
  quotes.forEach((q,n)=>{
    try{
      const ctx=createRuleContext(q.sessions,index,settings);
      // Mỗi rule trên mỗi phiên chỉ tính một lần, dùng chung cho rule và họ.
      const memo=new Map<string,boolean>();
      const fires=(i:number,id:string)=>{const k=id+':'+i;let v=memo.get(k);if(v===undefined){v=smartExecutionAt(ctx,i,id as SmartId,'D').buy;memo.set(k,v);}return v;};
      const family=simulateSignals(q,regimes,familyKeys,(i,key)=>FAMILIES.find(f=>f.key===key)!.ids.some(id=>fires(i,id))).trades;
      const single=simulateSignals(q,regimes,rules,fires).trades;
      addTrades(detail,[...family,...single],current,cut);
      trades.push(...family);
      // Tín hiệu phiên cuối. Mã không giao dịch phiên đó thì bỏ, tránh lấy tín hiệu cũ.
      const end=q.sessions.length-1;
      if(q.sessions[end]?.time===last){
        for(const id of rules)if(fires(end,id))today.push({symbol:q.symbol,key:id});
        for(const f of FAMILIES)if(f.ids.some(id=>fires(end,id)))today.push({symbol:q.symbol,key:f.key});
      }
    }catch{failed.push(q.symbol);} // một mã lỗi không làm hỏng cả lượt
    self.postMessage({done:n+1,total:quotes.length});
  });
  self.postMessage({report:familyReport(index,quotes.length-failed.length,regimes,trades,FAMILIES.map(f=>f.key)),detail:finishDetail(detail,current),today,failed});
};
