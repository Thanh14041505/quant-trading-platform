// node --use-env-proxy --import tsx scripts/ro-thuc.mjs /thu-muc-rieng  (Node 24)
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {FULL_WATCHLIST} from '../src/quant/config';
import {loadOne} from '../server/market.mjs';
import {overviewMarket} from '../src/overview/market';
import {tradingIndustryMembership} from '../src/workspace/industries';
import {loadFinfo} from '../server/finfo.mjs';
import {verifiedQuotes} from '../src/overview/vault.mjs';
import {defaults} from '../src/model';
import {matrix} from '../src/edge/matrix.mjs';
const dir=process.argv[2];
if(!dir)throw Error('Cần thư mục riêng để ghi báo cáo');
mkdirSync(dir,{recursive:true});
const bars=Number(process.argv.find(x=>x.startsWith('--bars='))?.slice(7)??1200);
if(![400,800,1000,1200,2000,3000].includes(bars))throw Error('Số nến không hợp lệ');
const feeds={},failures={};
const codes=['VNINDEX',...FULL_WATCHLIST];
for(let i=0;i<codes.length;i+=3){
 await Promise.all(codes.slice(i,i+3).map(async s=>{
  const file=dir+'/'+s+'.json';
  try{
   const feed=process.argv.includes('--offline')?JSON.parse(readFileSync(file,'utf8')):await loadOne(s,bars);
   if(!process.argv.includes('--offline'))writeFileSync(file,JSON.stringify(feed));
   feeds[s]=feed;
  }catch(e){failures[s]=String(e);}
 }));
 if(i%15===0)console.error(i,Object.keys(failures).length);
 if(!process.argv.includes('--offline'))await new Promise(r=>setTimeout(r,450));
}
const cycle=process.argv.includes('--cycle');
const byPhase=cycle||process.argv.includes('--phase');
let groups={};
if(byPhase||process.argv.includes('--industry')||process.argv.includes('--radar')){
 const path=dir+'/industries.json';
 if(!process.argv.includes('--offline')){
  const catalog=await loadFinfo({action:'industries'});
  if(catalog.totalPages!==1)throw Error('Thiếu trang phân ngành');
  writeFileSync(path,JSON.stringify(catalog.data));
 }
 groups=tradingIndustryMembership(JSON.parse(readFileSync(path,'utf8'))).map;
}
const {quotes:matchedRows,benchmark:index,asOf}=overviewMarket(feeds,FULL_WATCHLIST,groups,false);
const {included:quotes,unverified}=verifiedQuotes(matchedRows,feeds);
if(!index.length)throw Error('Thiếu VNINDEX');
if(byPhase){
 const {phaseLeaders}=await import('../src/edge/phase-leaders.mjs');
 const result=phaseLeaders({index,quotes,settings:defaults});
 writeFileSync(dir+'/phase.json',JSON.stringify(result));
 if(cycle){
  const {cycleStudy}=await import('../src/edge/cycle.mjs');
  const {longWindows,baseline}=await import('../src/edge/cycle-watch.mjs');
  const {preview}=await import('../src/edge/radar.mjs');
  const input={index,quotes,settings:defaults};
  const plan=baseline(result,preview(input));
  if(!plan)throw Error('Không tạo được bản đối chiếu chu kỳ');
  writeFileSync(dir+'/cycle-'+asOf+'.json',JSON.stringify(plan));
  for(const h of longWindows){
   writeFileSync(dir+'/turns-'+h+'.json',JSON.stringify(cycleStudy(input,h)));
  }
 }
 console.log({asOf,current:result.current,since:result.since,unverified,failures});
 for(const [state,r] of Object.entries(result.horizons[10])){
  console.log(state,r.sectors.filter(s=>s.stats?.pass).slice(0,3).map(t=>t.name),r.stocks.filter(s=>s.stats?.pass).slice(0,5).map(t=>t.name));
 }
 if(Object.keys(failures).length)process.exitCode=1;
}else if(process.argv.includes('--radar')){
 const {radar}=await import('../src/edge/radar.mjs');
 const result=await radar({index,quotes,settings:defaults},({done})=>{if(done%20===0)console.error('Tín hiệu',done);});
 const {matches}=await import('../src/edge/radar-view.mjs');
 const {watchlist,currentFits}=await import('../src/edge/priorities.mjs');
 const {methods}=await import('../src/edge/radar-rules.mjs');
 const signals=matches(result,result.current,new Set(methods.map(m=>m.id)),'','','live');
 const {shortlist}=watchlist(signals,defaults,null);
 const describe=({stock,rows:[r]})=>({symbol:stock.symbol,id:r.id,n:r.s?.n,net:r.s?.net,peer:r.peer});
 if(!result.failed.length&&!Object.keys(failures).length)console.log({uuTienChuaCoScanner:shortlist.map(describe),phuHopDangBao:currentFits(signals,true).map(describe)});
 if(result.walk&&!Object.keys(failures).length){
  const {compareDays}=await import('../src/edge/adaptive.mjs');
  for(const method of ['original','top','adaptive'])console.log(method,compareDays(result.walk.days,method));
 }
 const excluded=FULL_WATCHLIST.filter(s=>!quotes.some(q=>q.symbol===s));
 writeFileSync(dir+'/radar.json',JSON.stringify({...result,unverified,excluded,failures}));
 console.log({asOf,current:result.current,processed:result.stocks.length,triggers:result.stocks.filter(p=>p.latest.ids.length).length,
  warnings:result.stocks.filter(p=>p.latest.warnings.length).length,excluded,failed:result.failed,short:result.short});
 if(result.failed.length)process.exitCode=1;
}else{
const result=await matrix({index,quotes,settings:defaults,demo:false,config:{entry:'OPEN',exit:'BASE',duration:10}},({done})=>{if(done%20===0)console.error('Ma trận',done);});
const excluded=FULL_WATCHLIST.filter(s=>!quotes.some(q=>q.symbol===s));
writeFileSync(dir+'/nganh.json',JSON.stringify(result.sectors));
const counts={};
const rows=result.people.flatMap(p=>p.rows.map(r=>{
 counts[r.role]=(counts[r.role]||0)+1;
 return [p.symbol,r.id,r.n,r.net,r.excess,r.role].join(',');
}));
const report={asOf,unverified,requested:FULL_WATCHLIST.length,byIndustry:quotes.filter(q=>q.industry).length,matched:quotes.length,excluded,failures,failed:result.failed,counts,folds:result.test.map(f=>f.summary)};
writeFileSync(dir+'/ket-qua.json',JSON.stringify(report,null,2));
writeFileSync(dir+'/ma-tran.csv',['Mã,Quy tắc,Số lệnh OOS,Ròng %,Hơn chỉ số %,Vai trò',...rows].join('\n'));
console.log(JSON.stringify(report));
}
