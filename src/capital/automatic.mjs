import {pages} from '../hold/client.mjs';
import {today} from '../hold/catalog.mjs';
import {quarterlyPeriods} from '../hold/fundamental-batch.mjs';
import {median,classifyForm} from '../hold/engine.mjs';
import {periods} from './thesis.mjs';

const finite=Number.isFinite;
const valid=n=>finite(n)&&n>0;
const ratio=(a,b)=>finite(a)&&valid(b)?a/b:null;

export function rawPrice(feed,day){
 const a=feed?.activity;
 if(feed?.sessionDate!==day||a?.source!=='VNDirect stock_prices')return null;
 const rows=a.rows?.filter(r=>r.date===day);
 return rows?.length===1&&valid(rows[0].rawCloseVnd)?rows[0].rawCloseVnd:null;
}

// BCTC mẫu chung. Mã ngân hàng, chứng khoán và bảo hiểm cần mô hình khác.
export function fundamentals({symbol,industry,bundle,price,day}){
 const series=periods(bundle?.fiscalPeriods??(bundle?.fiscalDetails?[bundle.fiscalDetails]:[]),day);
 const p=series[0],form=classifyForm(bundle,industry?{name:industry}:null);
 if(!p||Date.parse(day)-Date.parse(p.date)>200*864e5)return null;
 const pe=ratio(price,p.eps),pb=ratio(price,ratio(p.equity,p.shares));
 const common={symbol,industry,form,date:p.date,price,roe:p.roe,profitGrowth:p.profitGrowth,npl:p.npl,pe,pb};
 if(form!=='NON_FINANCE'||!valid(p.shares))return common;
 const ebitda=ratio(p.operatingEbitda,p.shares);
 const debt=valid(p.equity)&&finite(p.netCashEquity)?-p.netCashEquity*p.equity/p.shares:null;
 const ev=valid(price)&&finite(debt)?ratio(price+debt,ebitda):null;
 return {...common,ebitda,debt,ev:valid(ev)?ev:null};
}

export function sectorFacts(quotes,companies,feeds,day){
 const data=quotes.map(q=>fundamentals({symbol:q.symbol,industry:q.industry,bundle:companies[q.symbol],
  price:rawPrice(feeds[q.symbol],day),day})).filter(Boolean);
 return Object.fromEntries(data.map(row=>{
  const peers=data.filter(p=>row.industry&&p.industry===row.industry&&p.form===row.form&&p.date===row.date&&p.symbol!==row.symbol);
  const reference={};
  for(const k of ['pe','pb','roe','profitGrowth','ev','npl']){
   const sample=peers.map(p=>p[k]).filter(finite);
   reference[k]={n:sample.length,median:sample.length>=3?median(sample):null};
  }
  return [row.symbol,{...row,reference}];
 }));
}

