import {buildHold} from './engine.mjs';
let feeds={},companies={},membership={},weights,smcSwingPct;
self.onmessage=e=>{const m=e.data;try{for(const k of m.remove)delete feeds[k];Object.assign(feeds,m.delta);if(m.companies)companies=m.companies;if(m.membership)membership=m.membership;if(m.weights)weights=m.weights;smcSwingPct=m.smcSwingPct;
 if(!m.analyze){self.postMessage({job:m.job});return;}
 const r=buildHold(companies,feeds,membership,weights,{smcSwingPct});const records=r.records.map(({feed,bundle,...row})=>row),sectors=r.sectors.map(({members,...s})=>({...s,members:members.map(r=>r.symbol)}));
 self.postMessage({job:m.job,result:{records,sectors}});
 }catch(e){self.postMessage({job:m.job,error:e instanceof Error?e.message:String(e)});}};
