import {sameStrategy} from '../desk/settings-key';
import {useMemo,useState} from 'react';
import {ArrowRight,ChevronDown} from 'lucide-react';
import {price,type Feed} from '../model';
import type {LedgerRun,Observation} from '../desk/engine';
import {reviewNext,type Review} from '../desk/next-session';

interface Props {
  runs:LedgerRun[];
  feeds:Record<string,Feed>;
  mode:string;
  status?:string;
  onOpen:(symbol:string)=>void;
  preview?:boolean;
  initialRunId?:string;
}

interface ReviewedPlan {row:Observation;review:Review}

const capturedAt=(value:number)=>new Date(value).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
const reachedEntry=(review:Review)=>review.rawTouched??review.touched;
const filters=[
  {id:'all',label:'Tất cả',matches:()=>true},
  {id:'touch',label:'Chạm vùng entry',matches:(r:Review)=>reachedEntry(r)===true},
  {id:'unconfirmed',label:'Chạm vùng · chưa xác nhận',matches:(r:Review)=>reachedEntry(r)===true&&!r.confirmed},
  {id:'trigger',label:'Xác nhận khi đóng phiên',matches:(r:Review)=>r.confirmed===true},
  {id:'cap',label:'Mở cửa vượt cap',matches:(r:Review)=>r.openOverCap===true},
  {id:'ambiguous',label:'SL và TP1 cùng nến',matches:(r:Review)=>r.ambiguous===true},
  {id:'unknown',label:'Chưa hậu kiểm được',matches:(r:Review)=>!r.bar},
];
const otherFilters=[
  {id:'touch-cap',label:'Chạm vùng theo cap',matches:(r:Review)=>r.touched===true},
  {id:'held',label:'Chạm vùng, đóng giữ giá',matches:(r:Review)=>r.held===true},
  {id:'stop',label:'Chạm SL',matches:(r:Review)=>r.stop===true},
  {id:'above',label:'Có giá vượt cap',matches:(r:Review)=>r.above===true},
  {id:'above-before',label:'Vượt cap trước ghi nhận xác nhận',matches:(r:Review)=>r.aboveBeforeConfirm===true},
];

const confirmationText:Record<NonNullable<Review['confirmation']>,string>={
  WAIT_CLOSE:'Nến D đang chạy. Chờ đóng phiên để đọc xác nhận.',
  NO_COMPARABLE_LOG:'Chưa có lượt ghi nhận cuối phiên khớp nguồn, cấu hình và bộ mốc của kế hoạch.',
  NOT_TRIGGERED:'Nhật ký cuối phiên khớp kế hoạch. Trigger kỹ thuật của playbook chưa đạt.',
  TRIGGERED:'Nhật ký cuối phiên khớp kế hoạch. Trigger kỹ thuật của playbook đã đạt.',
  CONFLICT:'Các lượt ghi nhận cuối phiên khớp kế hoạch cho trạng thái trigger khác nhau. Chưa thể kết luận đã xác nhận.',
};

function priceFacts(row:Observation,review:Review){
  const cap=Math.min(row.entryHigh??Infinity,row.maxBuy??Infinity);
  const opening=review.openOverCap?
    `Giá mở ${price(review.bar?.open)} vượt trần vùng mua ${price(cap)}.`:
    `Giá mở ${price(review.bar?.open)} bằng hoặc thấp hơn trần vùng mua ${price(cap)}.${review.above?` Giá cao nhất ${price(review.bar?.high)} đã vượt trần.`:''}`;
  const overlap=review.touched?'Biên nến đã giao phần entry nằm trong trần mua.':reachedEntry(review)?'Biên nến đã giao vùng entry ở phía trên trần mua.':'Biên nến chưa giao vùng entry gốc.';
  const barriers=review.ambiguous?'SL và TP1 cùng nằm trong biên nến. Chưa xác định mốc nào đến trước.':[
    review.stop?'Biên giá đã tới hoặc xuyên SL.':'Biên giá chưa tới SL.',
    review.target?'Biên giá đã tới hoặc vượt TP1.':'Biên giá chưa tới TP1.',
  ].join(' ');
  return [opening,overlap,barriers];
}

