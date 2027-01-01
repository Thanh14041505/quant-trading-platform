import {opportunityStudy} from './opportunity-study.mjs';
import {fingerprint} from '../decision/snapshot';
import {readRecord,writeRecord} from '../hold/storage.mjs';

self.onmessage=async({data})=>{
 try{
  const key='opportunities:4:'+(data.demo?'demo':'live')+(data.quick?'-raw':'-comparison');
  const hash=fingerprint(data);
  const saved=await readRecord(key);
  if(saved?.hash===hash){self.postMessage({result:saved.result,saved:true});return;}
  const result=opportunityStudy(data,(done,total)=>self.postMessage({done,total}),preview=>self.postMessage({preview}),
   (day,name,n,size)=>self.postMessage({analyzing:{day,name,n,size}}));
  self.postMessage({result});
  if(!result.failures.length)await writeRecord(key,{hash,result},{memoryFallback:false});
 }catch(e){self.postMessage({error:String(e)});}
};
