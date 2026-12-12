import {buildHold} from './engine.mjs';

const feeds={},companies={};
let membership={},weights;
self.onmessage=e=>{
 const m=e.data;
 try{
  for(const k of m.remove)delete feeds[k];
  for(const k of m.removeCompanies)delete companies[k];
  Object.assign(feeds,m.delta);
  Object.assign(companies,m.companyDelta);
  if(m.membership)membership=m.membership;
  if(m.weights)weights=m.weights;
  if(!m.analyze){self.postMessage({job:m.job});return;}
  // Preserve watchlist order across out-of-order batch completions.
  const ordered=Object.fromEntries(m.order.map(s=>[s,companies[s]]));
  const r=buildHold(ordered,feeds,membership,weights,{smcSwingPct:m.smcSwingPct});
  const records=r.records.map(({feed,bundle,...row})=>row);
  const sectors=r.sectors.map(({members,...s})=>({...s,members:members.map(r=>r.symbol)}));
  self.postMessage({job:m.job,result:{records,sectors}});
 }catch(e){self.postMessage({job:m.job,error:e instanceof Error?e.message:String(e)});}
};
