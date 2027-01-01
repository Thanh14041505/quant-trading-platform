import {radar,preview} from './radar.mjs';
import {cachedPhase} from './phase-cache.mjs';
import {fingerprint} from '../decision/snapshot';
import {readRecord,writeRecord} from '../hold/storage.mjs';

self.onmessage=async({data})=>{
 try{
  const key='radar:5:'+(data.demo?'demo':'live'),hash=fingerprint(data);
  const saved=await readRecord(key);
  if(saved?.hash===hash){self.postMessage({result:saved.result});return;}
  const quick=preview(data);
  self.postMessage({preview:quick});
  // Có thể xem ngành và mã ngay cả khi 88 quy tắc còn phát lại lịch sử.
  const phase=quick.failed.length?null:await cachedPhase(data,hash);
  self.postMessage({preview:{...quick,phase}});
  const result=await radar(data,progress=>self.postMessage({progress}));
  if(!result.failed.length)result.phase=phase;
  if(!result.failed.length)await writeRecord(key,{hash,result},{memoryFallback:false});
  self.postMessage({result});
 }catch(e){self.postMessage({error:String(e)});}
};
