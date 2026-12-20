// Retrospective research on an explicitly supplied provider export.
// No reconstructed observations are persisted or presented as historical PIT.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {defaults,type Feed} from '../src/model';
import {studyPolicy} from '../src/decision/policy-study';
import {vnDateFromUnix} from '../src/quant/dates';
import {version} from '../package.json';
const [path,dateList]=process.argv.slice(2);
if(!path||!dateList)throw Error('Usage: npm run study:policy -- <provider-export.json> <YYYY-MM-DD,YYYY-MM-DD,...>');
const dates=[...new Set(dateList.split(','))].sort();
if(dates.some(d=>!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d))throw Error('Invalid session date');
const raw=readFileSync(path);
const fixture=JSON.parse(raw.toString('utf8')).feeds as Record<string,Feed>;
if(!fixture?.VNINDEX?.candles?.length)throw Error('Export requires feeds.VNINDEX and original OHLCV.');
const settings={...defaults,bars:800 as const};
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
