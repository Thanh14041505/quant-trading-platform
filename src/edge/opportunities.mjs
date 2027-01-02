import {vnDateFromUnix} from '../quant/dates';
import {detectRegime} from '../quant/regime';
import {regimeSeries} from '../overview/regime-lab';
import {liquidityFloor} from '../liquidity';
import {prepare,mean} from './signals.mjs';
import {opportunityAt,radarRules,sectorContext} from './radar-rules.mjs';
import {reversalPlans} from './reversal-model.mjs';
import {simulator} from './replay.mjs';

export const reversalIds=new Set(('WYCKOFF_SPRING_TEST WYCKOFF_DRYUP BASE_WYCKOFF BOTTOM_REVERSAL DIV_WATCH DIV_RECLAIM FLOW_DIVERGENCE_RECLAIM '+
 'BASE_RSI BASE_MACD BASE_MFI BASE_CMF BB_MEAN_RECLAIM ABSORB RSI2 RSI5 MEAN').split(' '));

export const alternatives={CURRENT:'Hiện hành',NO_MARKET:'Bỏ cổng pha',NO_SCORE:'Bỏ điểm tổng',NEITHER:'Bỏ cả hai'};
export const scenarios=Object.keys(alternatives);

// Mỗi phiên mỗi mã một dòng. Phạm vi xem không thay đổi mẫu ngành hay độ rộng Radar.
// Giữ cả mã không báo để còn tra cứu các kế hoạch chưa xác nhận của Scanner.
export function observe({quotes,index,scope,settings,from,to}){
 const days=index.map(b=>vnDateFromUnix(b.time)),market=regimeSeries(index,quotes);
 const start=days.findIndex(d=>d>=from),end=days.findLastIndex(d=>d<=to);
 if(start<0||start>end)throw Error('Không có phiên đã chốt trong khoảng này.');
 const context=sectorContext(quotes,index),rows=[],failures=[];
 const dates=days.slice(start,end+1).map((day,k)=>({
  day,radar:market[start+k],scanner:detectRegime(index.slice(Math.max(0,start+k+1-settings.bars),start+k+1)).regime,
 }));
 const bySymbol=new Map(quotes.map(q=>[q.symbol,q]));
 for(const symbol of scope){
  const q=bySymbol.get(symbol);
  if(!q)throw Error('Mã ngoài rổ đã xác minh · '+symbol);
  let data,read,sim;
  try{
   if(q.sessions.length>=61){
    data=prepare(q,index,settings);
    read=radarRules(data,q.industry,context);
    sim=simulator(data,index,symbol,settings);
   }
  }catch(e){failures.push(symbol+' · '+String(e));}
  for(const [k,date] of dates.entries()){
   const i=start+k-(index.length-q.sessions.length),bar=q.sessions[i];
   const row={...date,symbol,industry:q.industry,price:bar?.close,bars:Math.max(0,i+1),ids:[],warnings:[]};
   rows.push(row);
   if(i<60||!bar?.volume||!sim){
    row.missing=i<60?'Thiếu 61 nến liên tục':!bar?.volume?'Không có khối lượng':'Lỗi chỉ báo';
    continue;
   }
   try{
    const {ids,warnings}=opportunityAt(read,data,i);
    row.ids=ids;row.warnings=warnings;
    row.reversals=reversalPlans(data,i,symbol,ids,settings);
    row.avgValue=mean(q.sessions.slice(i-19,i+1).map(b=>b.close*b.volume));
    row.liquid=bar.close>=settings.minPrice&&row.avgValue>=liquidityFloor('entry',settings.minValue*1e6);
    if(ids.length){
     const t=sim.trade(i,'OPEN','BASE',10);
     row.mature=start+k+11<index.length;
     row.plan=sim.plan(i,'OPEN','BASE');
     row.result={...t,entry:t.state!=='miss'?days[start+k+1]:null,exit:days[t.end]};
    }
   }catch(e){row.missing='Lỗi tính tín hiệu';failures.push(symbol+' · '+date.day+' · '+String(e));}
  }
 }
 return {rows,failures,dates,asOf:days.at(-1)};
}