function PlanReviewRow({row,review,canOpen,onOpen}:{row:Observation;review:Review;canOpen:boolean;onOpen:(symbol:string)=>void}){
  const {frozen}=row;
  const cap=Math.min(row.entryHigh??Infinity,row.maxBuy??Infinity);
  const facts=review.bar?priceFacts(row,review):[];
  return <article className="next-plan" aria-label={`Hậu kiểm ${row.symbol}`}>
    <div className="next-plan-overview">
      <div className="next-plan-id">
        {canOpen?<button type="button" className="ticker" onClick={()=>onOpen(row.symbol)}>{row.symbol}<ArrowRight size={14} aria-hidden="true"/></button>:<strong>{row.symbol}</strong>}
        <b>{frozen?.name}</b>
        <small>Gốc {row.session} · {row.source}</small>
      </div>
      <dl className="next-plan-levels" aria-label="Mốc đã lưu, nghìn VNĐ">
        <div><dt>Entry gốc</dt><dd>{price(row.entryLow)}–{price(row.entryHigh)}</dd></div>
        <div><dt>Trần vùng mua</dt><dd>{price(Number.isFinite(cap)?cap:null)}</dd></div>
        <div><dt>SL</dt><dd>{price(row.stop)}</dd></div>
        <div><dt>TP1</dt><dd>{price(row.target)}</dd></div>
      </dl>
      <div className="next-plan-result">
        <small>{review.session?`Phiên ${review.session}`:'Chưa có phiên đối chiếu'}{review.closed===false?' · Đang chạy':review.closed?' · Đã chốt':''}</small>
        <strong>{review.label}</strong>
        <div className="next-plan-badges">
          {review.openOverCap&&<span className="next-plan-caution">Mở vượt cap</span>}
          {review.touched&&<span>Chạm vùng theo cap</span>}
          {!review.touched&&reachedEntry(review)&&<span className="next-plan-caution">Chạm entry ngoài cap</span>}
          {review.confirmed&&<span className="next-plan-confirmed">Có xác nhận đóng phiên</span>}
          {review.confirmation==='NOT_TRIGGERED'&&<span>Trigger chưa đạt</span>}
          {review.confirmation==='NO_COMPARABLE_LOG'&&<span>Thiếu nhật ký xác nhận</span>}
          {review.confirmation==='CONFLICT'&&<span className="next-plan-caution">Nhật ký mâu thuẫn</span>}
        </div>
      </div>
    </div>
    <details className="next-plan-evidence">
      <summary>Chi tiết hậu kiểm <ChevronDown size={15} aria-hidden="true"/></summary>
      <div className="next-plan-evidence-grid">
        <div>
          <h4>Dữ liệu phiên kế</h4>
          {review.bar?<>
            <dl className="next-plan-levels" aria-label="OHLC phiên kế, nghìn VNĐ">
              <div><dt>Mở</dt><dd>{price(review.bar.open)}</dd></div>
              <div><dt>Cao</dt><dd>{price(review.bar.high)}</dd></div>
              <div><dt>Thấp</dt><dd>{price(review.bar.low)}</dd></div>
              <div><dt>Đóng{review.closed===false?' tạm tính':''}</dt><dd>{price(review.bar.close)}</dd></div>
            </dl>
            <ul>{facts.map(fact=><li key={fact}>{fact}</li>)}
              {review.confirmation&&<li>{confirmationText[review.confirmation]}</li>}
              {review.aboveBeforeConfirm&&<li>Giá từng vượt cap trước lần ghi nhận xác nhận ở giá đóng.</li>}
            </ul>
          </>:<p>{review.label}.</p>}
        </div>
        <div>
          <h4>Khi lập kế hoạch</h4>
          <p><b>{row.action}</b> · Giá đóng {price(row.price)}</p>
          <p>{row.reason}</p>
          {frozen?.trigger&&<p><b>Trigger</b> · {frozen.trigger}</p>}
          {frozen?.invalidation&&<p><b>Điều kiện hủy</b> · {frozen.invalidation}</p>}
          {frozen?.remaining!=null&&<p>Còn {frozen.remaining} phiên theo thời hạn gốc tại lúc lưu.</p>}
          {Number.isFinite(cap)&&cap!==row.maxBuy&&<p>Cap gốc theo ticket {price(row.maxBuy)}. Trần vùng mua {price(cap)} lấy theo đỉnh entry.</p>}
          <small>{frozen?.recordedDate&&`Ghi nhận ${frozen.recordedDate} · `}{row.source} · {capturedAt(row.fetchedAt)}</small>
          {frozen?.key&&<p className="next-plan-id-code">{frozen.key}</p>}
        </div>
      </div>
    </details>
  </article>;
}

