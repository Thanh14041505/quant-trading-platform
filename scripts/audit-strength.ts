import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
const root=process.cwd(),sample=JSON.parse(fs.readFileSync('docs/entry-audit/provider-sample.json','utf8')),extra=JSON.parse(fs.readFileSync('tests/fixtures/review-prices-2026-10-23.json','utf8'));
const feeds={...sample.feeds,KDH:extra.feeds.KDH},clock=Date.parse('2026-10-27T18:00:00+07:00');
if(process.argv[2]==='--child'){
 const {analyze,defaults}=await import(pathToFileURL(path.join(process.argv[3],'src/model.ts')).href);
 const rows=[];Date.now=()=>clock;
 for(const [symbol,f]of Object.entries(feeds) as any){if(symbol==='VNINDEX')continue;
  const a=analyze(symbol,f,feeds.VNINDEX,defaults,false,false,clock);
  rows.push({symbol,source:f.source,session:f.sessionDate,fetchedAt:f.fetchedAt,decision:a.decision,primary:a.primaryId,score:a.score,strength:a.strength??null,
   ticket:a.ticket,playbooks:a.playbooks.map((p:any)=>({id:p.id,score:p.score,decision:p.decision,ticket:p.ticket}))});
 }
 fs.writeFileSync(process.argv[4],JSON.stringify(rows));
}else{
 const zip=path.resolve(process.argv[2]??'../release135/TPlus-Lab-v1.35.0.zip');
 if(!fs.existsSync(zip))throw Error('Pass baseline v1.35 ZIP.');
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'strength-136-'));
 try{
  const ex=spawnSync('python3',['-c','import sys,zipfile;zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])',zip,temp],{encoding:'utf8'});
  if(ex.status)throw Error(ex.stderr);
  const old=path.join(temp,'tplus-lab');if(JSON.parse(fs.readFileSync(path.join(old,'package.json'),'utf8')).version!=='1.35.0')throw Error('Wrong baseline version.');
  fs.symlinkSync(path.join(root,'node_modules'),path.join(old,'node_modules'),'dir');
  const versions:Record<string,any[]>={};
  for(const [name,folder]of [['before',old],['after',root]]){
   const out=path.join(temp,name+'.json'),r=spawnSync(process.execPath,['--import','tsx',path.join(root,'scripts/audit-strength.ts'),'--child',folder,out],{cwd:root,encoding:'utf8',timeout:120000});
   if(r.status)throw Error(r.stderr);versions[name]=JSON.parse(fs.readFileSync(out,'utf8'));
  }
  const [{strengthScore},{computeFeatures},{closedDaily}]=await Promise.all([import('../src/strength'),import('../src/quant/indicators'),import('../src/money-flow/pack')]);
  const symbols=Object.keys(feeds).filter(s=>s!=='VNINDEX'),cache=new Map(symbols.map(s=>[s,computeFeatures(feeds[s].candles)]));
  const start=performance.now();for(let k=0;k<400;k++){const s=symbols[k%symbols.length],f=feeds[s];strengthScore(f.candles,feeds.VNINDEX.candles,{stockAt:f.fetchedAt,benchmarkAt:feeds.VNINDEX.fetchedAt,features:cache.get(s)});}
  const scoreOnlyMs=performance.now()-start;
  const signature=(r:any)=>JSON.stringify({decision:r.decision,primary:r.primary,ticket:r.ticket,playbooks:r.playbooks});
  const changes=versions.after.filter((r,i)=>signature(r)!==signature(versions.before[i]));
  const scores=versions.after.map(r=>r.strength.score).filter((s):s is number=>s!=null);
  const summary={sample:versions.after.length,old100:versions.before.filter(r=>r.score===100).length,new100:scores.filter(s=>s===100).length,new85:scores.filter(s=>s>=85).length,new70:scores.filter(s=>s>=70).length,missing:versions.after.length-scores.length,min:Math.min(...scores),max:Math.max(...scores),median:[...scores].sort((a,b)=>a-b)[Math.floor(scores.length/2)],executionChanges:changes.length,scoreOnly400Ms:scoreOnlyMs};
  // Fixed historical diagnostic dates; NOT used to tune the score.
  const dates=['2026-08-31','2026-09-15','2026-09-30','2026-10-09'];
  const historical=dates.map(date=>{
   const now=Date.parse(date+'T18:00:00+07:00'),prefix=(f:any)=>closedDaily(f.candles,f.fetchedAt).filter(b=>new Date((b.time+25200)*1000).toISOString().slice(0,10)<=date),bm=prefix(feeds.VNINDEX);
   const rows=symbols.map(symbol=>{
    const full=closedDaily(feeds[symbol].candles,feeds[symbol].fetchedAt),c=prefix(feeds[symbol]),s=strengthScore(c,bm,{stockAt:now,benchmarkAt:now}),j=full.findIndex(b=>b.time>(c.at(-1)?.time??Infinity));
    const w=j>=0?full.slice(j,j+10):[],entry=w[0]?.open;
    // Same fixed 10-session outcome and settings costs for all candidates.
    const ret=w.length===10&&entry>0?(w.at(-1)!.close*(1-.001)*(1-.0015-.001)/(entry*(1+.001)*(1+.0015))-1)*100:null;
    return {symbol,score:s.score,return10NetPct:ret};
   }).filter(r=>r.score!=null&&r.return10NetPct!=null).sort((a,b)=>b.score!-a.score!||a.symbol.localeCompare(b.symbol));
   const k=Math.floor(rows.length/3),mean=(a:typeof rows)=>a.length?a.reduce((s,r)=>s+r.return10NetPct!,0)/a.length:null;
   return {date,n:rows.length,topThirdMean10NetPct:mean(rows.slice(0,k)),bottomThirdMean10NetPct:mean(rows.slice(-k)),rows};
  });
  const report={version:'1.36.0',at:new Date().toISOString(),baselineSHA256:createHash('sha256').update(fs.readFileSync(zip)).digest('hex'),data:'13 previously selected frozen real-provider histories, original fetchedAt; NOT live 27/10 screenshot quotes. No new API calls.',summary,executionChanges:changes,versions,historical,
   limits:['Selected current universe/history has selection and survivorship bias; these are not an untouched holdout.','Four predeclared historical cohorts overlap by symbols and may overlap by outcomes; too small to validate predictive edge. Thresholds were not tuned from results.','Historical diagnostic is a 10-session fixed-horizon event study, not a full trade simulation or executable portfolio.','400-score benchmark repeats the same13 real histories with reused features to measure computation only, not a400-stock empirical sample.','No browser visual QA in this environment; responsive CSS/build and source checks only.']};
  fs.mkdirSync('docs/strength',{recursive:true});fs.writeFileSync('docs/strength/actual-audit.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify({summary,historical:historical.map(({rows,...r})=>r)},null,2));
  if(changes.length)process.exitCode=1;
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
