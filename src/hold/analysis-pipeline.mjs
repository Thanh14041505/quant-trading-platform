/** One in-flight message. Transfer only changed inputs, never all saved
 * histories again because the next ten symbols arrived. */
export function createHoldPipeline(worker,onState){
 let input=null,inflight=null,job=0,disposed=false;
 const sentFeeds=new Map(),sentCompanies=new Map();
 let lastCompanies=null,sentMembership=null,sentWeights=null,sentSwing=null;

 function patch(sent,source,keys,limit){
  const remove=[...sent.keys()].filter(k=>!keys.has(k)||!source[k]);
  for(const k of remove)sent.delete(k);
  const changed=[...keys].filter(k=>source[k]&&sent.get(k)!==source[k]);
  const batch=changed.slice(0,limit);
  const delta=Object.fromEntries(batch.map(k=>[k,source[k]]));
  for(const k of batch)sent.set(k,source[k]);
  return {delta,remove,changed:batch.length+remove.length>0,more:changed.length>limit};
 }

 function pump(){
  if(disposed||inflight||!input)return;
  const order=Object.keys(input.companies);
  const prices=patch(sentFeeds,input.feeds,new Set(['VNINDEX',...order]),4);
  const companies=patch(sentCompanies,input.companies,new Set(order),10);
  const more=prices.more||companies.more;
  const meta=lastCompanies!==input.companies||sentMembership!==input.membership||
   sentWeights!==input.weights||sentSwing!==input.smcSwingPct;
  if(!prices.changed&&!companies.changed&&!meta)return;
  const message={job:++job,delta:prices.delta,remove:prices.remove,analyze:!more,
   companyDelta:companies.delta,removeCompanies:companies.remove,order:more?undefined:order,
   ...(sentMembership!==input.membership?{membership:input.membership}:{}),
   ...(sentWeights!==input.weights?{weights:input.weights}:{}),smcSwingPct:input.smcSwingPct};
  lastCompanies=more?null:input.companies;
  sentMembership=input.membership;sentWeights=input.weights;sentSwing=input.smcSwingPct;
  inflight={job,messageInput:input};
  onState({working:true});
  try{worker.postMessage(message);}catch(e){fail(String(e));}
 }

 function fail(error){
  if(disposed)return;
  inflight=null;disposed=true;onState({working:false,error});
 }

 function receive(reply){
  if(disposed||!inflight||reply.job!==inflight.job)return;
  const snapshot=inflight.messageInput;
  inflight=null;
  if(reply.error){fail(reply.error);return;}
  if(reply.result&&input&&snapshot.companies===input.companies&&snapshot.membership===input.membership&&
   snapshot.weights===input.weights&&snapshot.smcSwingPct===input.smcSwingPct&&
   ['VNINDEX',...Object.keys(input.companies)].every(k=>snapshot.feeds[k]===input.feeds[k])){
   const records=reply.result.records.map(r=>({...r,feed:snapshot.feeds[r.symbol],bundle:snapshot.companies[r.symbol]}));
   onState({working:false,result:{...reply.result,records,processedMembership:snapshot.membership,
    processedWeights:snapshot.weights,processedSwingPct:snapshot.smcSwingPct},error:null});
  }
  pump();
 }
 return {update(next){input=next;pump();},receive,fail,
  dispose(){disposed=true;input=null;sentFeeds.clear();sentCompanies.clear();}};
}
