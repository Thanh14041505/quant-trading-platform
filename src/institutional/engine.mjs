const cols=['date','symbol','foreign_net_vnd','prop_net_vnd','turnover_vnd'];
export const header=cols.join(',');
const sum=a=>a.reduce((s,v)=>s+v,0);
export function parseFlow(csv){
 const lines=csv.replace(/^\uFEFF/,'').trim().split(/\r?\n/),sep=lines[0].includes(';')?';':',';
 if(lines.shift().trim().split(sep).map(x=>x.trim()).join(',')!==header)throw Error('Sai tiêu đề CSV. Hãy dùng mẫu VND bên dưới.');
 if(lines.length>400000)throw Error('Mỗi lần nhập tối đa 400.000 dòng');
 const rows=[];
 for(const [i,line] of lines.entries()){
  if(!line.trim())continue;
  const fields=line.split(sep).map(x=>x.trim()),[date,symbol]=fields;
  if(fields.length!==5||!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||!/^([A-Z][A-Z0-9]{1,7})$/.test(symbol))throw Error('Sai ngày, mã hoặc số cột ở dòng '+(i+2));
  const nums=fields.slice(2).map(v=>v===''?null:/^[+-]?\d+(\.\d+)?$/.test(v)?Number(v):NaN);
  if(nums.some(v=>v!==null&&!Number.isFinite(v))||nums[2]<0||nums.every(v=>v===null))throw Error('Sai số liệu ở dòng '+(i+2)+'. Dùng đơn vị đồng, bỏ dấu phân cách hàng nghìn.');
  rows.push({date,symbol,f:nums[0],p:nums[1],v:nums[2]});
 }
 if(!rows.length)throw Error('CSV chưa có dữ liệu.');
 return rows;
}
export function mergeFlow(old,rows){
 const map=new Map(old.map(r=>[r.date+r.symbol,r]));
 for(const r of rows){
  const k=r.date+r.symbol,prev=map.get(k);
  if(prev&&['f','p','v'].some(c=>prev[c]!=null&&r[c]!=null&&r[c]!==prev[c]))throw Error('Xung đột '+r.symbol+' '+r.date+'. Kiểm tra đơn vị và phạm vi khớp lệnh/thỏa thuận.');
  map.set(k,prev?{...prev,f:prev.f??r.f,p:prev.p??r.p,v:prev.v??r.v}:r);
 }
 return [...map.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.symbol.localeCompare(b.symbol));
}
export function flowBoard(dataset,dates,n,asOf){
 const calendar=[...new Set(dates)].filter(d=>d<=asOf).sort().slice(-Math.max(252+20,n,60));
 const groups=new Map();
 for(const r of dataset){
  if(r.date>asOf)continue;
  if(!groups.has(r.symbol))groups.set(r.symbol,new Map());
  groups.get(r.symbol).set(r.date,r);
 }
 return Array.from(groups,([symbol,map])=>{
  const hist=calendar.map(d=>map.get(d)),window=hist.slice(-n);
  function stats(k){
   const values=hist.map(r=>r?.[k]),ratios=hist.map(r=>r?.v>0&&Number.isFinite(r[k])?r[k]/r.v:null);
   const slice=values.slice(-n),count=slice.filter(Number.isFinite).length,ok=count===n;
   const net=ok?sum(slice):null,ratio=ok&&window.every(r=>r?.v>0)?net/sum(window.map(r=>r.v)):null;
   const total=m=>values.length>=m&&values.slice(-m).every(Number.isFinite)?sum(values.slice(-m)):null;
   const norm=m=>{const s=total(m),tail=hist.slice(-m);return s!=null&&tail.every(r=>r?.v>0)?s/sum(tail.map(r=>r.v)):null;};
   const prev=ratios.slice(-61,-1),last=ratios.at(-1);let z=null;
   if(prev.length===60&&prev.every(Number.isFinite)&&last!=null){const mean=sum(prev)/60,sd=Math.sqrt(sum(prev.map(v=>(v-mean)**2))/59);if(sd>1e-12)z=(last-mean)/sd;}
   const t5=total(5),t20=total(20),t60=total(60);
   return {net,ratio,count,buy:ok?slice.filter(v=>v>0).length/n:null,z,t5,t20,t60,acc:t5!=null&&t20!=null?t5/5-t20/20:null,improving:norm(5)!=null&&norm(20)!=null&&norm(5)>norm(20)};
  }
  const f=stats('f'),p=stats('p'),quadrant=f.ratio==null||p.ratio==null?'Thiếu độ phủ':!f.ratio||!p.ratio?'Trên trục 0':f.ratio>0?(p.ratio>0?'Đồng thuận mua':'Ngoại mua · tự doanh bán'):(p.ratio<0?'Đồng thuận bán':'Ngoại bán · tự doanh mua');
  let streak=0;
  for(const r of hist.slice().reverse()){
   if(!r||r.f==null||r.p==null||!r.f||Math.sign(r.f)!==Math.sign(r.p)||(streak&&Math.sign(streak)!==Math.sign(r.f)))break;
   streak+=Math.sign(r.f);
  }
  return {symbol,f,p,quadrant,streak};
 });
}
