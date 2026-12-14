// Screening hypotheses. Percentages in source records are fractions.
const profiles=[
 ['bank','Ngân hàng','pb','roe:12 roa:1 nim:2 npl:<3 llr:60','profitGrowth','P/B và khả năng sinh lời trên vốn; đối chiếu NIM, nợ xấu, bao phủ nợ.','ACB MBB VCB CTG BID TCB STB VPB HDB EIB OCB TPB LPB VIB MSB SSB NAB SHB','ngan hang|banks?'],
 ['broker','Chứng khoán','pb','roe:10 roa:1','profitGrowth','P/B theo chu kỳ môi giới; kiểm tra thanh khoản thị trường, danh mục và dư nợ margin.','SSI HCM VCI VND VIX FTS BSI MBS SHS ORS','chung khoan|securities|stockbroking'],
 ['insurance','Bảo hiểm','pb','roe:9 roa:0.8','profitGrowth','P/B và hiệu quả vốn; đối chiếu dự phòng, bồi thường và danh mục.','BVH PVI BMI BIC MIG','bao hiem|insurance'],
 ['housing','BĐS nhà ở','pb','debtEquity:<1.5 margin:0','profitGrowth','P/B sàng lọc; kiểm tra RNAV sau nghĩa vụ, pháp lý và presales từng dự án.','KDH NLG VHM DXG CEO DIG PDR HDG AGG','bat dong san nha o|residential real estate'],
 ['industrial-land','Khu công nghiệp','pb','debtEquity:<1.5 roa:2','revenueGrowth','P/B sàng lọc; đối chiếu RNAV đất còn cho thuê, FDI và thời hạn thuê.','BCM KBC IDC SZC SIP','khu cong nghiep|industrial parks?'],
 ['rubber','Cao su','pb','roa:3 debtEquity:<1','profitGrowth','Đối chiếu SOTP đất và cao su, giá bán và tiến độ chuyển đổi.','GVR PHR DPR TRC','cao su tu nhien|natural rubber'],
 ['steel','Thép','pb','margin:0 debtEquity:<1.5','profitGrowth ebitdaGrowth','P/B và lợi nhuận phục hồi; đối chiếu biên thép, EV/EBITDA và EPS chuẩn hóa.','HPG HSG NKG SMC','sat thep|iron and steel|steel|^thep$'],
 ['oil','Dầu khí','pb','roa:2 debtEquity:<1.5','profitGrowth','Đối chiếu EV/EBITDA giữa chu kỳ, giá thuê giàn hoặc biên lọc dầu.','PVD PVS BSR GAS PLX PVB','dau khi|oil and gas|loc dau'],
 ['chem','Phân bón và hóa chất','pb','margin:0 roa:4','profitGrowth','Đối chiếu EPS chuẩn hóa, giá nguyên liệu và chu kỳ giá bán.','DPM DCM DGC BFC','phan bon|hoa chat|fertiliz|chemicals?'],
 ['port','Cảng biển','pe','roa:4 cfoSales:0','revenueGrowth','Đối chiếu DCF, sản lượng và dòng tiền vận hành cảng.','GMD DVP PHP VSC','cang bien|marine ports?|seaports?'],
 ['shipping','Vận tải biển','pb','debtEquity:<1.5 margin:0','profitGrowth','Đối chiếu giá đội tàu sau nợ, cước vận chuyển và hợp đồng.','HAH PVT VOS','van tai bien|marine transportation|shipping'],
 ['build','Xây dựng và hạ tầng','pe','debtEquity:<2 cfoSales:0','revenueGrowth','Đối chiếu P/E chuẩn hóa, backlog có vốn và tốc độ thu tiền.','VCG CTD HHV C4G','xay dung|construction'],
 ['quarry','Đá xây dựng','pe','roa:4 margin:0','revenueGrowth','Đối chiếu trữ lượng được cấp phép, sản lượng, chi phí và cổ tức.','KSB DHA VLB','khai thac da|quarry'],
 ['retail','Bán lẻ','pe','roe:12 roic:8 margin:0','revenueGrowth profitGrowth','Đối chiếu tăng trưởng cửa hàng hiện hữu, biên và hiệu quả sử dụng vốn.','MWG FRT PNJ DGW','ban le|retail'],
 ['tech','Công nghệ','pe','roe:15 roic:10','revenueGrowth profitGrowth','Đối chiếu tăng trưởng đơn hàng, EPS, ROIC và dòng tiền.','FPT CMG CTR FOX','cong nghe thong tin|phan mem|software|information technology'],
 ['consumer','Tiêu dùng thiết yếu','pe','roe:12 cfoSales:0','profitGrowth','Đối chiếu sức mua, giá vốn, khả năng trả cổ tức bằng tiền.','VNM SAB QNS MSN','do uong|sua va san pham sua|beverages|dairy'],
 ['utilities','Điện và nước','pe','roa:3 cfoSales:0','profitGrowth','Đối chiếu DCF, hợp đồng giá bán, cổ tức và chi phí vốn.','REE QTP BWE POW NT2 PPC TDM','san xuat dien|nuoc sach|electricity|water utilities|dien luc'],
 ['pharma','Dược phẩm','pe','roa:6 margin:0','revenueGrowth profitGrowth','Đối chiếu chất lượng lợi nhuận, ROIC và khả năng duy trì thị phần.','DHG IMP DBD DMC','duoc pham|pharmaceuticals?'],
 ['export','Xuất khẩu và chăn nuôi','pb','margin:0 debtEquity:<1.5','revenueGrowth profitGrowth','Đối chiếu đơn hàng, tồn kho, giá đầu vào và EPS giữa chu kỳ.','VHC FMC ANV MSH TCM TNG DBC BAF','thuy san|det may|chan nuoi|aquaculture|textiles?'],
 ['air','Hàng không và sân bay','pb','roa:2 margin:0','revenueGrowth','P/B tham chiếu; kiểm tra EV/EBITDAR và thuê tàu bay hoặc DCF sân bay.','VJC HVN ACV SCS','hang khong|airlines?|airports?'],
 ['plastic','Nhựa và bao bì','pe','roe:10 cfoSales:0','profitGrowth','Đối chiếu giá hạt nhựa, biên gộp và dòng tiền.','BMP NTP DHC INN','nhua|bao bi|plastics?|packaging']
];
export const fields={nim:'NIM',npl:'Nợ xấu',llr:'Bao phủ nợ xấu',roic:'ROIC',ebitdaGrowth:'EBITDA hoạt động TTM YoY',roe:'ROE',roa:'ROA',margin:'Biên LN ròng',debtEquity:'Nợ vay/VCSH',cfoSales:'CFO/DT lũy kế',profitGrowth:'LN TTM YoY',revenueGrowth:'DT TTM YoY'};
// Research bands are [lower, upper); exit percentile is inclusive.
const playbooks=[
 {name:'Chất lượng tài chính',ids:['bank','insurance'],entry:25,exit:90},
 {name:'Phục hồi chu kỳ',ids:['broker','steel','oil','chem','shipping','export','air'],entry:20,exit:80},
 {name:'Chiết khấu tài sản',ids:['housing','industrial-land','rubber'],entry:20,exit:85},
 {name:'Tăng trưởng có lợi nhuận',ids:['tech','retail','pharma'],entry:35,exit:90},
 {name:'Hiệu quả vốn và dòng tiền',ids:['port','build','quarry','consumer','utilities','plastic'],entry:25,exit:85}
];
export const policies=profiles.map(([id,name,metric,rules,momentum,note,symbols,match])=>({
 id,name,metric,note,playbook:playbooks.find(b=>b.ids.includes(id)),symbols:symbols.split(' '),match:new RegExp(match),momentum:momentum.split(' '),
 rules:rules.split(' ').map(spec=>{const [field,v]=spec.split(':');const limit=v.startsWith('<');return {field,limit,value:limit?Number(v.slice(1))/(field==='debtEquity'?1:100):Number(v)/100};})
}));
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d');
export function resolveSector(symbol,industry='',form=''){
 const formKey={BANK:'bank',SECURITIES:'broker',INSURANCE:'insurance'}[form];
 if(formKey)return policies.find(p=>p.id===formKey);
 const exact=policies.find(p=>p.symbols.includes(symbol));
 // A coarse group such as construction materials cannot distinguish steel from stone.
 const label=normalize(industry);
 const matches=policies.filter(p=>p.match.test(label));
 if(/vat lieu xay dung|construction materials/.test(label)&&matches.every(p=>p.id==='build'))return exact??null;
 if(exact&&(!matches.length||matches.some(p=>p===exact)))return exact;
 if(matches.length===1)return matches[0];
 return exact??null;
}
export function ruleText(r){return fields[r.field]+' '+(r.limit?(r.field==='debtEquity'?'≤ '+r.value+'×':'≤ '+(r.value*100)+'%'):r.value===0?'> 0%':'≥ '+(r.value*100).toFixed(1)+'%');}
export function passesRule(rule,value){
 if(!Number.isFinite(value))return null;
 if(rule.limit)return value>=0&&value<=rule.value;
 return rule.value===0?value>0:value>=rule.value;
}
export function sectorSignal(profile,p,data={}){
 if(!profile)return {m:null,quality:null,state:'Thiếu dữ liệu',detail:'Chưa xác định ngành',missing:['Ngành']};
 const missing=[],failed=[];
 for(const r of profile.rules){
  const v=data[r.field];
  if(!Number.isFinite(v))missing.push(fields[r.field]);
  else if(!passesRule(r,v))failed.push(ruleText(r));
 }
 const growth=profile.momentum.map(k=>data[k]);
 for(const k of profile.momentum)if(!Number.isFinite(data[k]))missing.push(fields[k]);
 const m=growth.every(Number.isFinite)?growth.reduce((a,b)=>a+b,0)/growth.length:null;
 const quality=missing.length?null:failed.length===0;
 const state=p==null||!Number.isFinite(p)||quality==null?'Thiếu dữ liệu':p<10||p<50&&(!quality||m<=0)?'Cheap but risky':p<profile.playbook.entry&&quality&&m>0?'Accumulation candidate':p>=75?'Overvalued':'Fair value';
 const detail=[...missing.map(k=>'Thiếu '+k),...failed.map(k=>'Chưa đạt '+k)];
 return {m,quality,state,missing,detail:detail.join(' · ')||'Đủ chỉ tiêu ngành'};
}
import {released} from '../hold/publication.mjs';
export function snapshotInputs(row,asOf){
 const b=row.bundle,f=b?.fiscalDetails,age=(Date.parse(asOf)-Date.parse(f?.date))/864e5;
 const fiscal=released(f,asOf)&&f.date===b.fiscalDate&&age>=0&&age<=200?f.values:{};
 const read=key=>{
  const item=b?.ratios?.[key];
  const period=item?{...item,publicationDate:item.publicationDate??(item.date===f?.date?f?.publicationDate:null)}:f;
  return released(period,asOf)?row.fund?.[key]:null;
 };
 return {...fiscal,roe:read('roe'),roa:read('roa')};
}

