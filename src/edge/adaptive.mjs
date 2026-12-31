import {evidence,orderEvidence} from './radar-view.mjs';
import {watchlist} from './priorities.mjs';
import {familyById,exitValue} from './family-exits.mjs';
import {mean} from './signals.mjs';
import {vnDateFromUnix} from '../quant/dates';

// So 5 lệnh gần nhất với phần còn lại cùng mã, quy tắc và trạng thái.
// Mẫu quá ít phải giữ trạng thái chưa đo được.
export function deterioration(rows){
 if(rows.length<10)return null;
 const last=rows.slice(-5),before=mean(rows.slice(0,-5).map(t=>t.net)),recent=mean(last.map(t=>t.net));
 const losses=last.filter(t=>t.net<0).length;
 return {before,recent,losses,weak:before>0&&recent<=0&&losses>=3};
}

export const roles=['Thiếu mẫu','Loại','Tham khảo','Bổ trợ','Chính thử nghiệm'];
export function methodRole(row){
 const s=row.s;
 if(!s||s.n<5||s.blocks<3)return 0;
 if(s.drift?.weak||!(s.net>0&&s.excess>0&&s.heavy>0&&s.trimmed>0))return 1;
 if(row.pass)return 4;
 return row.peer>0?3:2;
}

// Chỉ xét mã và ngành của chính trạng thái đang xem. Không dùng số lần cùng báo để cộng điểm.
export function stockMethods(report,stock,state){
 const rows=[];
 for(const key of Object.keys(stock.cells)){
  if(!key.startsWith(state+'|'))continue;
  const id=key.slice(state.length+1),row=evidence(report,stock,state,id);
  rows.push({...row,role:methodRole(row),family:familyById[id]});
 }
 return rows.sort((a,b)=>b.role-a.role||orderEvidence(a,b));
}

export function assigned(rows){
 // Mỗi mã chỉ giữ một quy tắc trước phiên thử. Không đổi sang quy tắc khác vì hôm nay nó báo.
 return rows.find(r=>r.role>=3)??null;
}

const avg=(rows,key)=>mean(rows.map(e=>e[key]).filter(Number.isFinite));
function alignedExit(chosen,families){
 const paired=chosen.filter(({e})=>e.pair);
 const selected=paired.map(({e,id})=>{
  const family=families[e.state+'|'+familyById[id]];
  const key=family?.folds[e.fold-1]?.key??'base';
  return exitValue(e,key);
 });
 return {n:paired.length,net:mean(selected),base:mean(paired.map(({e})=>e.base))};
}
function daily(events){
 const filled=events.filter(e=>Number.isFinite(e.base));
 return {signals:events.length,n:filled.length,miss:events.filter(e=>e.miss).length,
  net:avg(filled,'base'),heavy:avg(filled,'heavy'),excess:avg(filled,'excess')};
}

// Một phiếu mỗi ngày có khớp. So nhóm trên đúng các ngày đó, tránh lấy mức trung bình khác pha.
export function compareDays(days,name){
 const signalDays=days.filter(d=>d[name].signals);
 const filled=signalDays.filter(d=>d[name].n);
 const count=k=>signalDays.reduce((s,d)=>s+d[name][k],0);
 const compare=k=>{
  const pairs=filled.filter(d=>d[k].n);
  return {n:pairs.length,delta:mean(pairs.map(d=>d[name].net-d[k].net)),net:avg(pairs.map(d=>d[k]),'net')};
 };
 const used=filled.map(d=>d[name]);
 const paired=used.map(d=>d.paired).filter(t=>t?.n);
 const exit={days:paired.length,n:paired.reduce((s,t)=>s+t.n,0),net:avg(paired,'net'),base:avg(paired,'base')};
 const means=used.map(d=>d.net),net=mean(means),n=used.length;
 return {exit,offered:days.length,signals:count('signals'),n:count('n'),miss:count('miss'),active:signalDays.length,days:n,
  net,heavy:avg(used,'heavy'),excess:avg(used,'excess'),all:compare('all'),liquid:compare('liquid'),
  without:n>1?(net*n-Math.max(...means))/(n-1):null};
}

// Từng đoạn chỉ nhận một ảnh huấn luyện đã chốt. Dữ liệu phiên sau chỉ dùng ở bước chấm.
export function evaluateFold(prior,people,settings,fold,index,families={}){
 const sessions=new Map(),lookup=new Map(prior.stocks.map(p=>[p.symbol,p]));
 const choices=new Map();
 for(const p of people){
  const stock=lookup.get(p.symbol);
  for(const e of p.events){
   if(e.fold!==fold)continue;
   const key=p.symbol+'|'+e.state;
   if(!choices.has(key))choices.set(key,assigned(stockMethods(prior,stock,e.state)));
   const chosen=choices.get(key);
   const rows=e.ids.map(id=>evidence(prior,stock,e.state,id));
   const view={symbol:p.symbol,industry:p.industry,price:e.price,avgValue20:e.avgValue20,
    latest:{warnings:e.warning?['Cảnh báo']:[]}};
   if(!sessions.has(e.start))sessions.set(e.start,[]);
   sessions.get(e.start).push({stock:view,rows,e,chosen});
  }
 }
 const days=[];
 for(const [start,batch] of sessions){
  // Không có vé lịch sử. Không mượn vé hôm nay, thanh khoản dùng giá đóng × khối lượng 20 phiên.
  const {shortlist,floor}=watchlist(batch,settings,null);
  // Đối chứng giữ nguyên thứ tự PR #133, trước khi đưa cảnh báo suy giảm vào xếp hạng.
  const original=watchlist(batch.map(t=>({...t,rows:t.rows.map(r=>r.s?.drift?.weak?
   evidence(prior,lookup.get(t.stock.symbol),t.e.state,r.id,false):r)})),settings,null).shortlist;
  const liquid=batch.filter(({e})=>e.price>=settings.minPrice&&e.avgValue20>=floor&&!e.warning);
  const active=liquid.filter(({e,chosen})=>chosen&&e.ids.includes(chosen.id));
  const byCode=new Map(batch.map(t=>[t.stock.symbol,t.e]));
  const orders=list=>list.map(t=>({e:byCode.get(t.stock.symbol),id:t.rows[0].id}));
  const labels=list=>list.map(t=>({symbol:t.stock.symbol,id:t.rows[0].id,level:t.level,net:byCode.get(t.stock.symbol).base}));
  days.push({date:vnDateFromUnix(index[start].time),state:batch[0].e.state,fold,
   all:daily(batch.map(t=>t.e)),liquid:daily(liquid.map(t=>t.e)),
   original:{...daily(original.map(t=>byCode.get(t.stock.symbol))),paired:alignedExit(orders(original),families)},originalCodes:labels(original),
   top:{...daily(shortlist.map(t=>byCode.get(t.stock.symbol))),paired:alignedExit(orders(shortlist),families)},codes:labels(shortlist),
   adaptive:{...daily(active.map(t=>t.e)),paired:alignedExit(active.map(t=>({e:t.e,id:t.chosen.id})),families)},methods:active.map(t=>({symbol:t.stock.symbol,id:t.chosen.id,net:t.e.base}))});
 }
 return days.sort((a,b)=>a.date.localeCompare(b.date));
}
