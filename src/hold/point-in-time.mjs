import {isIsoDay} from './catalog.mjs';
import {updateRecord,readRecord} from './storage.mjs';

// Archive the actual observation, not the assumed 60-day publication lag. A
// retrospective provider response cannot establish what values were known then.
export function fiscalObservation(bundle,observedAt=Date.now()){
 if(!Number.isFinite(observedAt)||observedAt<=0||!bundle?.symbol)return null;
 const fields=[];
 const packets=[...(bundle.provenance?.quarter??[]),...Object.values(bundle.provenance?.daily??{}).flat()];
 const seen=new Set();
 for(const packet of packets){
  if(!Number.isFinite(packet?.fetchedAt)||packet.fetchedAt<=0||packet.fetchedAt>observedAt)continue;
  for(const row of packet.usedRows??[]){
   if(row.code!==bundle.symbol||!isIsoDay(row.reportDate)||!row.ratioCode||!Number.isFinite(row.value))continue;
   const key=JSON.stringify([row.reportDate,row.ratioCode,row.value,row.publicationDate??null,packet.source,packet.fetchedAt]);
   if(seen.has(key))continue;seen.add(key);
   fields.push({period:row.reportDate,metric:row.ratioCode,value:row.value,publishedOn:isIsoDay(row.publicationDate)&&row.publicationDate>=row.reportDate?row.publicationDate:null,
    fetchedAt:packet.fetchedAt,source:packet.source??null});
  }
 }
 if(!fields.length)return null;
 return {schema:1,symbol:bundle.symbol,observedAt,fields};
}

// Latest actual observed revision at/before cutoff. Do not fall back to a stale
// value when the newest known revision has conflicts or lacks publication.
export function strictFinancialAt(observations,cutoff){
 if(!Number.isFinite(cutoff))return null;
 const latest=observations.filter(r=>r?.schema===1&&Number.isFinite(r.observedAt)&&r.observedAt<=cutoff)
  .sort((a,b)=>b.observedAt-a.observedAt)[0];
 if(!latest)return null;
 const groups=new Map();
 for(const field of latest.fields){
  const key=field.period+'/'+field.metric;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(field);
 }
 const fields=[],excluded=[];
 for(const [key,rows] of groups){
  if(rows.some(r=>!isIsoDay(r.publishedOn)||r.publishedOn<r.period||Date.parse(r.publishedOn+'T00:00:00+07:00')>cutoff||
   !Number.isFinite(r.fetchedAt)||r.fetchedAt>cutoff)||new Set(rows.map(r=>r.value)).size!==1){
    excluded.push({key,reason:'Thiếu thời điểm công bố / xung đột revision'});continue;
  }
  const chosen=rows.reduce((a,b)=>a.fetchedAt>b.fetchedAt?a:b);
  fields.push({...chosen,availableAt:latest.observedAt});
 }
 return {symbol:latest.symbol,observedAt:latest.observedAt,fields,excluded};
}

// Browser transaction preserves every distinct observed revision across tabs.
// No automatic PIT flag on the legacy company snapshot; legacy screens keep
// the existing screening assumptions and display a separate strict count.
export async function archiveFiscal(bundle,observedAt=Date.now()){
 const observation=fiscalObservation(bundle,observedAt);
 if(!observation||typeof indexedDB==='undefined')return false;
 await updateRecord('fiscal-observations:'+bundle.symbol,old=>{
  const prior=Array.isArray(old)?old:[];
  if(prior.some(r=>JSON.stringify(r.fields)===JSON.stringify(observation.fields)))return prior;
  return [...prior,observation];
 });
 return true;
}
export async function readStrictFinancial(symbol,cutoff){
 return strictFinancialAt(await readRecord('fiscal-observations:'+symbol)??[],cutoff);
}
