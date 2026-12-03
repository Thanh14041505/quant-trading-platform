import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {spawnSync} from 'node:child_process';import {pathToFileURL} from 'node:url';import {performance} from 'node:perf_hooks';import {createHash} from 'node:crypto';
const root=process.cwd(),saved=JSON.parse(fs.readFileSync('docs/entry-audit/provider-sample.json','utf8')),extra=JSON.parse(fs.readFileSync('tests/fixtures/review-prices-2026-10-23.json','utf8')),feeds={...saved.feeds,KDH:extra.feeds.KDH},symbols=Object.keys(feeds).filter(s=>s!=='VNINDEX'),clock=Date.parse('2026-10-27T18:00:00+07:00');
if(process.argv[2]==='--child'){
 const {analyze,defaults}=await import(pathToFileURL(path.join(process.argv[3],'src/model.ts')).href);Date.now=()=>clock;
 const rows=symbols.map(symbol=>{const a=analyze(symbol,feeds[symbol],feeds.VNINDEX,defaults,false,false,clock);return {symbol,score:a.score,strength:a.strength,decision:a.decision,primary:a.primaryId,ticket:a.ticket,playbooks:a.playbooks.map((p:any)=>({id:p.id,score:p.score,decision:p.decision,ticket:p.ticket}))};});fs.writeFileSync(process.argv[4],JSON.stringify(rows));
}else{
 const zip=path.resolve(process.argv.find(a=>a.endsWith('.zip'))??'../release136/TPlus-Lab-v1.36.0.zip'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'events137-'));
 try{
  const unzip=spawnSync('python3',['-c','import sys,zipfile;zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])',zip,temp],{encoding:'utf8'});if(unzip.status)throw Error(unzip.stderr);
  const old=path.join(temp,'tplus-lab');if(JSON.parse(fs.readFileSync(path.join(old,'package.json'),'utf8')).version!=='1.36.0')throw Error('Need baseline1.36.0');fs.symlinkSync(path.join(root,'node_modules'),path.join(old,'node_modules'),'dir');
  const compared:Record<string,any[]>={};for(const [name,folder]of [['before',old],['after',root]]){const file=path.join(temp,name+'.json'),r=spawnSync(process.execPath,['--import','tsx',path.join(root,'scripts/audit-signal-events.ts'),'--child',folder,file],{cwd:root,encoding:'utf8',timeout:120000});if(r.status)throw Error(r.stderr);compared[name]=JSON.parse(fs.readFileSync(file,'utf8'));}
  const [{buildSignalEvents},{defaults},{closedDaily},{SIGNAL_RECIPES}]=await Promise.all([import('../src/signal-events/engine'),import('../src/model'),import('../src/money-flow/pack'),import('../src/signal-events/quality')]);
  const packs=symbols.map(s=>buildSignalEvents(s,feeds[s],feeds.VNINDEX,defaults)),events=packs.flatMap(p=>p.events),executionChanges=compared.after.filter((r,i)=>JSON.stringify(r)!==JSON.stringify(compared.before[i]));
  const historical:any[]=[];
  for(const date of ['2026-09-15','2026-09-30']){
   const at=Date.parse(date+'T18:00:00+07:00'),prefix=(f:any)=>{const candles=closedDaily(f.candles,f.fetchedAt).filter(b=>new Date((b.time+25200)*1000).toISOString().slice(0,10)<=date);return {...f,candles,fetchedAt:at,sessionDate:new Date((candles.at(-1)!.time+25200)*1000).toISOString().slice(0,10)};},bm=prefix(feeds.VNINDEX),rows:any[]=[];
   for(const symbol of symbols){const f=prefix(feeds[symbol]),p=buildSignalEvents(symbol,f,bm,defaults),full=closedDaily(feeds[symbol].candles,feeds[symbol].fetchedAt);
    for(const e of p.events.filter(e=>e.origin==='SMART'&&e.stage==='TRIGGER'&&e.eligibleAtConfirmation&&e.quality.score!=null)){
     const j=full.findIndex(b=>new Date((b.time+25200)*1000).toISOString().slice(0,10)>e.confirmedDate),w=j>=0?full.slice(j,j+10):[];
     const ret=w.length===10?(w.at(-1)!.close*(1-.001)*(1-.0015-.001)/(w[0].open*(1+.001)*(1+.0015))-1)*100:null;
     rows.push({symbol,id:e.ruleId,frame:e.frame,date:e.confirmedDate,quality:e.quality.score,return10NetPct:ret});
    }
   }historical.push({date,rows});
  }
  const groups=new Map<string,any[]>();for(const cohort of historical)for(const row of cohort.rows){if(row.return10NetPct==null)continue;const key=row.id+':'+row.frame;groups.set(key,[...(groups.get(key)??[]),row]);}
  const comparisons=[...groups].map(([rule,rows])=>{
   // One latest event per symbol; no duplicate rows turned into independent samples.
   const unique=[...new Map(rows.sort((a,b)=>a.date.localeCompare(b.date)).map(r=>[r.symbol,r])).values()].sort((a,b)=>b.quality-a.quality||a.symbol.localeCompare(b.symbol));
   const enough=unique.length>=4,k=Math.floor(unique.length/2),mean=(r:any[])=>r.length?r.reduce((s,r)=>s+r.return10NetPct,0)/r.length:null;
   return {rule,n:unique.length,topMean:enough?mean(unique.slice(0,k)):null,bottomMean:enough?mean(unique.slice(-k)):null,insufficient:!enough};
  });
  const iterations=process.argv.includes('--stress400')?400:0,start=performance.now();let processed=0;
  for(let k=0;k<iterations;k++){const s=symbols[k%symbols.length];buildSignalEvents(s,feeds[s],feeds.VNINDEX,defaults);processed++;if(processed%40===0)console.log(`Stress compute ${processed}/400 · ${((performance.now()-start)/1000).toFixed(1)}s`);}
  const benchmark=iterations?{iterations,ms:performance.now()-start,description:'400 computations cycling13 frozen real-provider histories; not400 unique stocks, no API, no browser/network time.'}:null;
  const summary={symbols:packs.length,events:events.length,byOrigin:Object.fromEntries(['SMART','ADVANCED'].map(k=>[k,events.filter(e=>e.origin===k).length])),byStage:Object.fromEntries(['TRIGGER','PREPARE','RISK','CONTEXT'].map(k=>[k,events.filter(e=>e.stage===k).length])),sameExecutionAndStockScores:executionChanges.length===0,scanChanges:executionChanges.length,uniqueIds:new Set(events.map(e=>e.id)).size,meanSymbolMs:packs.reduce((s,p)=>s+p.ms,0)/packs.length,maxSymbolMs:Math.max(...packs.map(p=>p.ms)),bytes:Buffer.byteLength(JSON.stringify(packs)),maturedResearchRows:historical.flatMap(c=>c.rows).filter(r=>r.return10NetPct!=null).length};
  const report={version:'1.37.0',at:new Date().toISOString(),data:'13 previously selected frozen real-provider histories. Source/fetchedAt kept; no new API; not live27/10 quotes.',baselineSHA256:createHash('sha256').update(fs.readFileSync(zip)).digest('hex'),summary,benchmark,recipes:SIGNAL_RECIPES,packs,historical,comparisons,executionChanges,
   limits:['No untouched holdout; selected universe and adjusted history have selection/survivorship bias.','Historical cohort dates and weights were fixed before this diagnostic, not tuned to returns.','10-session fixed-horizon event study has costs but not stop fills, portfolio/settlement/capital execution; not backtest win rate.','Even4 distinct stocks is far too small to validate quality score; many groups have insufficient samples.','Different event rules have different meaning; score is not globally comparable or a probability.','Only source/SSR/worker/build checks; no real Chrome visual/cancel interaction QA.']};
  fs.mkdirSync('docs/signal-events',{recursive:true});fs.writeFileSync('docs/signal-events/actual-audit.json',JSON.stringify(report,null,2));console.log(JSON.stringify({summary,benchmark,comparisons},null,2));if(executionChanges.length)process.exitCode=1;
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