// Ghép đúng ngày và mã. Không suy vé từ quy tắc Radar, cũng không loại quy tắc khi thiếu vé.
export function attachPolicies(observations,report){
 const decisions=new Map();
 for(const session of report.sessions){
  for(const variant of session.variants)for(const row of variant.rows){
   const key=session.date+'|'+row.symbol;
   if(!decisions.has(key))decisions.set(key,{});
   const {group,status,issued,plans,reason,focus,setup,gates,trigger,next,finalTicket,rawTicket}=row;
   decisions.get(key)[variant.name]={group,status,issued,plans,reason,focus,setup,gates,trigger,next,finalTicket,rawTicket};
  }
 }
 const rows=observations.rows.map(r=>({...r,policies:decisions.get(r.day+'|'+r.symbol)??{}}));
 const portfolios=report.variants.map(v=>{
  const a=v.accounts.find(a=>!a.grossCap);
  const added=[],lost=[],waiting=[];
  for(const r of rows){
   const p=r.policies?.[v.name],base=r.policies?.CURRENT;
   if(p?.status==='WAIT'&&base?.status==='BLOCKED')waiting.push(r.day+' '+r.symbol);
   if(p?.issued&&!base?.issued)added.push(r.day+' '+r.symbol);
   if(!p?.issued&&base?.issued)lost.push(r.day+' '+r.symbol);
  }
  return {name:v.name,added,lost,waiting,tickets:v.ready+v.probe,metrics:a?.metrics,
   trades:a?.closed,orders:a?.orders,open:a?.open,skipped:a?.skipped};
 });
 return {...observations,rows,portfolios,manifest:report.manifest,excluded:report.executionExclusions,blocked:report.blockedEconomics};
}

// Một mã báo nhiều quy tắc trong ngày vẫn chỉ tính một lượt.
export function outcomes(rows){
 const signals=rows.filter(r=>r.ids.length);
 // Tránh tính sớm riêng các lệnh dừng lỗ trong khi các lệnh cùng ngày vẫn chưa đủ hạn.
 const done=signals.filter(r=>r.result?.state==='done'&&r.mature!==false);
 const wins=done.filter(r=>r.result.net>0).length;
 return {signals:signals.length,symbols:new Set(signals.map(r=>r.symbol)).size,days:new Set(signals.map(r=>r.day)).size,
  closed:done.length,wins,losses:done.filter(r=>r.result.net<0).length,
  avg:mean(done.map(r=>r.result.net)),excess:mean(done.map(r=>r.result.excess)),breach:done.filter(r=>r.result.breach).length,
  pending:signals.filter(r=>r.result?.state==='pending'||r.mature===false&&r.result?.state==='done').length,miss:signals.filter(r=>r.result?.state==='miss').length};
}

// Chỉ so trên những dòng có đủ bốn lần phát lại và dùng nhãn VNINDEX của Scanner.
// Ròng là đối chứng Radar của cùng mã/ngày, không thay cho giá khớp của vé.
export function weakPolicies(rows){
 return ['STRONG_BEAR','BEAR'].map(phase=>{
  const weak=rows.filter(t=>t.scanner===phase);
  const valid=weak.filter(t=>scenarios.every(k=>t.policies?.[k]&&t.policies[k].status!=='UNKNOWN'));
  const waiting=valid.filter(t=>!t.policies.CURRENT.issued);
  const comparisons=scenarios.map(key=>{
   const extra=waiting.filter(t=>t.policies[key].issued);
   const pending=waiting.filter(t=>t.policies.CURRENT.status==='BLOCKED'&&t.policies[key].status==='WAIT');
   return {key,tickets:valid.filter(t=>t.policies[key].issued).length,added:extra.length,
    lost:valid.filter(t=>t.policies.CURRENT.issued&&!t.policies[key].issued).length,
    pending:pending.length,extra:outcomes(extra),watch:outcomes(pending)};
  });
  return {phase,n:valid.length,missing:weak.length-valid.length,comparisons};
 }).filter(x=>x.n+x.missing>0);
}

// Giữ cố định cùng mã × ngày khi đổi cách xét vé. Không đếm hai lần cùng một điều kiện trên một dòng.
export function waitReview(rows,phase,policy,query='',gate=''){
 const names=query.trim().toUpperCase().split(/[,\s]+/).filter(Boolean);
 const all=rows.filter(t=>t.scanner===phase&&scenarios.every(k=>t.policies?.[k]&&t.policies[k].status!=='UNKNOWN')&&
  t.policies.CURRENT.status==='BLOCKED'&&t.policies.NO_MARKET.status==='WAIT'&&(!names.length||names.includes(t.symbol)));
 const counts={};
 for(const t of all){
  const keys=new Set(t.policies[policy].gates?.map(g=>g.id));
  for(const key of keys)counts[key]=(counts[key]??0)+1;
 }
 const list=all.filter(t=>!gate||t.policies[policy].gates?.some(g=>gate===g.id));
 return {counts,n:all.length,list};
}
