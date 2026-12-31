import {radar,preview} from './radar.mjs';
import {fingerprint} from '../decision/snapshot';
import {readRecord,writeRecord} from '../hold/storage.mjs';

self.onmessage=async({data})=>{
 try{
  const key='radar:3:'+(data.demo?'demo':'live'),hash=fingerprint(data);
  const saved=await readRecord(key);
  if(saved?.hash===hash){self.postMessage({result:saved.result});return;}
  self.postMessage({preview:preview(data)});
  const result=await radar(data,progress=>self.postMessage({progress}));
  if(!result.failed.length)await writeRecord(key,{hash,result},{memoryFallback:false});
  self.postMessage({result});
 }catch(e){self.postMessage({error:String(e)});}
};
