import {tranches} from './thesis.mjs';

const finite=Number.isFinite;
export const lens={
 bank:['nim','npl','llr','roe'],broker:['roe','roa','profitGrowth','debtEquity'],
 steel:['inventoryTurnover','ebitdaGrowth','debtEquity','margin'],housing:['inventoryTurnover','debtEquity','cfoTTM','margin'],
 utilities:['debtEquity','cfoTTM','roic'],port:['revenueGrowth','margin','roic'],
 retail:['inventoryTurnover','margin','cfoTTM'],tech:['revenueGrowth','profitGrowth','roic'],
 oil:['margin','ebitdaGrowth','debtEquity'],consumer:['margin','roic','inventoryTurnover','cfoTTM']
};
export const names={nim:'NIM',npl:'Nợ xấu',llr:'Bao phủ',roe:'ROE',roa:'ROA',roic:'ROIC',profitGrowth:'Tăng LN',revenueGrowth:'Tăng DT',margin:'Biên ròng',cfoTTM:'CFO / DT',inventoryTurnover:'Vòng quay kho',ebitdaGrowth:'Tăng EBITDA',debtEquity:'Nợ / vốn',eps:'EPS'};
export function business(t,extra={}){
 const first=t.series[0],year=Number(first?.date.slice(0,4));
 const annual=Array.from({length:5},(_,i)=>t.series.find(p=>p.date===String(year-i)+first?.date.slice(4))).filter(Boolean);
 const prev=annual.find(p=>Number(p.date.slice(0,4))===year-1);
 const watch=new Set([...(lens[t.policyId]??[]),'roe','roa','eps','profitGrowth',...(!t.financial?['roic','debtEquity','revenueGrowth','margin','cfoTTM']:[])]);
 const warnings=[];
 const fields=[...watch].map(k=>{
  const values=annual.map(v=>v[k]).filter(finite);
  const avg=values.length>=3?values.reduce((a,b)=>a+b)/values.length:null;
  const sigma=avg==null?null:Math.sqrt(values.reduce((a,b)=>a+(b-avg)**2,0)/values.length);
  const v=first?.[k],prior=prev?.[k];
  const bad=finite(v)&&finite(prior)&&(k==='npl'||k==='debtEquity'?v>prior*1.2:v<prior-Math.abs(prior)*.2);
  if(bad)warnings.push(names[k]+' xấu đi trên 20% so với cùng kỳ');
  return {k,n:values.length,avg,sigma,v,prior};
 });
 if(!t.financial&&first?.profit>0&&finite(first.cfoTTM)&&first.revenue>0&&first.cfoTTM*first.revenue<.8*first.profit)warnings.push('CFO dưới 80% lợi nhuận');
 if(first?.profitGrowth>0&&(first.epsGrowth<0||finite(first.eps)&&first.eps<prev?.eps))warnings.push('Lợi nhuận tăng nhưng EPS giảm');
 if(t.safe?.caution||t.income?.yieldPct>=10)warnings.push('Rà soát cổ tức và khả năng chi trả');
 for(const [key,label] of [['receivable','Phải thu'],['stock','Tồn kho']]){
  if(finite(first?.revenueGrowth)&&extra[key]>100*first.revenueGrowth+10)warnings.push(label+' tăng nhanh hơn doanh thu trên 10 đpt');
 }
 if(extra.exception>20)warnings.push('Thu nhập bất thường vượt 20% LN');
 if(finite(extra.coverage)&&extra.coverage<2)warnings.push('Khả năng trả lãi dưới 2×');
 return {fields,warnings,years:annual.length};
}

