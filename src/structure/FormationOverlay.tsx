import {formatVnSession} from '../quant/dates';

export type FormationPhase = 'FORMING'|'BREAKOUT_UNCONFIRMED'|'CONFIRMED';
interface Point {i: number; price: number}
interface Anchor extends Point {kind?: 'H'|'L'; role?: string; label?: string}
interface GeometryLine {role: string; points: Point[]}
export interface ChartFormation {
  id?: string;
  family?: string;
  name: string;
  state: string;
  phase?: FormationPhase;
  points: number[];
  anchors: Anchor[];
  geometry?: {lines: GeometryLine[]};
  level: number;
  target: number | null;
  stop: number | null;
  knownIndex?: number;
  knownTime?: number | null;
  breakoutIndex?: number | null;
  breakoutTime?: number | null;
  rvol?: number | null;
  volumeThreshold?: number;
  evidence?: {
    cupDepthPct?: number; handleRetracePct?: number; handleResistance?: number; compressionPct?: number;
    poleMovePct?: number; consolidationBars?: number; dryVolumeRatio?: number;
    contractions?: {depthPct: number}[];
  };
}

export const FORMATION_PHASE_LABELS: Record<FormationPhase,string> = {
  FORMING:'Đang hình thành',
  BREAKOUT_UNCONFIRMED:'Đã phá mốc · chờ xác nhận',
  CONFIRMED:'Đã xác nhận',
};
const ROLE_LABELS: Record<string,string> = {
  upper:'Biên trên',lower:'Biên dưới',neckline:'Đường cổ',trigger:'Mốc xác nhận',
  pole:'Cán cờ',cup:'Lòng cốc',handle:'Tay cầm','handle-resistance':'Cản tay cầm',outline:'Nhịp cấu trúc',contraction:'Nhịp co thắt',
};
const STROKES: Record<string,{color: string; width: number; dash?: string}> = {
  upper:{color:'#f29bc1',width:1.8},lower:{color:'#f29bc1',width:1.8},
  neckline:{color:'#f4c68c',width:1.7,dash:'5 4'},trigger:{color:'#f4c68c',width:1.7,dash:'5 4'},
  pole:{color:'#f0b690',width:2.6},cup:{color:'#f29bc1',width:2.3},handle:{color:'#a8ded3',width:2,dash:'4 3'},
  'handle-resistance':{color:'#a8ded3',width:1.4,dash:'2 4'},
  outline:{color:'#f29bc1',width:1.7},contraction:{color:'#c3abfd',width:2.2},
};
const number = new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2});
const formatPrice = (value: number) => number.format(value / 1000);
const positive = (value: number | null | undefined): value is number => value != null && Number.isFinite(value) && value > 0;
const pointValid = (point: Point) => Number.isFinite(point.i) && positive(point.price);
export const formationId = (shape: ChartFormation) => shape.id ?? `${shape.name}:${shape.points.join(',')}`;
export const formationPhase = (shape: ChartFormation) => shape.phase ?? (shape.state === 'Vừa xác nhận' ? 'CONFIRMED' : 'FORMING');
export const formationPhaseLabel = (shape: ChartFormation) => FORMATION_PHASE_LABELS[formationPhase(shape)];

function levelLabel(shape: ChartFormation) {
  if (shape.family === 'DOUBLE' || shape.family === 'TRIPLE' || shape.family === 'HEAD_SHOULDERS') return 'Đường cổ';
  if (shape.family === 'CUP_HANDLE') return positive(shape.evidence?.handleResistance) ? 'Mốc vượt hai vành' : 'Mốc vượt vành';
  if (shape.family === 'VCP') return 'Pivot co thắt cuối';
  return 'Mốc phá biên';
}

export function formationPrices(shape: ChartFormation, showTargets: boolean, first: number, last: number) {
  const anchors = shape.anchors.filter(point => pointValid(point) && point.i >= first && point.i <= last);
  const levels = shape.geometry?.lines.flatMap(line => line.points.filter(point => pointValid(point) && point.i >= first && point.i <= last)) ?? [];
  return [shape.level,...anchors.map(point => point.price),...levels.map(point => point.price),...(showTargets ? [shape.target,shape.stop] : [])].filter(positive);
}

