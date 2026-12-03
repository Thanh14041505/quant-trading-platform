import {runBacktest} from './backtest';
self.onmessage=e=>{try{const {candles,config,settings,compare,meta}=e.data;const report=runBacktest(candles,config,settings,compare,(done,total)=>self.postMessage({type:'progress',done,total}));Object.assign(report,meta);self.postMessage({type:'result',report});}catch(e){self.postMessage({type:'error',error:e instanceof Error?e.message:String(e)});}};