export function peerReference(snaps,target){
 if(!target.profile||!target.key)return {median:null,count:0};
 const values=snaps.filter(s=>s.profile===target.profile&&s.row.symbol!==target.row.symbol)
  .map(s=>s.row.val?.[target.key]).filter(v=>Number.isFinite(v)&&v>0).sort((a,b)=>a-b);
 const n=values.length;
 return {count:n,median:n>=3?(values[(n-1)>>1]+values[n>>1])/2:null};
}

// Compare the newest fiscal observation to prior fiscal periods of the same issuer.
export function fiscalComparison(rows,key,years){
 const observations=rows.filter(r=>Number.isFinite(r.values[key])).sort((a,b)=>a.date.localeCompare(b.date));
 const last=observations.pop();
 if(!last)return {last:null,median:null,count:0};
 const firstYear=Number(last.date.slice(0,4))-years,from=String(firstYear)+last.date.slice(4);
 const prior=observations.filter(r=>r.date>=from&&r.date<last.date&&(key!=='cfoSales'||r.date.slice(5,7)===last.date.slice(5,7))&&r.codes?.[key]===last.codes?.[key]);
 const values=prior.map(r=>r.values[key]).sort((a,b)=>a-b),count=values.length;
 const firstCovered=prior.length&&Date.parse(prior[0].date)-Date.parse(from)<=100*864e5;
 const required=key==='cfoSales'?years:years*3;
 return {last,count,median:count>=required&&firstCovered?(values[(count-1)>>1]+values[count>>1])/2:null};
}
