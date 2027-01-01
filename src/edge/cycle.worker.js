import {fingerprint} from '../decision/snapshot';
import {vnDateFromUnix} from '../quant/dates';
import {preview} from './radar.mjs';
import {baseline} from './cycle-watch.mjs';
import {cachedPhase} from './phase-cache.mjs';
import {changes,cycleStudy} from './cycle.mjs';
import {regimeSeries} from '../overview/regime-lab';

self.onmessage=async({data:{input,h}})=>{
 try{
  if(h){self.postMessage({events:cycleStudy(input,h)});return;}
  const {index,quotes}=input,hash=fingerprint(input);
  const report=preview(input);
  if(report.failed.length||!report.current)throw Error('Chưa xác minh được tín hiệu hoặc pha thị trường.');
  const phase=await cachedPhase(input,hash);
  const now=baseline(phase,report);
  const last=changes(regimeSeries(index,quotes)).at(-1);
  self.postMessage({now,since:phase.since,from:last?.from,via:last?.via,
   previous:vnDateFromUnix(index.at(-2).time),stocks:report.stocks});
 }catch(e){self.postMessage({error:String(e)});}
};
