import {regimeSeries,REGIMES} from '../overview/regime-lab';
import {vnDateFromUnix} from '../quant/dates';
import {prepare,mean} from './signals.mjs';
import {audit,pairedExits} from './regime-audit.mjs';
import {simulator} from './replay.mjs';
import {cutsFor} from './selection.mjs';
import {sectorContext,radarRules} from './radar-rules.mjs';

const regimes=Object.keys(REGIMES);
const avg=(rows,key)=>mean(rows.map(t=>t[key]));
// Mỗi quy tắc chỉ có một vị thế. Hai cách thoát luôn chung điểm vào.
export function replayTicker(q,index,settings,states,context){
 const data=prepare(q,index,settings),{a,off}=data,read=radarRules(data,q.industry,context);
 const sim=simulator(data,index,q.symbol,settings),tape=new Map(),until=new Map();
 const cuts=cutsFor(index.length);
 let latest={ids:[],warnings:[]};
 for(let i=60;i<a.length;i++){
  const start=i+off,state=states[start];
  if(!state||!a[i].volume)continue;
  const fold=cuts.findIndex(c=>start<c);
  // Chừa 10 phiên sau khi vào. Tín hiệu cuối kỳ vẫn hiện riêng, chưa tính vào mẫu.
  if(start===index.length-1){
   latest={...read(i),plan:sim.plan(i,'OPEN','HALF'),atr:data.f.atr14[i]};
   break;
  }
  if(start+11>=cuts[fold])continue;
  const ids=read(i).ids.filter(id=>!(until.get(id)>=start));
  if(!ids.length)continue;
  const trade=sim.trade(i),half=sim.trade(i,'OPEN','HALF',10);
  if(trade.state==='miss'||half.state==='miss')continue;
  const end=Math.max(trade.end??Infinity,half.end??Infinity);
  for(const id of ids)until.set(id,end);
  if(end>=cuts[fold])continue;
  const {net,excess,heavy,breach,r}=trade;
  const pair=fold>0&&start+21<cuts[fold]?pairedExits(sim,i,cuts[fold]):null;
  const t={fold,net,excess,heavy,breach,r,half:half.net,block:Math.floor(start/20),day:vnDateFromUnix(a[i].time),pair};
  for(const id of ids){
   const key=state+'|'+id;
   if(!tape.has(key))tape.set(key,[]);
   tape.get(key).push(t);
  }
 }
 return {symbol:q.symbol,industry:q.industry,avgValue20:q.avgValue20,valueBasis:q.valueBasis,bars:a.length,price:q.price,latest,tape};
}

export function stats(rows){
 if(!rows.length)return null;
 const n=rows.length,net=avg(rows,'net'),folds=[...new Set(rows.map(t=>t.fold))];
 return {n,net,win:100*rows.filter(t=>t.net>0).length/n,r:avg(rows,'r'),heavy:avg(rows,'heavy'),excess:avg(rows,'excess'),
  trimmed:n>1?(net*n-Math.max(...rows.map(t=>t.net)))/(n-1):null,breach:100*avg(rows,'breach'),half:avg(rows,'half'),
  blocks:new Set(rows.map(t=>t.block)).size,folds:folds.length,positive:folds.filter(f=>avg(rows.filter(t=>t.fold===f),'net')>0).length};
}

const rank=(a,b)=>b.s.net-a.s.net||b.s.n-a.s.n||a.id.localeCompare(b.id);
export function priorPick(tape,state,fold){
 const candidates=[];
 for(const [key,rows] of tape){
  if(!key.startsWith(state+'|'))continue;
  const s=stats(rows.filter(t=>t.fold<fold));
  if(s?.n>=5&&s.blocks>=3&&s.trimmed>0&&s.heavy>0&&s.excess>0)candidates.push({id:key.split('|')[1],s});
 }
 return candidates.sort(rank)[0]?.id??null;
}

function collect(map,key,s,rows,measure=false){
 if(!map.has(key))map.set(key,{list:[],blocks:new Set(),folds:new Set()});
 const cell=map.get(key);
 cell.list.push(s);
 if(measure)(cell.rows??=[]).push(...rows);
 for(const t of rows){cell.blocks.add(t.block);cell.folds.add(t.fold);}
}

function grouped({list,blocks,folds}){
 const count=list.length,net=avg(list,'net');
 return {count,n:list.reduce((v,t)=>v+t.n,0),blocks:blocks.size,folds:folds.size,net,
  trimmed:count>1?(count*net-Math.max(...list.map(s=>s.net)))/(count-1):null,
  excess:avg(list,'excess'),heavy:avg(list,'heavy'),half:avg(list,'half'),up:list.filter(s=>s.net>0).length};
}

