import {CashBoard} from '../research/CashBoard.jsx';
import {cashScreen} from '../recommend/cash-structure';
import {Income} from '../research/Income.jsx';
import {incomeCoverage,cashCoverage} from './income-coverage.mjs';
import {useEffect,useMemo,useRef,useState} from 'react';
import {holdEvidence} from '../recommend/fundamentals.mjs';
import {dividendMatch,dividendRead,loadDividends,priceDay,usableQuote} from './dividends.mjs';
import {positionPlan} from './position-plan.mjs';
import {validPacket} from './calendar-packet';
import {readRecord,writeRecord} from './storage.mjs';
import {today} from './catalog.mjs';
import './dividends.css';

const amount=n=>n>0?Math.round(n).toLocaleString('vi-VN')+' đ':'—';
const date=d=>d?.split('-').reverse().join('/')??'—';
const pct=n=>Number.isFinite(n)?n.toFixed(2)+'%':'—';
const kind={DIVIDEND:'Tiền mặt',STOCKDIV:'Cổ tức CP',KINDDIV:'CP thưởng'};
const initial={query:'',minYield:'',minCash:'',regular:false,value:false,kind:'all',sort:'soon'};
const eventText=e=>kind[e.type]+' · '+(e.type==='DIVIDEND'?amount(e.amount)+'/CP':pct(e.amount));

