/** Latest-input coalescing, one in-flight message, ≤4 changed feeds per transfer. */
export function createHoldPipeline(worker,onState){
 let input=null,inflight=null,job=0,disposed=false;const sentFeeds=new Map();let sentCompanies=null,sentMembership=null,sentWeights=null,sentSwing=null;
 function pump(){if(disposed||inflight||!input)return;const keys=new Set(['VNINDEX',...Object.keys(input.companies)]),remove=[...sentFeeds.keys()].filter(k=>!keys.has(k)||!input.feeds[k]);for(const k of remove)sentFeeds.delete(k);
 const changed=[...keys].filter(k=>input.feeds[k]&&sentFeeds.get(k)!==input.feeds[k]),batch=changed.slice(0,4),more=changed.length>batch.length,meta=sentCompanies!==input.companies||sentMembership!==input.membership||sentWeights!==input.weights||sentSwing!==input.smcSwingPct;
 if(!batch.length&&!remove.length&&!meta)return;
 const delta=Object.fromEntries(batch.map(k=>[k,input.feeds[k]]));for(const k of batch)sentFeeds.set(k,input.feeds[k]);
 const message={job:++job,delta,remove,analyze:!more,...(sentCompanies!==input.companies?{companies:input.companies}:{}),...(sentMembership!==input.membership?{membership:input.membership}:{}),...(sentWeights!==input.weights?{weights:input.weights}:{}),smcSwingPct:input.smcSwingPct};
 sentCompanies=input.companies;sentMembership=input.membership;sentWeights=input.weights;sentSwing=input.smcSwingPct;inflight={job,messageInput:input};onState({working:true});try{worker.postMessage(message);}catch(e){fail(String(e));}
 }
 function fail(error){if(disposed)return;inflight=null;disposed=true;onState({working:false,error});}
 return {update(next){input=next;pump();},receive(reply){if(disposed||!inflight||reply.job!==inflight.job)return;const snapshot=inflight.messageInput;inflight=null;if(reply.error){fail(reply.error);return;}if(reply.result&&input&&snapshot.companies===input.companies&&snapshot.membership===input.membership&&snapshot.weights===input.weights&&snapshot.smcSwingPct===input.smcSwingPct&&['VNINDEX',...Object.keys(input.companies)].every(k=>snapshot.feeds[k]===input.feeds[k]))onState({working:false,result:{...reply.result,records:reply.result.records.map(r=>({...r,feed:snapshot.feeds[r.symbol],bundle:snapshot.companies[r.symbol]})),processedMembership:snapshot.membership,processedWeights:snapshot.weights,processedSwingPct:snapshot.smcSwingPct},error:null});pump();},fail,dispose(){disposed=true;input=null;sentFeeds.clear();}};
}
