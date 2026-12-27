// Chạy trong worker vì 354 mã × 56 rule × nhiều năm sẽ làm treo giao diện.
import {createRuleContext,smartExecutionAt} from '../strategy-lab/rules';
import type {Candle} from '../quant/types';
import type {Settings} from '../model';
import type {Quote} from './market';
import {FAMILIES} from './families';
import {familyReport,simulateSignals,regimeSeries,type Trade} from './regime-lab';

self.onmessage=(e:MessageEvent<{index:Candle[];quotes:Quote[];settings:Settings}>)=>{
  const {index,quotes,settings}=e.data,regimes=regimeSeries(index,quotes),trades:Trade[]=[],failed:string[]=[];
  quotes.forEach((q,n)=>{
    try{
      const ctx=createRuleContext(q.sessions,index,settings);
      trades.push(...simulateSignals(q,regimes,FAMILIES.map(f=>f.key),(i,key)=>
        FAMILIES.find(f=>f.key===key)!.ids.some(id=>smartExecutionAt(ctx,i,id,'D').buy)).trades);
    }catch{failed.push(q.symbol);} // một mã lỗi không làm hỏng cả lượt
    self.postMessage({done:n+1,total:quotes.length});
  });
  self.postMessage({report:familyReport(index,quotes.length-failed.length,regimes,trades,FAMILIES.map(f=>f.key)),failed});
};
