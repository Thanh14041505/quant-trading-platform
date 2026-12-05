import {useMemo,useState} from 'react';
import type {Feed} from '../model';
import {SECTOR_WAVE_PHASES} from '../recommend/SectorWaveRead';
import type {SectorContext} from '../workspace/sector-context';
import {marketCapLanes,waveForMembers} from './cap-lanes';
import {CARPET_PERIODS, marketCarpet, type CarpetIndustry, type CarpetMode, type CarpetPeriod} from './market-carpet';
import './market-carpet.css';

const format = new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2});
const date = (day: string | null) => day ? day.split('-').reverse().join('/') : '—';
const number = (value: number | null,suffix = '') => value === null ? '—' : `${format.format(value)}${suffix}`;
const signed = (value: number | null,suffix: string) => value === null ? '—'
  : `${value >= .005 ? '+' : ''}${format.format(Math.abs(value) < .005 ? 0 : value)}${suffix}`;

const MODES = {price:'Biến động giá', relative:'So với trung vị rổ quét'} as const;
type ColorBy = keyof typeof MODES;
type Report = ReturnType<typeof marketCarpet>;
type Breadth = Report['market'];
type Stocks = Report['groups'][number]['stocks'];

interface Props {
  feeds: Record<string,Feed>;
  symbols: string[];
  membership: Record<string,CarpetIndustry | null | undefined>;
  mode: CarpetMode;
  level: string;
  setLevel: (level: string) => void;
  syncIndustries: () => void;
  loading: boolean;
  error: string;
  scanning: boolean;
  onOpen: (symbol: string) => void;
  sectorContext?: SectorContext;
}

function BreadthRead({stats}:{stats:Breadth}) {
  const missing = stats.total - stats.valid;
  const parts = [
    {label:'tăng',count:stats.up,className:'is-up'},
    {label:'ngang',count:stats.flat,className:'is-flat'},
    {label:'giảm',count:stats.down,className:'is-down'},
    {label:'thiếu',count:missing,className:'is-missing'},
  ];
  return <div className="mc-breadth">
    <div className="mc-breadth-bar" aria-hidden="true">{parts.filter(part=>part.count>0).map(part=>
      <span key={part.label} className={part.className} style={{flexGrow:part.count}} />)}</div>
    <div className="mc-counts">{parts.map(part=><span key={part.label} className={part.className}>{part.count} {part.label}</span>)}</div>
  </div>;
}

function tileColor(value: number | null) {
  if (value === null) return undefined;
  const strength = Math.min(Math.abs(value)/5,1);
  if (Math.abs(value) < .005) return 'var(--mc-flat-bg)';
  return `rgba(${value > 0 ? '43,192,141' : '243,102,126'},${.10 + strength*.35})`;
}

function CarpetTiles({stocks,color,unit,onOpen}: {stocks:Stocks;color:ColorBy;unit:string;onOpen:(symbol:string)=>void}) {
  return <div className="mc-tiles">{stocks.map(stock=>{
    const value = color==='price' ? stock.returnPct : stock.excessPp;
    const detail = [stock.symbol,`Giá ${signed(stock.returnPct,'%')}`,`So với rổ ${signed(stock.excessPp,' điểm %')}`,
      `KL phiên cuối ${number(stock.volumeRatio,'×')}`,`GTGD khớp TB ${number(stock.avgMatchedValue===null ? null : stock.avgMatchedValue/1e9,' tỷ')}`].join(' · ');
    return <button type="button" key={stock.symbol} className={`mc-tile${value===null ? ' is-missing' : ''}`}
      style={{backgroundColor:tileColor(value)}} title={detail} aria-label={`Mở biểu đồ ${detail}`}
      disabled={stock.returnPct===null} onClick={()=>onOpen(stock.symbol)}>
      <b>{stock.symbol}</b><span>{signed(value,unit)}</span>
      <small>{stock.volumeRatio===null ? 'KL —' : `KL ${number(stock.volumeRatio,'×')}`}</small>
    </button>;
  })}</div>;
}

