// Retrospective research on an explicitly supplied provider export.
// No reconstructed observations are persisted or presented as historical PIT.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {defaults,type Feed} from '../src/model';
import {studyPolicy} from '../src/decision/policy-study';
import {studyPolicySeries,type PolicyArchive} from '../src/decision/policy-series';
import {policySeriesCsv} from '../src/decision/policy-series-csv';
import {vnDateFromUnix} from '../src/quant/dates';
import {version} from '../package.json';
import {openPolicyCheckpoint,writeReportFile} from './study-policy-checkpoint';
const [path,dateList,...args]=process.argv.slice(2);
const usage='Usage: npm run study:policy -- <export.json> <dates> | <export.json> --range <from> <to> <VND> [--adjusted] [--output <prefix>] [--checkpoint <directory>]';
if(!path||!dateList)throw Error(usage);
const raw=readFileSync(path);
const settings={...defaults,bars:800 as const};
if(dateList==='--range'){
 const [from,to,capital,...flags]=args;
 let adjusted=false,outputPrefix:string|undefined,checkpointDir:string|undefined;
 if(!from||!to||!capital)throw Error(usage);
 for(let i=0;i<flags.length;i++){
  const flag=flags[i],value=flags[i+1];
  if(flag==='--adjusted'&&!adjusted)adjusted=true;
  else if(flag==='--output'&&!outputPrefix&&value&&!value.startsWith('--')){outputPrefix=value;i++;}
  else if(flag==='--checkpoint'&&!checkpointDir&&value&&!value.startsWith('--')){checkpointDir=value;i++;}
  else throw Error(usage);
 }
 const archive=JSON.parse(raw.toString('utf8')) as PolicyArchive;
 if(!archive?.feeds?.VNINDEX?.candles?.length)throw Error('Export requires feeds.VNINDEX and original OHLCV.');
 const codeSha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 const dirty=!!execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim();
 const sha256=createHash('sha256').update(raw).digest('hex');
 const range={from,to,capital:Number(capital),economics:adjusted?'ADJUSTED_RECONSTRUCTED' as const:'SIGNALS_ONLY' as const};
 const checkpoint=checkpointDir?openPolicyCheckpoint(checkpointDir,[sha256,range,settings]):undefined;
 if(checkpoint)process.stderr.write(`Checkpoint ${checkpoint.dir} · ${checkpoint.completed.size} completed sessions\n`);
 const result=studyPolicySeries({archive,settings,range},(done,total)=>{
  if(done===1||done===total||done%10===0)process.stderr.write(`Sessions ${done}/${total}\n`);
 },checkpoint);
 const manifest={...result.manifest,codeSha,dirty,version,node:process.version,input:{path,sha256}};
 const output=JSON.stringify({...result,manifest},null,2)+'\n';
 if(outputPrefix){
  writeReportFile(outputPrefix+'.json',output);
  writeReportFile(outputPrefix+'.csv',policySeriesCsv(result));
  process.stderr.write('Wrote '+outputPrefix+'.json and '+outputPrefix+'.csv\n');
 }else process.stdout.write(output);
}else {
 if(args.length)throw Error('Unexpected arguments after session list');
 const dates=[...new Set(dateList.split(','))].sort();
 if(dates.some(d=>!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d))throw Error('Invalid session date');
 const fixture=JSON.parse(raw.toString('utf8')).feeds as Record<string,Feed>;
 if(!fixture?.VNINDEX?.candles?.length)throw Error('Export requires feeds.VNINDEX and original OHLCV.');
 const reports=[],skipped=[];
 for(const date of dates){
  const clock=Date.parse(date+'T17:00:00+07:00');
  const feeds=Object.fromEntries(Object.entries(fixture).flatMap(([symbol,f])=>{
   const candles=f.candles.filter(b=>vnDateFromUnix(b.time)<=date).slice(-800);
   if(candles.length<250||vnDateFromUnix(candles.at(-1)!.time)!==date)return [];
   return [[symbol,{...f,candles,sessionDate:date,fetchedAt:clock,activity:undefined}]];
  }));
  if(!feeds.VNINDEX){skipped.push({date,reason:'Missing index prefix'});continue;}
  const scope=Object.keys(feeds).filter(s=>s!=='VNINDEX').sort();
  if(!scope.length){skipped.push({date,reason:'No eligible symbols'});continue;}
  reports.push(studyPolicy({feeds,scope,settings,clock,membership:{},participants:[],mode:'live'}));
 }
 const summary=Object.fromEntries((reports[0]?.variants??[]).map(v=>{
  const series=reports.flatMap(r=>r.variants.filter(x=>x.name===v.name));
  return [v.name,{days:series.length,noTicketDays:series.filter(s=>s.ready+s.probe===0).length,
   ready:series.reduce((n,s)=>n+s.ready,0),probe:series.reduce((n,s)=>n+s.probe,0)}];
 }));
 process.stdout.write(JSON.stringify({schema:1,version,kind:'RECONSTRUCTED_PRICE_PREFIX_RESEARCH',
  manifest:{path,sha256:createHash('sha256').update(raw).digest('hex'),dates,settings,originalSymbols:Object.keys(fixture).sort(),
  originalObservations:Object.fromEntries(Object.entries(fixture).map(([s,f])=>[s,{fetchedAt:f.fetchedAt,source:f.source,priceBasis:f.priceBasis??null,unit:f.unit??null}]))},
  limitations:['Cutoff clock is a simulation assumption, not actual historical retrieval time.','Membership/actors unavailable; survivorship and price-adjustment risk.','No historical account or fill simulation; no NAV, return, turnover or drawdown claim.'],
  summary,skipped,reports},null,2)+'\n');
}
