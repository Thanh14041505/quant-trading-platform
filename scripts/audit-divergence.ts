import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {spawnSync} from 'node:child_process';import {pathToFileURL} from 'node:url';import {performance} from 'node:perf_hooks';import {createHash} from 'node:crypto';
const root=process.cwd(),mode=process.argv[2];
if(mode==='--child'){
 const base=process.argv[3],load=(file:string)=>import(pathToFileURL(path.join(base,file)).href);
 const [{analyze,defaults},{prepareFrame,detectOscillatorDivergences},{matchesView},{runStrategySymbol,strategyDefaults},{closedDaily}]=await Promise.all([load('src/model.ts'),load('src/research.ts'),load('src/views.ts'),load('src/strategy-lab/backtest.ts'),load('src/money-flow/pack.ts')]);
 const original=JSON.parse(fs.readFileSync(path.join(root,'docs/entry-audit/provider-sample.json'),'utf8')),recent=JSON.parse(fs.readFileSync(path.join(root,'docs/signals/provider-bsr.json'),'utf8')),kdh=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/review-prices-2026-10-23.json'),'utf8'));
 const input={...original.feeds,...recent.feeds,KDH:kdh.feeds.KDH},feeds:any={};for(const [symbol,f]of Object.entries(input) as any){const candles=closedDaily(f.candles,f.fetchedAt);feeds[symbol]={...f,candles,sessionDate:new Date(candles.at(-1).time*1000).toISOString().slice(0,10)};}
 const settings={...defaults,minValue:1000,allowCountertrend:true},rows:any[]=[],start=performance.now();
 // Fixed after all included responses became available, before any later session.
 Date.now=()=>Date.parse('2026-10-26T23:59:59+07:00');
 for(const [symbol,f]of Object.entries(feeds) as any){if(symbol==='VNINDEX')continue;
  const a=analyze(symbol,f,feeds.VNINDEX,settings,false,false),p=prepareFrame(f.candles,'D',settings),raw:any={},strict:any={},rejected:any={};
  for(const [indicator,field]of [['RSI','rsi14'],['MACD','macd'],['MFI','mfi14'],['CMF','cmf20']]){
   const events=detectOscillatorDivergences(p.candles,p.features[field],indicator,'D',3,3,p.features),geometry=detectOscillatorDivergences(p.candles,p.features[field],indicator,'D',3,3,p.features,false);strict[indicator]=events.length;raw[indicator]=geometry.length;
  }
  const results=runStrategySymbol(symbol,f,feeds.VNINDEX,settings,{...strategyDefaults(settings),ids:['BASE_RSI','BASE_MACD','BASE_MFI','BASE_CMF','DIV_WATCH','DIV_RECLAIM'],stressCosts:false});
  rows.push({symbol,source:f.source,session:f.sessionDate,fetchedAt:f.fetchedAt,bars:f.candles.length,advanced:Object.fromEntries(['D','W','M'].map(tf=>[tf,matchesView(a,'bull'+tf)])),decision:a.decision,primary:a.primaryId,reason:a.reason,raw,strict,results:results.map((r:any)=>({id:r.id,setups:r.setupBars,triggers:r.triggerBars,fullClosed:r.full.metrics.trades,testClosed:r.test.metrics.trades,testWinRate:r.test.metrics.winRate,testMean:r.test.meanTradePct,testReturn:r.test.metrics.netReturnPct,testMAE:r.test.diagnostics?.meanMAE,testMFE:r.test.diagnostics?.meanMFE}))});
 }
 fs.writeFileSync(process.argv[4],JSON.stringify({version:JSON.parse(fs.readFileSync(path.join(base,'package.json'),'utf8')).version,settings,rows,ms:performance.now()-start},null,2));
}else{
 const zip=path.resolve(process.argv[2]??'../release132/TPlus-Lab-v1.32.0.zip');if(!fs.existsSync(zip))throw Error('Pass baseline v1.32.0 ZIP path.');
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'tplus-div-')),extract=spawnSync('python3',['-c',"import sys,zipfile;zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])",zip,temp],{encoding:'utf8'});if(extract.status)throw Error(extract.stderr);
 const old=path.join(temp,'tplus-lab');if(JSON.parse(fs.readFileSync(path.join(old,'package.json'),'utf8')).version!=='1.32.0')throw Error('Wrong baseline.');fs.symlinkSync(path.join(root,'node_modules'),path.join(old,'node_modules'),'dir');
 fs.mkdirSync('docs/divergence',{recursive:true});const reports:any={};
 for(const [name,base]of [['before',old],['after',root]]){const output=path.join(temp,name+'.json'),run=spawnSync(process.execPath,['--import','tsx',path.join(root,'scripts/audit-divergence.ts'),'--child',base,output],{cwd:root,encoding:'utf8',timeout:180000});if(run.status)throw Error(run.stderr||run.stdout);reports[name]=JSON.parse(fs.readFileSync(output,'utf8'));}
 const count=(r:any)=>({advanced:Object.fromEntries(['D','W','M'].map(tf=>[tf,r.rows.filter((x:any)=>x.advanced[tf]).length])),events:Object.fromEntries(['RSI','MACD','MFI','CMF'].map(id=>[id,r.rows.reduce((sum:number,x:any)=>sum+x.strict[id],0)])),fullClosed:r.rows.reduce((s:number,x:any)=>s+x.results.reduce((v:number,z:any)=>v+z.fullClosed,0),0),testClosed:r.rows.reduce((s:number,x:any)=>s+x.results.reduce((v:number,z:any)=>v+z.testClosed,0),0),ms:r.ms});
 const report={at:new Date().toISOString(),baselineSHA256:createHash('sha256').update(fs.readFileSync(zip)).digest('hex'),scope:'13 deliberately selected actual-provider symbols. Identical closed OHLCV prefixes, source availability, fees, signal stops, exits, universe and chronological split. No extra API requests. Not352 stocks or an unseen holdout.',before:reports.before,after:reports.after,summary:{before:count(reports.before),after:count(reports.after)},limitations:['Reduced event count is not evidence of improved win rate.','Signals across indicators/symbols can overlap; aggregate counts are not independent samples.','Historical current-universe and previously reviewed dates imply selection/survivorship bias.','Thresholds were predeclared, not retuned from this audit.','Old baseline lacks strict=false; raw/strict fields there both describe original detector.']};
 fs.writeFileSync('docs/divergence/actual-audit.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report.summary,null,2));
}
