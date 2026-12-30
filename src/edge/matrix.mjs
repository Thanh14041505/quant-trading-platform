import {diagnostic,candidate} from './diagnosis.mjs';
import {cutsFor,account,evaluation} from './selection.mjs';
import {catalog,prepare,character,mean} from './signals.mjs';
import {horizons,simulator} from './replay.mjs';
import {regimeSeries} from '../overview/regime-lab';
import {fingerprint} from '../decision/snapshot';
import {vnDateFromUnix} from '../quant/dates';
import {readRecord,writeRecord} from '../hold/storage.mjs';

import {VERSION} from './fit-store.mjs';
const group=(rows,key)=>{
 const out=new Map();
 for(const r of rows){const k=key(r);if(!out.has(k))out.set(k,[]);out.get(k).push(r);}
 return out;
};
const avg=(a,k)=>mean(a.map(x=>x[k]));
const sum=a=>a.reduce((x,y)=>x+y,0);
const fresh=()=>({tape:[],signals:0,miss:0,pending:0,forward:horizons.map(()=>[]),chosen:[],base:[],late:[],today:false});
function distribution(rows){
 const returns=rows.map(t=>t.net),loss=-sum(returns.filter(x=>x<0));
 let wealth=1,peak=1,dd=0;
 for(const r of returns){wealth*=1+r/100;peak=Math.max(peak,wealth);dd=Math.min(dd,100*(wealth/peak-1));}
 return {n:rows.length,net:mean(returns),win:rows.length?100*returns.filter(x=>x>0).length/rows.length:null,
  pf:loss>0?sum(returns.filter(x=>x>0))/loss:null,dd:rows.length?dd:null,r:avg(rows,'r'),excess:avg(rows,'excess')};
}

// Ba đoạn nối tiếp. Loại lệnh còn mở tại ranh giới khỏi cả tập huấn luyện lẫn kiểm tra của đoạn.
export function validate(trades,length,trials){
 const cuts=cutsFor(length);
 const folds=cuts.slice(0,-1).map((start,i)=>{
  const fit=trades.filter(t=>t.end<start);
  const test=trades.filter(t=>t.start>=start&&t.end<cuts[i+1]);
  const values=fit.map(t=>t.net);
  return {start,train:mean(values),trainExcess:avg(fit,'excess'),trainHeavy:avg(fit,'heavy'),
   trainTrim:values.length>1?(sum(values)-Math.max(...values))/(values.length-1):null,size:fit.length,test};
 });
 const out=folds.flatMap(f=>f.test),s=distribution(out);
 const blocks=[...group(out,r=>Math.floor(r.start/20)).values()].map(a=>avg(a,'net'));
 // Biên dưới xấp xỉ trên cụm phiên. Phạt số phép thử toàn ma trận, không dùng để cấp vé.
 const m=mean(blocks),n=blocks.length;
 const se=n>1?Math.sqrt(sum(blocks.map(v=>(v-m)**2))/(n*(n-1))):null;
 const lower=n>=12?m-Math.sqrt(2*Math.log(Math.max(1,trials)/.05))*se:null;
 return {...s,lower,blocks:n,heavy:avg(out,'heavy'),recent:avg(out.slice(-10),'net'),
  trimmed:s.n>1?(sum(out.map(r=>r.net))-Math.max(...out.map(r=>r.net)))/(s.n-1):null,
  folds:folds.map(({test,...f})=>({...f,n:test.length,net:avg(test,'net')}))};
}

export function role(t){
 if(t.n<8||t.blocks<4)return 'Thiếu mẫu';
 if(t.net<=0||t.excess<=0)return 'Loại';
 if(t.n<20||t.trimmed<=0||t.heavy<=0||!(t.late>0)||t.recent<=0||t.adjusted<=0||
   t.folds.filter(f=>f.size>=8&&f.train>0&&f.n>=3&&f.net>0).length<2)return 'Tham khảo';
 return t.n>=30&&t.lower>0?'Chính (thử nghiệm)':'Bổ trợ';
}

function compare(rows){
 const industries=group(rows,r=>r.industry);
 const sectorRows=[];
 for(const [industry,people] of industries){
  const byId=group(people.flatMap(p=>p.rows),r=>r.id);
  for(const [id,items] of byId){
   const n=sum(items.map(r=>r.n)),total=sum(items.map(r=>r.n*r.net));
   const count=items.filter(r=>r.n>0).length;
   if(industry&&count)sectorRows.push({industry,id,count,n,net:total/n,breadth:100*items.filter(r=>r.net>0).length/count});
   for(const t of items){
    const others=n-t.n;
    t.peers=industry?count-Number(t.n>0):0;
    t.peer=t.peers>=2&&others>0?(total-t.n*t.net)/others:null;
    t.adjusted=t.n?(t.n*t.net+30*(t.peer??0))/(t.n+30):null;
    t.role=role(t);
   }
  }
 }
 return sectorRows;
}