export function MarketCarpet({feeds,symbols,membership,mode,level,setLevel,syncIndustries,loading,error,scanning,onOpen,sectorContext}:Props) {
  const [period,setPeriod] = useState<CarpetPeriod>(5);
  const [color,setColor] = useState<ColorBy>('price');
  const [selected,setSelected] = useState('all');
  const report = useMemo(()=>marketCarpet(feeds,symbols,membership,period,mode),[feeds,symbols,membership,period,mode]);
  const {market} = report;
  const selection = report.groups.find(group=>group.industry.id === selected);
  const groups = selection ? [selection] : report.groups;
  const unit = color === 'price' ? '%' : ' đ.%';

  return <section className="panel mm-panel market-carpet" aria-label="MarketCarpets">
    <header className="mc-heading">
      <div><h3>MarketCarpets</h3><p>Đọc độ lan tỏa theo ngành trên toàn bộ rổ quét. Mỗi ô là một mã.</p></div>
      <button className="button ghost" type="button" disabled={loading || mode==='demo'} onClick={syncIndustries}>
        {loading ? 'Đang tải…' : 'Đồng bộ phân ngành'}
      </button>
    </header>
    <div className="mm-control-row mc-controls">
      <label>Số phiên<select value={period} onChange={e=>setPeriod(Number(e.target.value) as CarpetPeriod)}>
        {CARPET_PERIODS.map(n=><option key={n} value={n}>{n} phiên</option>)}
      </select></label>
      <label>Tô màu theo<select value={color} onChange={e=>setColor(e.target.value as ColorBy)}>
        {Object.entries(MODES).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select></label>
      <label>Cấp phân ngành<select value={level} onChange={e=>{setSelected('all');setLevel(e.target.value);}}>
        {['1','2','3','4'].map(n=><option key={n} value={n}>Cấp {n}</option>)}
      </select></label>
      <label>Ngành<select value={selection?.industry.id ?? 'all'} onChange={e=>setSelected(e.target.value)}>
        <option value="all">Tất cả ngành</option>
        {report.groups.map(({industry,total})=><option key={industry.id} value={industry.id}>{industry.name} ({total})</option>)}
      </select></label>
    </div>
    {error && <p className="warning negative" role="alert">{error}</p>}
    <div className="mc-overview">
      <div>
        <b>Rổ quét · trung vị {signed(market.median,'%')}</b>
        <p role="status">{report.asOf ? `${date(report.from)} → ${date(report.asOf)}` : 'Chưa xác định được phiên chốt'}
          {' · '}{market.valid}/{market.total} mã đủ giá
          {report.calendarSource && ` · lịch ${report.calendarSource==='VNINDEX' ? 'VNINDEX' : 'rổ quét'}`}
          {mode==='demo' && ' · DEMO'}{scanning && ' · đang tải thêm mã'}</p>
      </div>
      <BreadthRead stats={market}/>
      <div className="mc-legend" aria-label={`Thang màu ${MODES[color]}`}>
        <span>−5{unit.trimStart()}</span><i style={{background:tileColor(-5)}}/><i style={{background:tileColor(0)}}/>
        <i style={{background:tileColor(5)}}/><span>+5{unit.trimStart()}</span>
      </div>
    </div>
    {!market.valid && <p className="mm-empty">Quét dữ liệu giá ở T+ Scanner để xem các ô theo phiên đã chốt.</p>}
    {color==='relative' && report.benchmark===null && <p className="mm-empty">Cần ít nhất 3 mã đủ giá để so với trung vị rổ quét.</p>}
    <div className="mc-sectors">
      {groups.map(group=>{
        const wave = waveForMembers(group.industry.id,group.stocks.map(stock=>stock.symbol),report.asOf,sectorContext);
        const lanes = marketCapLanes(group.stocks,stock=>stock.symbol,report.asOf,sectorContext?.capBySymbol);
        return <article className="mc-sector" key={group.industry.id}>
        <header className="mc-sector-heading"><h4>{group.industry.name}</h4><strong>{signed(group.median,'%')}</strong></header>
        <BreadthRead stats={group}/>
        {group.valid>0 && <div className="mc-sector-notes">
          {report.benchmark!==null && <span>{group.aboveScan}/{group.valid} vượt trung vị rổ</span>}
          {group.upVolumeCoverage>0 && <span>{group.upVolume}/{group.upVolumeCoverage} mã tăng có KL ≥1,3×</span>}
          {group.matchedLeader && <span>{group.matchedLeader.symbol} chiếm {number(group.matchedLeader.share*100,'%')} GTGD khớp của nhóm tăng</span>}
        </div>}
        {wave&&<small className="mc-sector-wave" data-phase={wave.phase} title={wave.reason}>Sóng ngành 5 phiên · {SECTOR_WAVE_PHASES[wave.phase]}</small>}
        {lanes.length?lanes.map(lane=><section className="mc-cap-lane" key={lane.tier} aria-label={`${group.industry.name} · ${lane.label}`}>
          <h5>{lane.label} <span>{lane.stocks.length} mã</span></h5>
          <CarpetTiles stocks={lane.stocks} color={color} unit={unit} onOpen={onOpen}/>
        </section>):<CarpetTiles stocks={group.stocks} color={color} unit={unit} onOpen={onOpen}/>}
      </article>;})}
    </div>
    <details className="mc-method"><summary>Cách đọc và phạm vi dữ liệu</summary>
      <p>Giá lấy từ D1 đã chốt. Tăng, ngang, giảm xét theo giá đóng cửa của đúng {period} phiên trong rổ. Lọc ngành giữ nguyên trung vị của toàn rổ. VNINDEX xác định lịch phiên. Mỗi mã có một phiếu.</p>
      <p>KL là khối lượng D1 phiên cuối chia bình quân 20 phiên trước. Tỷ lệ GTGD dùng giá trị khớp lệnh VNDirect của các mã tăng cùng ngành khi đủ số trong kỳ. Đây là dấu hiệu từ giá và giao dịch. Số mua bán ròng từng khối nằm ở Ngoại &amp; tự doanh.</p>
      {sectorContext&&<p>Ô vốn hóa là lớp quan sát bên trong ngành. Mở thẻ Sóng ngành để xem ngày số liệu, ngưỡng phân lớp và bằng chứng của từng nhóm.</p>}
      <a href="https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-types/marketcarpets" target="_blank" rel="noreferrer">Tham khảo MarketCarpets của ChartSchool</a>
    </details>
  </section>;
}