// Chọn một quy tắc chung cho ngành chỉ từ lệnh các đoạn trước.
// Mỗi mã có lệnh có một phiếu, tránh một mã báo dày áp đảo phần còn lại.
function sectorTest(people){
 const tests=[];
 for(let fold=1;fold<=3;fold++){
  const groups=new Map(),chosen=new Map();
  for(const p of people){
   if(!p.industry)continue;
   for(const [k,rows] of p.tape){
    const old=rows.filter(t=>t.fold<fold);
    if(old.length)collect(groups,p.industry+'|'+k,stats(old),old);
   }
  }
  for(const [k,cell] of groups){
   const s=grouped(cell),name=k.slice(0,k.lastIndexOf('|')),id=k.slice(name.length+1);
   if(s.count<4||s.n<15||s.blocks<3||s.trimmed<=0||s.heavy<=0||s.excess<=0||s.up<=s.count/2)continue;
   const prev=chosen.get(name);
   if(!prev||rank({s,id},prev)<0)chosen.set(name,{s,id});
  }
  for(const p of people)for(const state of regimes){
   const id=chosen.get(p.industry+'|'+state)?.id;
   if(!id)continue;
   const test=(p.tape.get(state+'|'+id)??[]).filter(t=>t.fold===fold);
   tests.push({symbol:p.symbol,state,fold,id,s:stats(test)});
  }
 }
 return tests;
}

export function summarize(people){
 const validation=[],sectors=new Map(),pool=new Map();
 const stocks=people.map(({tape,...p})=>{
  const cells={},picks={};
  for(const state of regimes){
   for(let fold=1;fold<=3;fold++){
    const id=priorPick(tape,state,fold);
    if(!id)continue;
    const s=stats(tape.get(state+'|'+id).filter(t=>t.fold===fold));
    validation.push({symbol:p.symbol,state,fold,id,s});
   }
   picks[state]=priorPick(tape,state,4);
  }
  for(const [k,rows] of tape){
   const out=rows.filter(t=>t.fold>0);
   if(!out.length)continue;
   const s=stats(out);
   cells[k]={...s,audit:audit(out)};
   for(const [map,key] of [[pool,k],[sectors,p.industry&&p.industry+'|'+k]]){
    if(!key)continue;
    collect(map,key,s,out,true);
   }
  }
  return {...p,cells,picks};
 });
 function aggregate(map){
  return Object.fromEntries([...map].map(([k,cell])=>[k,{...grouped(cell),audit:audit(cell.rows)}]));
 }
 return {stocks,validation,sectorTest:sectorTest(people),sectors:aggregate(sectors),pool:aggregate(pool)};
}

export async function radar({index,quotes,settings},progress=()=>{}){
 const states=regimeSeries(index,quotes),context=sectorContext(quotes,index);
 const people=[],failed=[],short=[];
 for(const q of quotes){
  if(q.sessions.length<61)short.push(q.symbol);
  else try{people.push(replayTicker(q,index,settings,states,context));}
  catch(e){failed.push(q.symbol+' · '+String(e));}
  progress({done:people.length+failed.length+short.length,total:quotes.length});
 }
 return {...summarize(people),failed,short,current:states.at(-1),day:vnDateFromUnix(index.at(-1).time),
  dates:cutsFor(index.length).slice(0,3).map(i=>vnDateFromUnix(index[i].time))};
}

// Trả nến cuối trước khi chạy toàn lịch sử. Chưa đủ thống kê thì không xếp hạng.
export function preview({index,quotes,settings}){
 const current=regimeSeries(index,quotes).at(-1),context=sectorContext(quotes,index);
 const stocks=[],short=[],failed=[];
 for(const q of quotes){
  const i=q.sessions.length-1;
  if(i<60){short.push(q.symbol);continue;}
  try{
   const data=prepare(q,index,settings),sim=simulator(data,index,q.symbol,settings);
   const latest=current&&q.sessions[i].volume?
    {...radarRules(data,q.industry,context)(i),plan:sim.plan(i,'OPEN','HALF'),atr:data.f.atr14[i]}:{ids:[],warnings:[]};
   stocks.push({latest,symbol:q.symbol,industry:q.industry,avgValue20:q.avgValue20,valueBasis:q.valueBasis,bars:i+1,price:q.price,cells:{},picks:{}});
  }catch(e){failed.push(q.symbol+' · '+String(e));}
 }
 return {day:vnDateFromUnix(index.at(-1).time),current,short,failed,stocks,sectors:{},pending:true};
}