// Không cộng số lũy kế. Yêu cầu bốn báo cáo QUARTER liên tiếp
// và đối chiếu CFO với chỉ tiêu TTM độc lập trước khi ước tính dòng tiền.
function datesFor(date){
 const stamp=new Date(date+'T00:00:00Z');
 const end=i=>new Date(Date.UTC(stamp.getUTCFullYear(),stamp.getUTCMonth()+1-3*i,0)).toISOString().slice(0,10);
 return [0,1,2,3,4].map(end);
}
export function statementInputs(symbol,p,rows,day){
 const inputs={},notes=[];
 const dates=datesFor(p.date);
 if(dates[0]!==p.date||![3,6,9,12].includes(+p.date.slice(5,7)))return {inputs,notes:['Kỳ tài chính không khớp cuối quý.']};
 const get=(i,model,item)=>{
  const a=rows.filter(r=>r.code===symbol&&r.fiscalDate===dates[i]&&r.reportType==='QUARTER'&&r.modelType===model&&r.itemCode===item);
  if(!a.length||a.some(r=>!finite(r.numericValue)||r.numericValue!==a[0].numericValue||
    [r.createdDate,r.modifiedDate].some(d=>d&&d.slice(0,10)>day)))return null;
  return a[0].numericValue;
 };
 const sum=(model,item,valid=finite)=>{
  const a=[0,1,2,3].map(i=>get(i,model,item));
  return a.every(v=>finite(v)&&valid(v))?a.reduce((x,y)=>x+y,0):null;
 };
 for(const [key,item] of [['receivable',11300],['stock',11400]]){
  const v=ratio(get(0,1,item),get(4,1,item));
  if(finite(v))inputs[key]=100*(v-1);
 }
 const pre=sum(2,23800),cost=sum(2,22510,x=>x>=0),tax=ratio(sum(2,22070),pre);
 if(finite(pre)&&valid(cost))inputs.coverage=(pre+cost)/cost;
 const cfo=sum(3,32000),capex=sum(3,32100,x=>x<=0),paid=sum(3,31170,x=>x<=0);
 const loan=sum(3,33300,x=>x>=0),repaid=sum(3,33400,x=>x<=0);
 const check=finite(p.cfoTTM)&&valid(p.revenue)?p.cfoTTM*p.revenue:null;
 if(!finite(cfo)||!finite(check)||Math.abs(cfo-check)>.01*Math.max(1,Math.abs(check))){
  notes.push('Thiếu CFO bốn quý hoặc lệch trên 1% so với CFO/DT × doanh thu TTM.');
 }else if(!finite(capex)||!valid(p.shares))notes.push('Thiếu chi mua TSCĐ hoặc số cổ phiếu.');
 else{
  const free=cfo+capex;
  if(finite(loan)&&finite(repaid))inputs.fcfe=(free+loan+repaid)/p.shares;
  if(finite(paid)&&finite(tax)&&tax>=0&&tax<=1)inputs.fcff=(free-paid*(1-tax))/p.shares;
  if(!finite(inputs.fcff)||!finite(inputs.fcfe))notes.push('Thiếu lãi trả, thuế suất hợp lệ hoặc vay và trả gốc.');
 }
 return {inputs,notes};
}

export async function loadModel(symbol,day,financialCompany,options){
 const packet=await pages({action:'fundamentals',group:'longquarter',symbols:symbol,asOf:today()},options,4);
 if(packet.truncated)throw Error('Thiếu trang chỉ tiêu quý.');
 const series=quarterlyPeriods(packet.rows.filter(r=>r.code===symbol));
 const p=periods(series,day)[0];
 if(!p||Date.parse(day)-Date.parse(p.date)>200*864e5)throw Error('Chưa có kỳ báo cáo đủ mới.');
 if(financialCompany||!valid(p.shares))return {series,date:p.date,inputs:{},notes:[financialCompany?
  'Tài chính hoặc chưa rõ ngành, bỏ qua dòng tiền mẫu chung.':'Thiếu số cổ phiếu lưu hành.']};
 try{
  const prior=datesFor(p.date)[4];
  const r=await pages({action:'statements',symbols:symbol,reportType:'QUARTER'},options,5,rows=>rows.some(v=>v.fiscalDate<prior));
  if(r.truncated)throw Error('Báo cáo thiếu trang.');
  return {series,date:p.date,...statementInputs(symbol,p,r.rows,day)};
 }catch(error){
  options.signal?.throwIfAborted();
  return {series,date:p.date,inputs:{},notes:['Chưa đọc được BCTC · '+String(error)]};
 }
}

export function autoValues(fact,model,date){
 const data={};
 if(fact&&fact.date===date&&fact.industry&&fact.form==='NON_FINANCE'){
  for(const k of ['debt','ebitda'])if(finite(fact[k]))data[k]=fact[k];
  if(valid(fact.reference.ev.median))data.ev=fact.reference.ev.median;
 }
 if(model&&model.date===date&&(!fact||fact.form==='NON_FINANCE'))Object.assign(data,model.inputs);
 return data;
}
