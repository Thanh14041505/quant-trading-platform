import {fingerprint} from '../decision/snapshot';
import {readRecord,writeRecord} from '../hold/storage.mjs';
import {rulesVersion,ruleStudy} from './rule-window.mjs';

// Chỉ lưu một bản nén mỗi chế độ. Không lưu kèm chuỗi giá hoặc khóa API.
async function restore(key,hash){
 const old=await readRecord(key);
 if(old?.hash!==hash)return null;
 try{
  const stream=old.blob.stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(stream).json();
 }catch{return null;}
}
self.onmessage=async({data})=>{
 try{
  const key='paths:'+rulesVersion+':'+(data.demo?'demo':'live'),hash=fingerprint(data);
  const cached=await restore(key,hash);
  if(cached){self.postMessage({report:cached,cached:true});return;}
  const report=ruleStudy(data,(done,total)=>self.postMessage({done,total}));
  let saved=false;
  if(!report.failed){
   try{
    const stream=new Blob([JSON.stringify(report)]).stream().pipeThrough(new CompressionStream('gzip'));
    const blob=await new Response(stream).blob();
    await writeRecord(key,{blob,hash},{memoryFallback:false});
    saved=(await readRecord(key))?.hash===hash;
   }catch{/* Vẫn trả kết quả nếu không đủ chỗ trên trình duyệt. */}
  }
  self.postMessage({report,saved});
 }catch(error){self.postMessage({error:String(error)});}
};
