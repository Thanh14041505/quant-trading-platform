import {loadIndustries,hydrateCompanies,loadFiscalDetails} from '../hold/client.mjs';
import {syncValuationHistory} from '../hold/valuation-batch.mjs';
import {tradingIndustryMembership} from '../workspace/industries';
import {readRecord,writeRecord} from '../hold/storage.mjs';
import {overviewMarket} from './market';
import {appendRecords} from '../desk/storage';
import {warehouse,snapshot,closingRevision,verifiedQuotes} from './vault.mjs';
import {publish} from '../edge/fit-store.mjs';
import {catalog} from '../edge/signals.mjs';

function simulate(data,signal,say){
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('../edge/edge.worker.js',import.meta.url),{type:'module'});
  function finish(error,result){
   signal.removeEventListener('abort',stop);
   worker.terminate();
   if(error)reject(error);else resolve(result);
  }
  const stop=()=>finish(Error('Đã dừng ma trận'));
  worker.onerror=()=>finish(Error('Không chạy được ma trận'));
  worker.onmessage=({data})=>{
   if(data.progress)say('Ma trận · '+data.progress.done+'/'+data.progress.total);
   else finish(data.error,data.result);
  };
  signal.addEventListener('abort',stop,{once:true});
  worker.postMessage(data);
 });
}

export async function complete(daily,feeds,membership,apiKey,signal,say,settings,readCurrent){
 const {run,research}=daily,scope=run.snapshot.scope,options={apiKey,signal,retryRateLimit:false};
 const check=()=>signal.throwIfAborted();
 const issues=[];
 const step=async (label,fn)=>{
  check();say(label);
  try{await fn();}catch(e){
   check();
   if([401,403,429].includes(e.status))throw e;
   issues.push(label+' · '+String(e));
  }
 };
 let groups=membership;
 await step('Cập nhật phân ngành',async()=>{
  const data=await loadIndustries(options);
  check();await writeRecord('industry-catalog',data);
  groups={...tradingIndustryMembership(data.rows).map,...Object.fromEntries(Object.entries(membership).filter(([,g])=>g))};
 });
 const companies=await hydrateCompanies(scope);
 const patch=changes=>{
  check();Object.assign(companies,changes);
  research.setCompanies(prev=>({...prev,...changes}));
 };
 const partial=Object.values(companies).filter(b=>b.fiscalDate&&b.fiscalDetails?.date!==b.fiscalDate);
 await step('Bổ sung báo cáo',async()=>{
  for(const [i,b] of partial.entries()){
   check();say('Bổ sung báo cáo · '+(i+1)+'/'+partial.length);
   patch({[b.symbol]:await loadFiscalDetails(b,options)});
  }
 });
 await step('Lịch sử P/E, P/B',()=>syncValuationHistory(Object.values(companies),options,(_,changes)=>patch(changes)));
 const packets=Object.fromEntries(await Promise.all(scope.map(async s=>[s,await readRecord('income:'+s)])));
 check();
 const market=overviewMarket(feeds,scope,groups,false),index=market.benchmark;
 const {included:quotes,unverified}=verifiedQuotes(market.quotes,feeds);
 if(unverified.length)issues.push('Bỏ qua giá chưa xác minh điều chỉnh · '+unverified.join(', '));
 if(!quotes.length)throw Error('Không có mã khớp phiên với giá đã xác minh điều chỉnh');
 const result=await simulate({index,quotes,settings,demo:false,config:{entry:'OPEN',exit:'BASE',duration:10}},signal,say);
 check();
 const revision=closingRevision(run,readCurrent());
 if(result.failed.length)issues.push('Lỗi mô phỏng '+result.failed.join(', '));
 else await publish(result,revision.id,Object.fromEntries(catalog.map(r=>[r.id,r.label])));
 check();
 const frame=snapshot(revision,companies,packets,feeds,groups,settings);
 const archived=frame?await appendRecords(warehouse,[frame]):0;
 return ' Ma trận '+result.people.length+'/'+scope.length+' mã. '+(frame?(archived?'Đã lưu phiên.':'Đã có ảnh gốc.'):'Ngoài ngày chốt, bỏ lưu.')+' '+issues.join(' · ');
}
