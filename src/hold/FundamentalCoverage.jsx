import {useMemo} from 'react';
import {metricAvailability,returnCoverage} from './availability.mjs';

const number=(value,digits=2)=>Number.isFinite(value)?value.toLocaleString('vi-VN',{minimumFractionDigits:digits,maximumFractionDigits:digits}):'N/A';
const metricNames={pe:'P/E',pb:'P/B'};
const completionLabels={
 'window-covered':'Đã lấy qua đầu cửa sổ',
 'date-range':'Đã tải theo khoảng ngày',
 'source-end':'Đã tới cuối dữ liệu nguồn',
 'page-limit':'Đã đạt giới hạn trang của một lượt tải',
 interrupted:'Lượt tải bị ngắt',
};

export function FundamentalCoverage({symbols,companies}) {
 const {rows,fields}=useMemo(()=>returnCoverage(symbols,companies),[symbols,companies]);
 return <section className="panel hl-section" aria-label="Độ phủ ROE và ROA">
  <h3>Độ phủ ROE và ROA</h3>
  <p>Phạm vi {symbols.length} mã trong danh sách Hold.</p>
  <div className="hl-coverage-summary">{fields.map(({name,counts,labels})=><div key={name}>
   <strong>{name} · {counts.preferred+counts.fallback+counts.ready}/{symbols.length} mã có kỳ phù hợp</strong>
   <p>{Object.entries(counts).filter(([,count])=>count>0).map(([status,count])=>`${labels[status]} ${count}`).join(' · ')||'Chưa có mã'}</p>
  </div>)}</div>
  <details><summary>Kiểm tra nguồn theo mã</summary><div className="table-scroll"><table>
   <thead><tr><th scope="col">Mã</th><th scope="col">ROE</th><th scope="col">ROA</th></tr></thead>
   <tbody>{rows.map(row=><tr key={row.symbol}><th scope="row">{row.symbol}</th>{['roe','roa'].map(field=>{
    const data=row[field];
    return <td key={field}><b>{data.label}</b>{data.date&&<small>{data.date} · {data.ratioCode}</small>}{data.detail.map(line=><small key={line}>{line}</small>)}</td>;
   })}</tr>)}</tbody>
  </table></div></details>
 </section>;
}

function MultipleWindow({stats,current,loaded}) {
 if(!stats||!loaded)return <span>N/A · chưa tải lịch sử</span>;
 const delta=stats.ready&&current>0?(current/stats.median-1)*100:null;
 return <><b>{stats.ready?number(stats.median)+'× median':'N/A'}</b>
  {delta!=null&&<small>Hiện tại {delta>0?'+':''}{number(delta)}%</small>}
  <small>{stats.n} mẫu dương · {stats.months} tháng</small>
  {!stats.ready&&<small>{stats.reason}</small>}
 </>;
}

export function ValuationHistoryOverview({bundle,valuation}) {
 return <section className="panel hl-section hl-history-overview">
  <h3>P/E, P/B so với median 3 và 5 năm</h3>
  <div className="table-scroll"><table>
   <thead><tr><th scope="col">Chỉ số</th><th scope="col">Hiện tại</th><th scope="col">3 năm</th><th scope="col">5 năm</th></tr></thead>
   <tbody>{['pe','pb'].map(metric=>{
    const current=valuation?.[metric],status=bundle.history?.[metric],coverage=valuation?.stats[metric],own=metricNames[metric],latest=metricAvailability(bundle,metric);
    return <tr key={metric}><th scope="row">{own}</th><td>
     <b>{current!=null?number(current)+'×':'N/A'}</b>
     <small>{latest.date||latest.label}</small>
     {!(current>0)&&<small>{current!=null?'Multiple hiện tại không dương':latest.label}</small>}
    </td>{[3,5].map(years=><td key={years}><MultipleWindow stats={coverage?.[years]} current={current} loaded={!!status||!!coverage?.[years]?.ready}/></td>)}</tr>;
   })}</tbody>
  </table></div>
  {['pe','pb'].map(metric=>{
   const history=bundle.history?.[metric];
   if(!history&&valuation?.stats[metric]?.[3]?.ready)return <p key={metric}>{metricNames[metric]} · đã có thống kê 3 năm từ lượt đồng bộ cơ bản. Tải lịch sử để xem đồ thị.</p>;
   if(!history)return null;
   const latest=history.attempt||history,completion=completionLabels[latest.completion],pages=latest.pages??history.responses?.length??0;
   return <p key={metric}><b>{metricNames[metric]}</b> · {completion||'Lịch sử đã lưu'} · {pages} trang{history.attempt?' · giữ mẫu đã lưu từ lượt trước':''}{history.error?' · '+history.error:''}</p>;
  })}
 </section>;
}
