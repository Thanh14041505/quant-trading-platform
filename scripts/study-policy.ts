// Retrospective research on an explicitly supplied provider export.
// No reconstructed observations are persisted or presented as historical PIT.
import {readFileSync,renameSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {defaults,type Feed} from '../src/model';
import {studyPolicy} from '../src/decision/policy-study';
import {studyPolicySeries,type PolicyArchive} from '../src/decision/policy-series';
import {policySeriesCsv} from '../src/decision/policy-series-csv';
import {vnDateFromUnix} from '../src/quant/dates';
import {version} from '../package.json';
const [path,dateList,...args]=process.argv.slice(2);
if(!path||!dateList)throw Error('Usage: npm run study:policy -- <export.json> <dates> | <export.json> --range <from> <to> <VND> [--adjusted] [--output <prefix>]');
const raw=readFileSync(path);
const settings={...defaults,bars:800 as const};
if(dateList==='--range'){
 const [from,to,capital,...flags]=args;
 const adjusted=flags.includes('--adjusted');
 const options=flags.filter(f=>f!=='--adjusted');
 if(!from||!to||!capital||flags.filter(f=>f==='--adjusted').length>1||
    (options.length!==0&&(options.length!==2||options[0]!=='--output'||!options[1])))
  throw Error('Usage: npm run study:policy -- <export.json> --range <from> <to> <VND> [--adjusted] [--output <prefix>]');
 const archive=JSON.parse(raw.toString('utf8')) as PolicyArchive;
 if(!archive?.feeds?.VNINDEX?.candles?.length)throw Error('Export requires feeds.VNINDEX and original OHLCV.');
 const codeSha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 const dirty=!!execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim();
 const result=studyPolicySeries({archive,settings,range:{from,to,capital:Number(capital),
  economics:adjusted?'ADJUSTED_RECONSTRUCTED':'SIGNALS_ONLY'}},(done,total)=>{
  if(done===1||done===total||done%10===0)process.stderr.write(`Sessions ${done}/${total}\n`);
 });
 const manifest={...result.manifest,codeSha,dirty,version,node:process.version,input:{path,sha256:createHash('sha256').update(raw).digest('hex')}};
 const output=JSON.stringify({...result,manifest},null,2)+'\n';
 if(options.length){
  const prefix=options[1];
  for(const [ext,contents] of [['json',output],['csv',policySeriesCsv(result)]]){
   const file=prefix+'.'+ext,temp=file+'.'+process.pid+'.tmp';
   writeFileSync(temp,contents,{flag:'wx'});
   renameSync(temp,file);
  }
  process.stderr.write('Wrote '+prefix+'.json and '+prefix+'.csv\n');
 }else process.stdout.write(output);
 process.exitCode=0;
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
