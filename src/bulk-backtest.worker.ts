import {liquidity20} from './liquidity';
import {vnDateFromUnix} from './quant/dates';
import {closedDaily} from './money-flow/pack';
import {runBacktest} from './backtest';import {FAMILIES} from './research';
self.onmessage=e=>{const {job,symbol,feed,config,settings,all}=e.data;try{const r=runBacktest(closedDaily(feed.candles,feed.fetchedAt),config,settings,true,(done,total)=>self.postMessage({type:'progress',job,done,total}),all?[...FAMILIES]:[config.family]);const train=closedDaily(feed.candles,feed.fetchedAt).filter(b=>vnDateFromUnix(b.time)<r.splitDate);
 const liquidity=liquidity20(undefined,train,0).avgValue20??0;
 self.postMessage({type:'result',job,rows:r.comparisons.map(x=>({symbol,family:x.family,metrics:x.result.metrics,train:x.train.metrics,test:x.test.metrics,splitDate:r.splitDate,source:feed.source,session:feed.sessionDate,fetchedAt:feed.fetchedAt,historyPartial:feed.candles.length<settings.bars,liquidity,bars:feed.candles.length,firstTime:x.result.firstTime,lastTime:x.result.lastTime,config:{...config,family:x.family}}))});
 }catch(e){self.postMessage({type:'error',job,error:e instanceof Error?e.message:String(e)});}};
