import {policies} from './sector.mjs';
import {historyStart} from '../hold/history.mjs';
import {isIsoDay} from '../hold/catalog.mjs';

export const lists={
 'Ngân hàng định giá thấp':'ACB MBB VCB CTG BID TCB',
 'Chứng khoán và nhà ở':'SSI HCM VCI VND KDH NLG DXG CEO DIG',
 'Hạ tầng và vật liệu':'HPG VCG HHV KSB DHA VLB',
 'Khu công nghiệp, vận tải và xuất khẩu':'BCM IDC GMD HAH PVT VHC MSH PVD PVS',
 'Chất lượng và dòng tiền':'FPT REE VNM SAB BWE QTP DHG PVI'
};
export const zones=['P0–10 · điều tra rủi ro','P10–25 · nghiên cứu tích sản','P25–50 · tích lũy có điều kiện','P50–75 · theo dõi tăng trưởng','P75–90 · xem xét giảm tỷ trọng','P90–100 · rà soát rủi ro'];
export function zone(p){return Number.isFinite(p)?zones[[10,25,50,75,90,Infinity].findIndex(k=>p<k)]:null;}
export function valuationGap(current,median,growth=0){
 if(!(current>0&&median>0&&Number.isFinite(growth)&&growth>-1))return null;
 return {discount:1-current/median,upside:(1+growth)*median/current-1};
}
export function quadrant(p,m){
 if(!Number.isFinite(p)||!Number.isFinite(m))return 'Thiếu dữ liệu';
 if(m===0)return 'Kinh doanh đi ngang';
 return p<50?(m>0?'Accumulate':'Value trap?'):(m>0?'Quality hold':'High risk');
}
// Tách nhóm nghiên cứu định giá khỏi tọa độ trên biểu đồ. Dữ liệu thiếu
// hay chưa khớp không phải là bằng chứng doanh nghiệp gặp rủi ro.
export function screenedQuadrant(p,m,verified){
 const q=quadrant(p,m);
 if((q==='Accumulate'||q==='Quality hold')&&!verified)return 'Chưa xác nhận';
 return q;
}

export function discountLabel(discount){
 if(!Number.isFinite(discount))return '—';
 if(discount===0)return 'Bằng trung vị';
 return (discount<0?'Cao hơn':'Thấp hơn')+' trung vị '+Math.abs(discount*100).toLocaleString('vi-VN',{maximumFractionDigits:1})+'%';
}