export function formationStart(shape: ChartFormation) {
  const indices = [...shape.points,...(shape.geometry?.lines.flatMap(line => line.points.map(point => point.i)) ?? [])].filter(Number.isFinite);
  return indices.length ? Math.min(...indices) : null;
}

// Exact detector anchor points with a monotone interpolation between cup pivots.
// Horizontal tangents keep the curve between the observed extrema.
function cupPath(points: Point[], x: Axis, y: Axis) {
  let path = `M ${x(points[0].i)} ${y(points[0].price)}`;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const start = x(a.i), end = x(b.i), left = y(a.price), right = y(b.price), third = (end - start) / 3;
    path += ` C ${start + third} ${left} ${end - third} ${right} ${end} ${right}`;
  }
  return path;
}

type Axis = (value: number) => number;
interface PlotProps {
  shape: ChartFormation;
  x: Axis;
  y: Axis;
  first: number;
  last: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  clipPath: string;
  showTargets?: boolean;
}

export function FormationOverlay({shape,x,y,first,last,left,right,top,bottom,clipPath,showTargets = true}: PlotProps) {
  const lines = shape.geometry?.lines ?? [];
  const pointsText = (points: Point[]) => points.map(point => `${x(point.i)},${y(point.price)}`).join(' ');
  const lineStart = formationStart(shape);
  const candidates = shape.anchors.filter(point => pointValid(point) && point.i >= first && point.i <= last);
  const anchors = [...candidates].sort((a,b) => a.i-b.i);
  const labelIndex: Record<'H'|'L',number> = {H:-Infinity,L:-Infinity};
  const levels = showTargets ? [
    {role:'target',price:shape.target,label:'Mục tiêu đo lường',color:'#81deb4'},
    {role:'invalidation',price:shape.stop,label:'Mốc vô hiệu',color:'#f6a1ab'},
  ] : [];
  return <g className="formation-overlay" data-family={shape.family} data-phase={shape.phase}>
    <title>{`${shape.name} · ${formationPhaseLabel(shape)}`}</title>
    <g clipPath={clipPath}>
      {lines.map(({role,points},index) => {
        if (points.length < 2 || !points.every(pointValid)) return null;
        const state = STROKES[role] ?? STROKES.outline;
        const style = {fill:'none',stroke:state.color,strokeWidth:state.width,strokeDasharray:state.dash,strokeLinejoin:'round' as const,strokeLinecap:'round' as const};
        return role === 'cup' ? <path key={`${role}-${index}`} data-role={role} d={cupPath(points,x,y)} {...style}><title>{ROLE_LABELS[role]}</title></path>
          : <polyline key={`${role}-${index}`} data-role={role} points={pointsText(points)} {...style}><title>{ROLE_LABELS[role] ?? shape.name}</title></polyline>;
      })}
      {!lines.length && lineStart != null && positive(shape.level) && <line data-role="trigger" x1={x(Math.max(first,lineStart))} x2={x(last)} y1={y(shape.level)} y2={y(shape.level)} stroke="#f4c68c" strokeDasharray="5 4"><title>{levelLabel(shape)}</title></line>}
      {levels.map(({role,price,label,color}) => positive(price) ? <line key={role} data-role={role} x1={left} x2={right} y1={y(price)} y2={y(price)} stroke={color} strokeOpacity=".68" strokeDasharray="2 6"><title>{`${label} ${formatPrice(price)}`}</title></line> : null)}
    </g>
    {shape.breakoutIndex != null && shape.breakoutIndex >= first && shape.breakoutIndex <= last && positive(shape.level) &&
      <circle data-role="breakout" cx={x(shape.breakoutIndex)} cy={y(shape.level)} r="4.4" fill={shape.phase === 'CONFIRMED' ? '#f4c68c' : '#111c2b'} stroke="#f4c68c" strokeWidth="1.6">
        <title>{`${formationPhaseLabel(shape)} · ${formatPrice(shape.level)}`}</title>
      </circle>}
    {anchors.map((anchor,index) => {
      const {i,price,label,kind='H',role} = anchor, cx = x(i), cy = y(price);
      if (cy < top || cy > bottom) return null;
      const placed = cy+(kind==='L' ? 15 : -9);
      const showLabel = !!label && cx-labelIndex[kind] >= 49 && placed >= top+8 && placed <= bottom;
      if (showLabel) labelIndex[kind] = cx;
      return <g key={`${i}-${role ?? index}`} data-anchor={role}>
        <title>{`${label ?? 'Điểm cấu trúc'} · ${formatPrice(price)}`}</title>
        <circle cx={cx} cy={cy} r="3.1" fill="#ffc3da" stroke="#151926" strokeWidth="1"/>
        {showLabel && <text x={cx} y={placed} textAnchor="middle" className="formation-anchor-label" fill="#ffd1e2" fontSize="10">{label}</text>}
      </g>;
    })}
  </g>;
}

