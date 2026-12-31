import {autoValues} from './automatic.mjs';
import {useState} from 'react';
import {business,returns,monthly,names,presets,review,intrinsic} from './value.mjs';
import {ledger} from '../research/portfolio.mjs';
import {vnd} from '../decision/InvestmentRead';
import {fmt} from '../edge/fit-store.mjs';

const labels={growth:'Tăng trưởng %',ke:'Chi phí vốn chủ %',wacc:'WACC %',terminal:'Tăng dài hạn %',dilution:'Pha loãng năm %',fcff:'FCFF / CP',fcfe:'FCFE / CP',debt:'Nợ ròng / CP',ebitda:'EBITDA / CP',ev:'EV/EBITDA ×',
 receivable:'Phải thu YoY %',stock:'Tồn kho YoY %',coverage:'Trả lãi ×',exception:'LN bất thường %'};
function Inputs({data,set,fields,change}){
 return <div className="ql-line">{Object.entries(fields).map(([k,label])=><label key={k}>{label}
  <input type="number" step="any" value={data[k]??''} onChange={e=>{const v=e.target.value===''?null:+e.target.value;if(change)change(k,v);else set({...data,[k]:v});}}/></label>)}</div>;
}
const unit=(k,v)=>k==='eps'?vnd(v):['debtEquity','inventoryTurnover'].includes(k)?fmt(v,'×'):fmt(Number.isFinite(v)?v*100:null);
export function ValuePanel({t,plan,demo,day,fact,model,message}){
 const [manual,set]=useState({});
 const automatic=autoValues(fact,model,t.series[0]?.date);
 const data={...presets,...automatic,...manual};
 const {fields,warnings,years}=business(t,data),cases=returns(t,data);
 const held=ledger(localStorage.getItem('tplus-ledger-v1-'+(demo?'demo':'live'))??'',day);
 const shares=held.stocks?.find(s=>s.symbol===t.symbol)?.qty;
 const models=intrinsic(t,data);
 return <details><summary>Định giá nội tại và kiểm tra luận điểm · {warnings.length} cảnh báo</summary>
 <p><strong>{held.error?'Cần kiểm tra sổ':review(t,plan,shares,warnings)}</strong> · {t.group.join(' · ')||'Chưa xác nhận phong cách'} · đánh giá lại tại {vnd(plan?.stop)} đ hoặc khi báo cáo xấu đi.</p>
 {warnings.map(w=><p className="amber-text" key={w}>{w}</p>)}
 <p>{t.policy??'Chưa rõ ngành'} · {years}/5 mốc cùng quý, TTM. Cần ít nhất 3 mốc cho trung bình và độ lệch chuẩn. Thiếu dữ liệu có thể làm mất cảnh báo.</p>
 <div className="ql-scroll"><table><thead><tr>{['Chỉ tiêu','Hiện tại','Năm trước','Số năm','Trung bình','Độ lệch chuẩn'].map(h=><th key={h}>{h}</th>)}</tr></thead>
 <tbody>{fields.map(r=><tr key={r.k}><td>{names[r.k]}</td><td>{unit(r.k,r.v)}</td><td>{unit(r.k,r.prior)}</td><td>{r.n}</td><td>{unit(r.k,r.avg)}</td><td>{unit(r.k,r.sigma)}</td></tr>)}</tbody></table></div>
 {!demo&&<>
 <p>{message} · {t.symbol} · Kỳ {t.series[0]?.date??'chưa có'} · Giá gốc {vnd(fact?.price)} đ.</p>
 {fact&&<div className="ql-metrics">{Object.entries({pe:'P/E tính lại',pb:'P/B tính lại',roe:'ROE',profitGrowth:'Tăng LN',...(t.financial?{npl:'Nợ xấu'}:{ev:'EV/EBITDA hoạt động'})}).map(([k,label])=>{
  const ref=fact.reference[k],value=n=>['roe','profitGrowth','npl'].includes(k)?fmt(Number.isFinite(n)?n*100:null):fmt(n,'×');
  return <span key={k}>{label}<b>{value(fact[k])}</b>Trung vị {ref.n} mã khác · {value(ref.median)}</span>;
 })}</div>}
 <p>VNDirect · Tính lại theo giá gốc phiên {day}, EPS TTM hoặc vốn chủ và CP lưu hành cuối quý. Trung vị cần ≥3 mã khác cùng ngành, mẫu báo cáo và kỳ. Có thể khác P/E, P/B nguồn công bố.</p>
 <p>Tự tính từ API · {Object.keys(automatic).filter(k=>!(k in manual)).map(k=>labels[k]).join(' · ')||'Chưa đủ dữ liệu'}</p>
 {model?.notes.map(note=><p key={note}>{note}</p>)}
 <p>Ước tính từ bốn quý. FCFF lấy CFO trừ chi mua TSCĐ cộng lãi đã trả sau thuế. FCFE lấy CFO trừ chi mua TSCĐ cộng vay ròng. EV/EBITDA dùng trung vị ngành. Lãi suất, tăng trưởng và pha loãng là giả định.</p>
 </>}
 <p>Ghi đè thủ công · {Object.keys(manual).map(k=>labels[k]).join(' · ')||'Chưa có'}. Đổi mã sẽ đặt lại. <button onClick={()=>set({})}>Khôi phục số tự tính</button></p>
 <Inputs fields={labels} data={data} change={(k,v)=>set(old=>({...old,[k]:v}))}/>
 <p>Chiết khấu 5 năm rồi tính giá trị cuối kỳ. FCFE và cổ tức dùng chi phí vốn chủ, FCFF dùng WACC rồi trừ nợ ròng. Thu nhập thặng dư và P/B dùng cùng giả định ROE ổn định nên chỉ tính một luận điểm. Ẩn mô hình thiếu đầu vào, giá trị không dương hoặc tăng dài hạn sau pha loãng ≥ suất chiết khấu.</p>
 <div className="ql-metrics">{Object.entries(models).map(([k,v])=><span key={k}>{k}<b>{vnd(v)} đ</b></span>)}</div>
 {!Object.keys(models).length&&<p>Chưa đủ dữ liệu để định giá nội tại.</p>}
 <p>P25 / P50 / P75 × cơ sở đã tăng trưởng (−5 / 0 / +5 đpt), trừ tác động pha loãng. Cộng tiền thường cố định, cắt nửa ở kịch bản thấp. Khi thiếu nguồn chi trả chỉ tính giá. Chưa tính thuế, phí. CAGR là giả định năm.</p>
 {cases.map(c=><div className="ql-metrics" key={c.name}><span>{c.name}<b>{c.five.dividends==null?'Chỉ giá':'Gồm cổ tức'}</b></span>
  {[c.three,c.five].map((r,i)=><span key={i}>{i?5:3} năm · giá {vnd(r.price)} đ · tiền {vnd(r.dividends)}<b>{fmt(r.cagr)} / năm</b></span>)}</div>)}
 {!cases.length&&<p>Chưa có dải định giá hoặc giả định chưa hợp lệ.</p>}
 </details>;
}
export function MonthPlan({rows}){
 const [data,set]=useState({amount:10000000,stock:30,sector:40,min:10,yieldMin:0,months:36});
 const plan=monthly(rows,data);
 return <details><summary>Ngân sách tích sản từng tháng · toàn rổ</summary>
 <Inputs fields={{amount:'Góp mỗi tháng (đ)',months:'Thời hạn (tháng)',stock:'Trần mã %',sector:'Trần ngành %',min:'CAGR 5 năm tối thiểu %',yieldMin:'Yield tối thiểu %'}} data={data} set={set}/>
 <p>Chỉ xét mã qua vùng, biên an toàn, chất lượng và không có cảnh báo tự động. Ưu tiên CAGR cơ sở 5 năm với tăng trưởng 5%, pha loãng 0%. Trần tính trên tiền mới, chưa gồm phí và số dư cũ. Xét lại mỗi tháng.</p>
 {plan&&Number.isInteger(data.months)&&data.months>0?<><p>Tổng góp dự kiến {vnd(data.amount*data.months)} đ · {plan.orders.length} mã tháng này · giữ tiền {vnd(plan.cash)} đ</p>
 {plan.orders.map(r=><p key={r.symbol}>{r.symbol} · {r.industry} · {r.qty} CP · {vnd(r.value)} đ · {fmt(r.cagr)} / năm</p>)}</>:<p>Kiểm tra ngân sách, số tháng và tỷ lệ.</p>}
 </details>;
}