export function business(profitGrowth,revenueGrowth){
 return [profitGrowth,revenueGrowth].every(Number.isFinite)?(profitGrowth+revenueGrowth)/2:null;
}
export function decision(p,m,roe){
 if(!Number.isFinite(p)||!Number.isFinite(m)||!Number.isFinite(roe))return 'Thiếu dữ liệu';
 if(p<10||(p<50&&(m<=0||roe<.10)))return 'Cheap but risky';
 if(p<25&&m>0&&roe>=.10)return 'Accumulation candidate';
 return p>=75?'Overvalued':'Fair value';
}
// Ordered observations retain negative multiples for the coverage denominator.
function bound(a,x,upper=false){
 let l=0,r=a.length;
 while(l<r){const i=(l+r)>>1;if(upper?a[i]<=x:a[i]<x)l=i+1;else r=i;}
 return l;
}
export function rolling(years){
 const past=[],sorted=[],months=new Map();let start=0;
 function insert(day,v,sign){
  if(!(v>0))return;
  const pos=bound(sorted,v);
  if(sign>0)sorted.splice(pos,0,v);else sorted.splice(pos,1);
  const key=day.slice(0,7),n=(months.get(key)||0)+sign;
  if(n)months.set(key,n);else months.delete(key);
 }
 return (day,v)=>{
  const from=historyStart(day,years);
  while(start<past.length&&past[start].day<from){const r=past[start++];insert(r.day,r.v,-1);}
  const n=sorted.length;
  let p=null;
  if(v>0&&n>=150*years&&months.size>=12*years-1&&n>=.8*(past.length-start)){
   let a=start,b=past.length-1;
   while(past[a].v<=0)a++;
   while(past[b].v<=0)b--;
   if(Date.parse(past[a].day)-Date.parse(from)<=45*864e5&&Date.parse(day)-Date.parse(past[b].day)<=45*864e5)
    p=((bound(sorted,v)+bound(sorted,v,true))/2)/n*100;
  }
  if(Number.isFinite(v)){past.push({day,v});insert(day,v,1);}
  return p;
 };
}
export function validatePack(x){
 const check=(condition,msg)=>{if(!condition)throw Error(msg);};
 check(x?.schema===1&&/^[A-Z][A-Z0-9]{1,7}$/.test(x.symbol)&&typeof x.source==='string'&&x.source.trim()&&x.basis==='raw_vnd'&&x.actionsComplete===true,'Cần schema 1, mã, nguồn, giá raw_vnd và xác nhận đầy đủ sự kiện vốn.');
 check(Array.isArray(x.bars)&&x.bars.length>1&&Array.isArray(x.reports)&&x.reports.length,'Thiếu phiên hoặc BCTC có ngày công bố.');
 check(x.bars.length<=15000&&x.reports.length<=1500,'Tệp quá lớn cho một mã.');
 for(const [i,b] of x.bars.entries()){
  check(isIsoDay(b.date)&&(!i||x.bars[i-1].date<b.date)&&[b.open,b.close].every(v=>Number.isFinite(v)&&v>0),'Ngày phiên phải tăng, giá raw phải dương.');
  check((b.split==null||Number.isFinite(b.split)&&b.split>0)&&(b.dividend==null||Number.isFinite(b.dividend)&&b.dividend>=0),'Sai split/cổ tức.');
  for(const k of ['rs','breadth','rvol','supportHeld','higherHighLow'])if(b[k]!=null)check(['supportHeld','higherHighLow'].includes(k)?typeof b[k]==='boolean':Number.isFinite(b[k]),'Sai bằng chứng '+k);
 }
 for(const b of x.bars){check(b.breadth==null||b.breadth>=0&&b.breadth<=1,'Breadth nằm trong [0,1].');check(b.rvol==null||b.rvol>=0,'RVOL phải không âm.');}
 if(x.sectorId!=null)check(policies.some(p=>p.id===x.sectorId),'sectorId chưa được hỗ trợ.');
 const seen=new Set();
 for(const r of x.reports){
  check(isIsoDay(r.periodEnd)&&isIsoDay(r.availableOn)&&r.periodEnd<=r.availableOn,'Sai kỳ BCTC hoặc ngày được phép sử dụng.');
  check(!seen.has(r.periodEnd+r.availableOn),'Trùng phiên bản BCTC.');seen.add(r.periodEnd+r.availableOn);
  for(const k of ['eps','bvps','roe','roa','nim','npl','llr','roic','ebitdaGrowth','margin','debtEquity','cfoSales','profitGrowth','revenueGrowth','epsGrowth'])check(r[k]==null||Number.isFinite(r[k]),'Sai trường '+k);
 }
 return x;
}
export const theses=[
 ['Tích sản tăng trưởng','FPT MBB ACB VCB MWG','Tăng trưởng doanh thu, EPS và hiệu quả vốn qua nhiều kỳ','Rà soát khi lợi nhuận hoặc ROIC suy giảm kéo dài.'],
 ['Tích sản dòng tiền','VNM QTP DVP PVI DHG','Cổ tức tiền mặt được dòng tiền hoạt động hỗ trợ','Rà soát khi cổ tức vượt dòng tiền hoặc đòn bẩy tăng.'],
 ['Tái định giá tài sản','KDH NLG BCM IDC','Mức chiết khấu RNAV, pháp lý, nợ ròng và tiến độ bàn giao','Rà soát khi tài sản giảm giá trị hoặc chất xúc tác trì hoãn.'],
 ['Thanh khoản cải thiện','SSI HCM VCI DXG','Độ rộng và thanh khoản cùng cải thiện','Rà soát khi thanh khoản suy yếu hoặc độ rộng thu hẹp.'],
 ['Chu kỳ hàng hóa','HPG HSG NKG PVD BSR DCM','Biên lợi nhuận chuẩn hóa, giá hàng hóa và cung cầu','Rà soát khi cung vượt cầu hoặc biên đã qua đỉnh.'],
 ['Tiến độ dự án','VCG HHV KSB KBC','Tiến độ thi công, pháp lý dự án và thu tiền','Rà soát khi giải ngân hoặc phê duyệt chậm so với luận điểm.']
];
