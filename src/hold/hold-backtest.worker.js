import {closedDaily} from '../money-flow/pack';
import {simulate} from '../backtest';
import {attachIndexBenchmark,requireTechnicalMode} from './hold-utils.mjs';
import {HOLD_ICHI,holdTechnicalSignals} from './technical.mjs';
self.onmessage=e=>{try{const {benchmark,config,mode,settings}=e.data,candles=closedDaily(e.data.candles,e.data.fetchedAt);requireTechnicalMode(mode);if(!benchmark?.length)throw Error('Cần OHLCV VNINDEX để so sánh benchmark.');const {signals,frameBars}=holdTechnicalSignals(candles,config);if(![...signals.values()].some(s=>s.ready))throw Error('Chưa đủ lịch sử cho chiến thuật / khung đã chọn.');const result=simulate(candles,signals,config,frameBars,{...settings,...HOLD_ICHI,smcSwingPct:config.smcSwingPct,dgTolerance:2});self.postMessage({result:attachIndexBenchmark(result,benchmark)});}catch(e){self.postMessage({error:e instanceof Error?e.message:String(e)});}};