export function NextSessionBoard({runs,feeds,mode,status,onOpen,preview=false,initialRunId}:Props){
  const [selection,setSelection]=useState(initialRunId??'');
  const [filter,setFilter]=useState('all');
  const closed=useMemo(()=>runs.filter(r=>r.mode===mode&&r.phase==='CLOSED')
    .sort((a,b)=>b.observedAt-a.observedAt),[runs,mode]);
  const origins=closed.filter(r=>r.rows.some(row=>row.frozen));
  const run=origins.find(r=>r.id===selection)??origins[0];
  const rows=useMemo<ReviewedPlan[]>(()=>{
    if(!run)return [];
    const plans=run.rows.filter(row=>row.frozen);
    const symbols=new Set(plans.map(row=>row.symbol));
    const subsequent=new Map<string,Observation[]>();
    for(const other of closed){
      if(other.observedDate<=run.observedDate||!sameStrategy(other.settingsKey,run.settingsKey)||other.version!==run.version)continue;
      for(const row of other.rows){
        if(!symbols.has(row.symbol)||!row.frozen||row.session!==other.observedDate)continue;
        const list=subsequent.get(row.symbol)??[];
        list.push(row);
        subsequent.set(row.symbol,list);
      }
    }
    return plans.map(row=>({row,review:reviewNext(row,feeds[row.symbol],feeds.VNINDEX,subsequent.get(row.symbol))}));
  },[run,closed,feeds]);
  const addRows=(group:(typeof filters)[number])=>({...group,items:rows.filter(({review})=>group.matches(review))});
  const groups=filters.map(addRows),moreGroups=otherFilters.map(addRows);
  const visible=[...groups,...moreGroups].find(group=>group.id===filter)?.items??rows;
  const filterButton=(group:(typeof groups)[number])=><button type="button" key={group.id} aria-pressed={filter===group.id} onClick={()=>setFilter(group.id)}>
    {group.label}<span>{group.items.length}</span>
  </button>;
  return <section className="panel workspace-panel next-session-board">
    <h2>{preview?'Hậu kiểm kế hoạch · DEMO':'Kế hoạch đã lưu cho phiên kế'}</h2>
    <p>{preview?'Mẫu đối chiếu có nến phiên kế và trạng thái xác nhận. Dữ liệu DEMO nằm ngoài nhật ký.':'Sau phiên, quét khi nến ngày đã chốt để lưu kế hoạch. Cập nhật giá sau phiên kế để đối chiếu với các mốc đã lưu.'}</p>
    {status&&<small role="status">{status}</small>}
    {!run?<p>Chưa có kế hoạch đã lưu trong chế độ {mode==='demo'?'DEMO':'live'}.</p>:<>
      <label className="next-plan-run">Lượt lập kế hoạch<select value={run.id} onChange={event=>setSelection(event.target.value)}>
        {origins.map(origin=><option key={origin.id} value={origin.id}>{capturedAt(origin.observedAt)} · {origin.rows.filter(row=>row.frozen).length}/{origin.rows.length} mã có kế hoạch · {origin.partial?'Mẫu một phần':'Đủ danh sách quét'}</option>)}
      </select></label>
      <div className="next-plan-filters" role="group" aria-label="Lọc kết quả hậu kiểm">
        {groups.map(filterButton)}
      </div>
      <details className="next-plan-extra"><summary>Bộ lọc khác</summary>
        <div className="next-plan-filters" role="group" aria-label="Bộ lọc hậu kiểm khác">{moreGroups.map(filterButton)}</div>
      </details>
      <p className="next-plan-unit">Giá theo nghìn VNĐ. Một mã có thể xuất hiện ở nhiều nhóm.</p>
      <div className="next-plan-list">
        {visible.map(({row,review})=><PlanReviewRow key={JSON.stringify([run.id,row.symbol])} row={row} review={review} canOpen={!preview&&Boolean(feeds[row.symbol])} onOpen={onOpen}/>)}
      </div>
      {!visible.length&&<p role="status">Chưa có kế hoạch khớp bộ lọc này.</p>}
      <small>“Đóng giữ” cần nến giao vùng mua, đóng từ đáy vùng trở lên và chưa chạm SL. OHLC ngày cho biết biên giá đã đi qua. Thứ tự trong nến, giá khớp và lợi nhuận cần dữ liệu riêng.</small>
    </>}
  </section>;
}