export function FormationPicker({shapes,selected,onChange}: {shapes: ChartFormation[];selected: ChartFormation;onChange: (id: string) => void}) {
  if (shapes.length < 2) return null;
  return <label className="formation-picker">Mẫu hình đang vẽ<select value={formationId(selected)} onChange={event => onChange(event.target.value)}>
    {shapes.map(shape => <option key={formationId(shape)} value={formationId(shape)}>{shape.name} · {formationPhaseLabel(shape)}</option>)}
  </select></label>;
}

export function FormationDetail({shape,showTargets = true}: {shape: ChartFormation;showTargets?: boolean}) {
  const {knownTime,breakoutTime,rvol,volumeThreshold,evidence} = shape;
  const roles = [...new Set(shape.geometry?.lines.map(line => ROLE_LABELS[line.role]).filter(Boolean))];
  return <section className="formation-detail" aria-label={shape.name}>
    <div className="formation-detail-head"><strong>{shape.name}</strong><span data-phase={shape.phase}>{formationPhaseLabel(shape)}</span></div>
    <dl>
      <div><dt>{levelLabel(shape)}</dt><dd>{formatPrice(shape.level)}</dd></div>
      {positive(evidence?.handleResistance) && <div><dt>Cản tay cầm</dt><dd>{formatPrice(evidence.handleResistance)}</dd></div>}
      {showTargets && positive(shape.target) && <div><dt>Mục tiêu đo lường</dt><dd className="positive">{formatPrice(shape.target)}</dd></div>}
      {showTargets && positive(shape.stop) && <div><dt>Mốc vô hiệu</dt><dd className="negative">{formatPrice(shape.stop)}</dd></div>}
      {positive(knownTime) && <div><dt>Biết mẫu hình từ</dt><dd>{formatVnSession(knownTime)}</dd></div>}
      {positive(breakoutTime) && <div><dt>Đóng phá mốc</dt><dd>{formatVnSession(breakoutTime)}</dd></div>}
      {positive(breakoutTime) && <div><dt>Khối lượng phiên phá mốc</dt><dd>{rvol != null && Number.isFinite(rvol) ? `${number.format(rvol)}× nền` : 'Thiếu nền so sánh'}
        {positive(volumeThreshold) && ` · ngưỡng ${number.format(volumeThreshold)}×`}</dd></div>}
      {evidence?.cupDepthPct != null && <div><dt>Độ sâu cốc / hồi tay cầm</dt><dd>{number.format(evidence.cupDepthPct)}%{evidence.handleRetracePct != null && ` / ${number.format(evidence.handleRetracePct)}% độ sâu cốc`}</dd></div>}
      {evidence?.poleMovePct != null && <div><dt>Biến động cán cờ</dt><dd>{number.format(evidence.poleMovePct)}%{evidence.consolidationBars != null && ` · co lại ${evidence.consolidationBars} nến`}</dd></div>}
      {evidence?.compressionPct != null && <div><dt>Mức thu hẹp hai biên</dt><dd>{number.format(evidence.compressionPct)}%</dd></div>}
      {!!evidence?.contractions?.length && <div><dt>Độ sâu các nhịp co</dt><dd>{evidence.contractions.map(leg => `${number.format(leg.depthPct)}%`).join(' → ')}{evidence.dryVolumeRatio != null && ` · KL ${number.format(evidence.dryVolumeRatio)}× nền`}</dd></div>}
    </dl>
    {!!roles.length && <p>{roles.join(' · ')}{shape.family === 'CUP_HANDLE' && ' · cung cốc nối các mốc đã nhận diện'}</p>}
  </section>;
}