function peerChanges(parts,q,index){
 const peers=parts.filter(r=>q.industry&&r.industry===q.industry&&r.symbol!==q.symbol&&r.sessions.length>=61);
 if(peers.length<2)return null;
 return Array.from({length:60},(_,i)=>mean(peers.map(r=>r.sessions.at(i-60).close/r.sessions.at(i-61).close-1)));
}

export function analyse(parts,index,settings,regimes,config,trials,peers){
 const all=new Map(catalog.map(r=>[r.id,fresh()]));
 const scannerTape=[],cuts=cutsFor(index.length);
 const probe=diagnostic(cuts,settings);
 let profile={},sample=0;
 for(const q of parts){
  if(q.sessions.length<61)continue;
  const data=prepare(q,index,settings),{a,off}=data;
  const sim=simulator(data,index,q.symbol,settings);
  if(off+a.length===index.length&&q.active?.at(-1)!==false)profile=character(data,index,peers);
  for(let i=60;i<a.length;i++){
   if(config.restricted&&!q.allowed?.[i]||!regimes[i+off]||config.regime&&regimes[i+off]!==config.regime||q.active?.[i]===false||!(a[i].volume>0))continue;
   sample++;
   const fires=data.triggers(i);
   probe.visit(data,index,i,fires,sim);
   if(!fires.length&&!config.restricted)continue;
   const forward=sim.forward(i);
   const cases=[['chosen',config.entry,config.exit,config.duration],['base','OPEN','BASE',10],['late','LATE',config.exit,config.duration]];
   const results=cases.map(([,entry,mode,duration])=>sim.trade(i,entry,mode,duration));
   const test=results[0].state==='done'?results[0]:{...results[0],start:i+off};
   if(config.restricted)scannerTape.push(test);
   for(const id of fires){
    const acc=all.get(id);acc.signals++;acc.tape.push(test);
    if(i+off===index.length-1){acc.today=true;acc.plan=sim.plan(i,config.entry,config.exit);}
    forward.forEach((t,j)=>{if(t)acc.forward[j].push(t);});
    for(const [k,[name]] of cases.entries()){
     const result=results[k],list=acc[name];
     if(list.at(-1)?.end>=i+off||acc[name+'Open'])continue;
     if(result.state==='done')list.push(result);
     else{
      if(result.state==='pending')acc[name+'Open']=true;
      if(name==='chosen')acc[result.state]++;
     }
    }
   }
  }
 }
 const rows=[...all].map(([id,v])=>{
  const {chosen,signals,miss,pending,plan,today}=v;
  const validation=validate(chosen,index.length,trials);
  validation.folds.forEach((f,j)=>{f.account=account(v.tape,f.start,cuts[j+1],settings,config);});
  return {id,signals,miss,pending,plan,today,full:distribution(chosen),base:distribution(v.base),
   ...validation,late:validate(v.late,index.length,trials).net,
   forward:v.forward.map((r,i)=>({h:horizons[i],n:r.length,net:avg(r,'net'),excess:avg(r,'excess')})),
   mae:avg(chosen,'mae'),mfe:avg(chosen,'mfe'),real:avg(chosen,'real'),breach:avg(chosen,'breach'),
   reasons:Object.fromEntries([...group(chosen,r=>r.reason)].map(([k,v])=>[k,v.length]))};
 });
 const scanner=cuts.slice(0,3).map((start,i)=>account(scannerTape,start,cuts[i+1],settings,config));
 return {diagnosis:probe.summary(),scanner,symbol:parts[0].symbol,industry:parts[0].industry,sample,profile,rows};
}

// Bộ nhớ đệm theo mã, bao gồm cả lịch, chế độ, cấu hình và ngành. Chỉ dùng lại khi khớp đầu vào.
export async function matrix({quotes,index,settings,config,demo},progress=()=>{}){
 const regimes=regimeSeries(index,quotes);
 const selected=config.industry?quotes.filter(q=>q.industry===config.industry):quotes;
 const groups=group(selected,q=>q.symbol),trials=catalog.length*groups.size*6;
 const stamp=fingerprint([VERSION,index,settings,regimes,config,demo,trials]);
 const people=[],failed=[];
 let reused=0;
 for(const [symbol,parts] of groups){
  const key='fit:'+VERSION+':'+symbol;
  try{
   const peers=peerChanges(selected,parts[0],index);
   const hash=fingerprint([stamp,parts,peers]),prior=await readRecord(key);
   const result=prior?.hash===hash?prior.data:analyse(parts,index,settings,regimes,config,trials,peers);
   if(prior?.hash!==hash)await writeRecord(key,{hash,data:result},{memoryFallback:false});
   else reused++;
   people.push(result);
  }catch(error){failed.push(symbol+' · '+String(error));}
  progress({done:people.length+failed.length,total:groups.size,reused});
 }
 const sectors=compare(people);
 for(const p of people)p.candidate=candidate(p,config,regimes.at(-1));
 const test=failed.length||index.length<210?[]:evaluation(people,index,config.restricted);
 return {test,capital:settings.capital,version:VERSION,config,day:vnDateFromUnix(index.at(-1).time),current:regimes.at(-1),people,sectors,failed,trials};
}
