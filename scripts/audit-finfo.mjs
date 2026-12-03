// Explicit, bounded live audit. No SDK, proxy, authentication tricks or /latest route.
import {writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
process.env.FINFO_CACHE_DIR ||= fileURLToPath(new URL('../.cache/finfo',import.meta.url));
const {loadFinfo}=await import('../server/finfo.mjs');
const {METRICS,CORE_LATEST,today}=await import('../src/hold/catalog.mjs');
const symbols=(process.argv.find(s=>s.startsWith('--symbols='))?.slice(10)||'FPT,HPG,MBB,VCB,SSI').split(',');
const output=process.argv.find(s=>s.startsWith('--out='))?.slice(6)||join(tmpdir(),'finfo-capture.json');
const audit={capturedAt:new Date().toISOString(),symbols,responses:[],errors:[]};
async function get(input){try{const r=await loadFinfo(input);audit.responses.push({input,...r});console.log(JSON.stringify({input,rows:r.data.length,total:r.totalElements,pages:r.totalPages,cached:r.cached}));return r;}catch(e){audit.errors.push({input,error:e.message,status:e.status});console.log(JSON.stringify({input,error:e.message}));if([429,401,403].includes(e.status))throw e;return null;}}
try{
 for(const metric of [...CORE_LATEST,'eps','roe','roa'])await get({action:'ratios',symbols:symbols.join(','),metric});
 await get({action:'quote',symbols:symbols.join(',')});await get({action:'profiles',symbols:symbols.join(',')});
 await get({action:'industries'});
 for(const symbol of symbols){const seed=audit.responses.find(r=>r.input.metric==='roe')?.data.find(r=>r.code===symbol);if(seed)await get({action:'ratios',symbols:symbol,date:seed.reportDate});}
 await get({action:'statements',symbols:'FPT'});await get({action:'models',modelType:'1'});await get({action:'models',modelType:'103'});
 if(process.argv.includes('--history'))for(const metric of ['pe','pb','eps','roe']){for(let page=1;page<=(['pe','pb'].includes(metric)?4:1);page++){const r=await get({action:'ratios',symbols:'FPT',metric,page:String(page)});if(!r||r.complete)break;}}
}catch(e){console.log('Stopped:',e.message);}finally{await writeFile(output,JSON.stringify(audit,null,2));console.log('Saved live audit:',output);}