function DividendRow({row,onOpen}){
  const {symbol,read:d,packet,evidence,missing,feed,value}=row;
  const [planning,open]=useState(false);
  const plan=useMemo(()=>value&&feed?positionPlan(feed,evidence):null,[value,feed,evidence]);
  const next=d.next;
  const [annual,setAnnual]=useState('');
  const year=Number(d.day.slice(0,4));
  const ratio=cashCoverage(annual,year);
  return <article className="income-row">
    <header>
      <button className="rc-ticker" onClick={()=>onOpen(symbol)}>{symbol}</button>
      <b>{amount(d.price)}</b><small>{d.price?date(d.day):d.cash12?'Thiếu giá gốc':'Chưa có giá'}</small>
      <small>{evidence?.sectorName}</small>
    </header>
    <div>
      <small>Tiền mặt 12 tháng</small>
      <b className="income-yield">{pct(d.yieldPct)}</b>
      <span>{amount(d.cash12)} / CP</span>
      {d.yieldPct>=10&&<small className="income-warn">Tỷ suất cao · kiểm tra cổ tức đặc biệt và rủi ro giảm giá</small>}
      <div className="income-years" aria-label="Năm có quyền tiền mặt">{d.annual.slice().reverse().map(a=>
        <span key={a.year} title={a.year+(a.observed?' · Có quyền tiền mặt':' · Chưa ghi nhận')} className={a.observed?'observed':''}>{String(a.year).slice(2)}</span>)}</div>
      <small>{d.regular?'Đều 3 năm liên tiếp':'Chưa đủ chuỗi 3 năm'}</small>
    </div>
    <div>
      <small>Không hưởng quyền sắp tới</small>
      {next?<><b>{date(next.date)} · còn {d.upcoming} ngày</b>
        {d.events.filter(e=>e.date===next.date).map(e=><span key={e.key}>{eventText(e)}{e.paidOn?' · trả '+date(e.paidOn):''}</span>)}
        {next.type==='DIVIDEND'&&d.price>0&&next.amount>0&&<small>Riêng đợt này ≈ {pct(100*next.amount/d.price)} giá gốc</small>}</>:
        <span>Chưa có lịch mới</span>}
      {d.pending.map(e=><small className="income-warn" key={e.key}>Đã qua ngày quyền · lịch trả {date(e.paidOn)} · {amount(e.amount)}/CP</small>)}
      {(d.warnings.length>0||packet.priceError)&&<small className="income-warn">{[...d.warnings,packet.priceError].filter(Boolean).join(' · ')}</small>}
    </div>
    <div>
      <small>Chất lượng và định giá</small>
      <span>{row.coverage.text}</span>
      {evidence?<><b className={value?'positive':''}>{value?'Đạt · trong trần ngành':!evidence.quality?'Chưa đạt chất lượng':!d.cash12?'Thiếu cổ tức tiền mặt':'Ngoài trần hoặc lệch phiên'}</b>
        <span>{evidence.metric==='pe'?'P/E':'P/B'} {evidence.multiple.toFixed(2)}× · {evidence.basis} {evidence.reference.toFixed(2)}×</span>
        <small>{evidence.qualityFailures?.[0]||evidence.cycle}</small>
        {plan&&<small>MA20 tháng · {plan.M?.zone?.map(amount).join(' – ')||plan.M?.reason||plan.reason}</small>}
      </>:<span>{missing||'Cần đồng bộ cơ bản và giá'}</span>}
    </div>
    <details className="research" onToggle={e=>{if(e.currentTarget.open)open(true);}}><summary>Kế hoạch thu nhập · {symbol}</summary>{planning&&<Income d={d}/>}</details>
    <details>
      <summary>{d.events.length} sự kiện · tiền, cổ tức CP và CP thưởng</summary>
      {d.cash12>0&&<p>12 tháng · Khoản đặc biệt ghi rõ trong thông báo {d.special12?amount(d.special12):'0 đ'} · Phần còn lại {amount(d.cash12-d.special12)}. Kiểm tra ghi chú từng đợt.</p>}
      {row.coverage.corporate&&<div>
        <label>Đối chiếu dòng tiền tự do {year-3}–{year-1} · mỗi dòng gồm năm, CFO, chi đầu tư, cổ tức đã trả (tỷ đồng)
          <textarea style={{display:'block',maxWidth:'100%'}} rows={3} placeholder={(year-3)+', 200, 60, 90'} value={annual} onChange={e=>setAnnual(e.target.value)}/>
        </label>
        <small>{ratio==null?'Nhập đủ 3 năm từ BCTC, chi đầu tư và cổ tức theo số dương. Dữ liệu nhập tạm.':
          'Tổng (CFO − chi đầu tư) / cổ tức = '+ratio.toFixed(2)+'× · '+(ratio>=1?'Đủ bao phủ trong ba năm':'Dòng tiền tự do thấp hơn khoản chi trả')}</small>
      </div>}
      {d.events.map(e=><div className="income-history" key={e.key}>
        <b>{date(e.date)} · {eventText(e)}</b>
        <span>{e.note}</span>
        <small>Công bố {date(e.disclosed)}{e.paidOn?' · lịch trả '+date(e.paidOn):''}</small>
      </div>)}
      {packet.url?.startsWith('https://api-finfo.vndirect.com.vn/')&&<a href={packet.url} target="_blank" rel="noreferrer">Đối chiếu lô sự kiện VNDirect</a>}
      <small>Cập nhật {new Date(packet.stamp).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</small>
    </details>
  </article>;
}

function DividendScan({settings,symbols,companies,feeds,apiKey,financials,missing,onOpen,disabled,membership,screen,structure}){
  const [packets,setPackets]=useState({}),[filter,setFilter]=useState(initial);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[limit,setLimit]=useState(12);
  const controller=useRef(null);
  // DividendScan được tạo lại khi rổ đổi (key của component).
  const scope=useRef(symbols).current;
  useEffect(()=>()=>controller.current?.abort(),[]);
  useEffect(()=>{
    let active=true;
    const restore=async()=>{
      const day=feeds.VNINDEX?.sessionDate||priceDay();
      const saved=await Promise.all(scope.map(async s=>[s,await readRecord('income:'+s)]));
      if(active&&!controller.current)setPackets(Object.fromEntries(saved.filter(([,p])=>validPacket(p,day))));
    };
    void restore();
    window.addEventListener('tplus-income',restore);
    return ()=>{active=false;window.removeEventListener('tplus-income',restore);};
  },[scope,feeds.VNINDEX?.sessionDate]);
  const change=patch=>{setFilter(prev=>({...prev,...patch}));setLimit(12);};
  const scan=async()=>{
    if(busy)return;
    const stop=new AbortController();
    controller.current=stop;
    setBusy(true);setError('');setLimit(12);
    try{
      await loadDividends(symbols,companies,{apiKey,signal:stop.signal,quoteDay:structure?feeds.VNINDEX?.sessionDate:undefined},async batch=>{
        setPackets(old=>({...old,...batch}));
        await Promise.all(Object.entries(batch).map(([s,p])=>writeRecord('income:'+s,{rows:p.rows,asOf:p.asOf,stamp:p.stamp,quote:p.quote})));
      });
    }catch(e){
      setError(stop.signal.aborted?'Đã dừng. Bấm quét lại để dùng các lô còn trong bộ nhớ đệm.':
        e.status===400?'Cần khởi động lại máy chủ Node nếu vừa nâng cấp. '+e.message:e.message);
    }finally{controller.current=null;setBusy(false);window.dispatchEvent(new Event('tplus-income'));}
  };
  const day=today(),cutoff=priceDay();
  const data=useMemo(()=>Object.entries(packets).map(([symbol,packet])=>{
    const q=companies[symbol]?.quote;
    const quote=usableQuote(q,day)&&q.date<=cutoff&&(!packet.quote||q.date>=packet.quote.date)?q:packet.quote;
    const read=dividendRead(packet.rows,symbol,quote,day);
    const evidence=financials[symbol];
    const value=!!(evidence?.quality&&evidence.day===read.day&&evidence.ratio>0&&evidence.ratio<=1&&
      read.price>0&&read.price<=evidence.valueCeiling&&read.cash12>0);
    return {symbol,packet,read,evidence,value,coverage:incomeCoverage(companies[symbol],read,{name:evidence?.sectorName}),feed:feeds[symbol],missing:missing[symbol]};
  }),[packets,companies,feeds,day,cutoff,financials,missing]);
  const study=useMemo(()=>structure&&!busy?(screen??cashScreen(symbols,feeds,companies,packets,membership??{},Date.now(),settings)):null,
    [structure,busy,screen,symbols,feeds,companies,packets,membership,settings]);
  const checkedDates=[...new Set(data.map(r=>r.packet.asOf))].sort();
  const shown=data.filter(row=>dividendMatch(row,filter)).sort((a,b)=>{
    const first=filter.sort==='soon'?(a.read.upcoming??1e5)-(b.read.upcoming??1e5):
      filter.sort==='cash'?(b.read.cash12??0)-(a.read.cash12??0):0;
    return first||(b.read.yieldPct??0)-(a.read.yieldPct??0)||a.symbol.localeCompare(b.symbol);
  });
  return <section className="panel income-panel" aria-label="Cổ tức và tích sản">
    <div className="income-head">
      <div><h3>Cổ tức và tích sản</h3>
        <p>Lịch quyền VNDirect · {symbols.length} mã · {checkedDates.length?'kiểm tra '+checkedDates.map(date).join(', '):'chưa có lịch cho phiên này'}. Chỉ quét khi bạn chọn.</p></div>
      <button className={'button '+(busy?'stop':'primary')} disabled={!busy&&(disabled||!symbols.length)}
        onClick={busy?()=>controller.current?.abort():scan}>{busy?'Dừng quét cổ tức':'Quét cổ tức'}</button>
    </div>
    {study&&<CashBoard screen={study} onOpen={onOpen}/> }
    <p>Giá thường điều chỉnh vào ngày giao dịch không hưởng quyền. Mua từ ngày này không nhận đợt đó. Lịch trả có thể thay đổi.</p>
    <details><summary>Cách tính tỷ suất và các giới hạn</summary>
      <p>Cộng tiền trước thuế trên mỗi CP theo ngày không hưởng quyền trong 12 tháng đến ngày giá. Quy đổi phần trước các đợt cổ tức CP và CP thưởng về số CP mới rồi chia giá đóng cửa gốc (tối đa 7 ngày). Chưa điều chỉnh các quyền mua, tách hoặc gộp khác. Dấu — là thiếu căn cứ.</p>
      <p>Các năm sáng màu có ít nhất một quyền tiền mặt. Đều nghĩa là có quyền trong cả ba năm dương lịch đã kết thúc, không xác nhận tiền đã về tài khoản. Chỉ lấy lịch quyền đã công bố. Tỷ suất quá khứ không đảm bảo khoản trả mới.</p>
      <p>Để xét giá và chất lượng, đồng bộ cơ bản và OHLCV cùng phiên. Cần có tiền mặt 12 tháng, qua kiểm tra ngành và chu kỳ, giá và bội số trong trần tham chiếu. Đối chiếu thêm dòng tiền, lợi nhuận và công bố của doanh nghiệp trước khi mua.</p>
    </details>
    {error&&<p role="alert" className="income-warn">{error}</p>}
    {(busy||data.length>0)&&<div className="income-stats" role="status">
      <span>Đã kiểm tra <b>{data.length}/{symbols.length}</b></span>
      <span>Có lịch <b>{data.filter(r=>r.read.events.length).length}</b></span>
      <span>Có tỷ suất <b>{data.filter(r=>r.read.yieldPct!=null).length}</b></span>
      <span>Đều 3 năm <b>{data.filter(r=>r.read.regular).length}</b></span>
      <span>GDKHQ trong 30 ngày <b>{data.filter(r=>r.read.upcoming!=null&&r.read.upcoming<=30).length}</b></span>
    </div>}
    <div className="income-filters">
      <label>Mã<input value={filter.query} placeholder="VNM" onChange={e=>change({query:e.target.value})}/></label>
      <label>Lịch quyền<select aria-label="Lịch quyền" value={filter.kind} onChange={e=>change({kind:e.target.value})}>
        <option value="all">Tất cả</option><option value="soon">GDKHQ trong 30 ngày</option>
        <option value="pay">Đã qua quyền, chờ trả tiền</option><option value="cash">Tiền mặt 12 tháng</option>
        <option value="stock">Cổ tức CP 12 tháng hoặc sắp tới</option></select></label>
      <label>Tỷ suất tối thiểu (%)<input type="number" min="0" step=".5" placeholder="5" value={filter.minYield} onChange={e=>change({minYield:e.target.value})}/></label>
      <label>Tiền tối thiểu (đ/CP)<input type="number" min="0" step="100" placeholder="2000" value={filter.minCash} onChange={e=>change({minCash:e.target.value})}/></label>
      <label>Sắp xếp<select value={filter.sort} onChange={e=>change({sort:e.target.value})}>
        <option value="soon">Gần ngày quyền</option><option value="yield">Tỷ suất cao</option><option value="cash">Tiền/CP cao</option></select></label>
      <label><input type="checkbox" checked={filter.regular} onChange={e=>change({regular:e.target.checked})}/>Đều 3 năm</label>
      <label><input type="checkbox" checked={filter.value} onChange={e=>change({value:e.target.checked})}/>Đạt chất lượng và định giá ngành</label>
    </div>
    {!!data.length&&<p>{shown.length} mã khớp · {data.filter(r=>r.evidence).length} mã đủ dữ liệu đối chiếu ngành.</p>}
    {shown.slice(0,limit).map(r=><DividendRow key={r.symbol} row={r} onOpen={onOpen}/>)}
    {shown.length>limit&&<button className="button ghost" onClick={()=>setLimit(n=>n+20)}>Xem thêm · còn {shown.length-limit} mã</button>}
  </section>;
}

export function DividendBoard({settings,symbols,companies,feeds,membership,financials,missing,apiKey,onOpen,disabled,structure=false,screen=/** @type {import('../recommend/cash-structure').CashScreen | undefined} */(undefined)}){
  const snapshot=useMemo(()=>{
    if(financials)return {financials,missing};
    const day=feeds.VNINDEX?.sessionDate??Object.values(companies).map(b=>b.quote?.date).filter(Boolean).sort().at(-1);
    const gaps={};
    return {financials:day?holdEvidence(companies,membership,feeds,day,gaps):{},missing:gaps};
  },[companies,membership,feeds,financials,missing]);
  return <DividendScan settings={settings} key={symbols.join(',')} {...snapshot} symbols={symbols} companies={companies}
    feeds={feeds} apiKey={apiKey} onOpen={onOpen} disabled={disabled} membership={membership} structure={structure} screen={screen}/>;
}
