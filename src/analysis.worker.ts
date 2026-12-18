import {trendMatrix,wantsTrend} from './alpha/trend-matrix';
import {analyze} from './model';
import type {AnalysisRequest,AnalysisReply,AnalysisWire} from './analysis-pipeline';
// Stateless bounded tasks: no universe-wide price/analysis cache here.
self.onmessage=(event:MessageEvent<AnalysisRequest>)=>{
 const {job,epoch,patch,benchmark,settings,mode,detail,research}=event.data;
 const results:Record<string,AnalysisWire>={},errors:Record<string,string>={};
 for(const [symbol,feed] of Object.entries(patch)){
  try{const {feed:original,...wire}=analyze(symbol,feed,benchmark,settings,mode==='demo',detail,event.data.clock,research);if(wantsTrend(settings))wire.trendMatrix=trendMatrix(feed.candles,Math.min(event.data.clock??feed.fetchedAt,feed.fetchedAt));
   results[symbol]=wire;}
  catch(e){errors[symbol]=e instanceof Error?e.message:String(e);}
 }
 self.postMessage({job,epoch,results,errors} satisfies AnalysisReply);
};
