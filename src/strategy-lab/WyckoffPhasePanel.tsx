import {fmt,price} from '../model';
import {formatVnSession} from '../quant/dates';
import type {WyckoffPhaseRead} from './wyckoff-phase';
import {WYCKOFF_PHASE_COLORS,WYCKOFF_PHASE_LABELS,WYCKOFF_PHASES,wyckoffBiasLabel,wyckoffPhaseStarts} from './wyckoff-display';

const statusLabels={ACTIVE:'Đang theo dõi',INVALIDATED:'Mất hiệu lực',EXPIRED:'Hết cửa sổ',UNAVAILABLE:'Chưa đủ bằng chứng'};
const eventGlossary=[
  ['SC / BC','Cao trào bán ở đáy hoặc mua ở đỉnh.'],
  ['AR / ST','Phản ứng tự nhiên / kiểm thử lại sau cao trào.'],
  ['Spring / UTAD','Xuyên đáy rồi lấy lại vùng / vượt đỉnh rồi đóng lại dưới cản. Cần xem phản ứng tiếp theo.'],
  ['SOS / SOW','Dấu hiệu sức mạnh phía trên / dấu hiệu suy yếu phía dưới.'],
  ['LPS / LPSY','Kiểm thử giữ hỗ trợ / nhịp hồi yếu sau khi cấu trúc suy yếu.'],
  ['Ice / Creek','Cách gọi biên hỗ trợ / vùng cản trong cách đọc Wyckoff.'],
] as const;

export function WyckoffPhasePanel({read,symbol,onChart,chartShown}:{
  read:WyckoffPhaseRead|undefined;symbol:string;onChart?:()=>void;chartShown?:boolean;
}) {
  const position=new Map(read?wyckoffPhaseStarts(read).map(entry=>[entry.phase,entry.from]):[]);
  const range=read?.range;
  const last=read?.asOf;
  return <section className="panel wy-phase" aria-label={`Pha Wyckoff ${symbol}`}>
    <header>
      <div>
        <h2>Wyckoff · Pha A–E</h2>
        {last&&<small>Nến D đã chốt · {formatVnSession(last)}</small>}
      </div>
      {read?.phase&&<span className="wy-phase-current" data-bias={read.bias}>
        {wyckoffBiasLabel(read.bias)} · Pha {read.phase} · {statusLabels[read.status]}
      </span>}
    </header>
    <ol className="wy-phase-timeline" aria-label="Các pha được ghi nhận">
      {WYCKOFF_PHASES.map(phase=>{
        const at=position.get(phase),current=read?.phase===phase&&read?.status==='ACTIVE';
        return <li key={phase} data-seen={at!=null} aria-current={current?'step':undefined}>
          <span style={{color:WYCKOFF_PHASE_COLORS[phase]}}>{phase}</span>
          <div><b>{WYCKOFF_PHASE_LABELS[phase]}</b><small>{at==null?'Chưa ghi nhận':formatVnSession(at)}</small></div>
        </li>;
      })}
    </ol>
    <p>{read?.summary??'Chưa có đủ nến ngày đã chốt để đọc cấu trúc.'}</p>
    <div className="wy-phase-levels">
      {range&&<span><b>Đáy nền</b> {price(range.low)} nghìn VNĐ</span>}
      {range&&<span><b>Đỉnh nền</b> {price(range.high)} nghìn VNĐ</span>}
      {range&&<span><b>Biên biết từ</b> {formatVnSession(range.knownAt)}</span>}
      {read?.invalidation&&<span><b>Vô hiệu khi đóng {read.invalidation.direction==='BELOW'?'dưới':'trên'}</b> {price(read.invalidation.price)} nghìn VNĐ</span>}
      {position.size>0&&onChart&&<button type="button" className="button subtle" aria-pressed={chartShown} onClick={onChart}>
        {chartShown?'Ẩn pha trên biểu đồ':'Hiện pha trên biểu đồ'}
      </button>}
    </div>
    {read?.next&&<p><b>Chờ tiếp theo</b> · {read.next}</p>}
    {!!read?.events.length&&<details><summary>Diễn biến đã ghi nhận · {read.events.length} mốc</summary>
      <div className="table-scroll"><table><thead><tr><th>Sự kiện</th><th>Phiên xảy ra</th><th>Biết từ</th><th>Mức giá</th><th>KL so nền</th></tr></thead><tbody>
        {read.events.map((event,i)=><tr key={`${event.kind}-${event.knownAt}-${i}`}>
          <td><b>{event.kind}</b>{event.phase&&` · Pha ${event.phase}`}</td><td>{formatVnSession(event.time)}</td>
          <td>{formatVnSession(event.knownAt)}</td><td>{price(event.price)}</td><td>{event.rvol==null?'—':`${fmt(event.rvol,2)}×`}</td>
        </tr>)}
      </tbody></table></div>
    </details>}
    <details><summary>Cách đọc pha và thuật ngữ</summary>
      <p>A chặn đà ban đầu. B hình thành nền. C kiểm thử một biên. D xác nhận hướng bằng phản ứng giá và khối lượng. E tiếp diễn ngoài nền. C có thể vắng mặt khi giá chuyển pha trực tiếp. Nhãn dùng dữ liệu OHLCV và cần đối chiếu kế hoạch Scanner trước khi vào.</p>
      <dl>{eventGlossary.map(([name,description])=><div key={name}><dt>{name}</dt><dd>{description}</dd></div>)}</dl>
    </details>
  </section>;
}