export const presets={growth:5,ke:13,wacc:11,terminal:2,dilution:0};
export function intrinsic(t,input,shift=0){
 const {growth,ke,wacc,terminal,dilution,fcff,fcfe,debt,ebitda,ev}=input;
 if(![growth,ke,wacc,terminal,dilution].every(finite)||growth+shift<=-100||terminal<=-100||dilution<0||ke<=0||wacc<=0)return {};
 const g=(growth+shift)/100,k=ke/100,r=wacc/100,z=terminal/100,d=dilution/100;
 // Các dòng tiền nhập theo một CP hiện tại. Quy đổi về CP tương lai trước khi chiết khấu.
 const future=(1+g)/(1+d),steady=(1+z)/(1+d);
 const pv=(base,rate)=>{
  if(!(base>0&&finite(base)&&1+rate>steady))return null;
  const step=future/(1+rate);
  let value=0;
  for(let i=1;i<=5;i++)value+=base*step**i;
  return value+base*step**5*steady/(1+rate-steady);
 };
 const firm=pv(fcff,r);
 const book=t.fair?.metric==='pb'?t.fair.base:null,roe=t.series[0]?.roe;
 const excess=book>0&&finite(roe)&&1+k>steady?book*(roe-k)/(1+k-steady):null;
 const model={FCFE:pv(fcfe,k),DDM:t.safe&&!t.safe.caution?pv(t.safe.recurring,k):null,
  'Thu nhập thặng dư':excess!=null?book+excess:null,
  'P/B theo ROE':excess!=null?book*(roe-(steady-1))/(1+k-steady):null,
  DCF:!t.financial&&firm!=null&&finite(debt)?firm-debt:null,
  'EV/EBITDA':!t.financial&&ebitda>0&&ev>0&&finite(debt)?ebitda*ev-debt:null};
 return Object.fromEntries(Object.entries(model).filter(([,v])=>finite(v)&&v>0));
}

export function returns(t,input){
 if(!t.fair||!(t.price>0)||![input.growth,input.dilution].every(finite)||input.growth<=-95||input.dilution<0)return [];
 return [-5,0,5].map((s,i)=>{
  const factor=(1+(input.growth+s)/100)/(1+input.dilution/100);
  const cash=t.safe&&!t.safe.caution?t.safe.recurring:null;
  const horizon=years=>{
   const price=t.fair.prices[i]*factor**years;
   const dividends=cash==null?null:cash*[.5,1,1][i]*years;
   return {price,dividends,cagr:100*(((price+(dividends??0))/t.price)**(1/years)-1)};
  };
  return {name:['Thận trọng','Cơ sở','Thuận lợi'][i],three:horizon(3),five:horizon(5),models:intrinsic(t,input,s)};
 });
}

export function review(t,plan,held,alerts){
 if(!held)return 'Chưa nắm giữ';
 if(plan?.stop>0&&t.price<=plan.stop)return 'Đánh giá lại · mất mốc bảo vệ';
 if(t.fair&&t.price>t.fair.prices[2]&&alerts.length)return 'Xem xét giảm · vượt P75 và có cảnh báo';
 if(!t.quality||alerts.length)return 'Tạm dừng mua thêm';
 return tranches(t,plan,1).holds.length?'Giữ, chờ vùng':'Xem xét mua thêm từng phần';
}

// Một kỳ ngân sách mới. Không phân bổ lại phần dư vào mã vượt trần.
export function monthly(rows,{amount,stock,sector,min,yieldMin}){
 let cash=amount;
 const used=new Map(),orders=[];
 if(![amount,stock,sector,min,yieldMin].every(finite)||amount<=0||stock<=0||stock>100||sector<=0||sector>100||yieldMin<0)return null;
 const ranked=rows.map(({q,t,plan})=>({q,t,plan,r:returns(t,presets)[1]?.five})).filter(({q,t,plan,r})=>
  q.industry&&r&&r.cagr>=min&&!tranches(t,plan,amount).holds.length&&!business(t).warnings.length&&
  (!yieldMin||t.safe&&!t.safe.caution&&100*t.safe.recurring/t.price>=yieldMin))
  .sort((a,b)=>b.r.cagr-a.r.cagr);
 for(const {q,t,r} of ranked){
  const prior=used.get(q.industry)??0;
  const qty=100*Math.floor(Math.min(cash,amount*stock/100,amount*sector/100-prior)/(100*t.price));
  if(qty<100)continue;
  const value=qty*t.price;
  cash-=value;used.set(q.industry,prior+value);
  orders.push({symbol:q.symbol,industry:q.industry,qty,value,cagr:r.cagr});
 }
 return {orders,cash};
}
