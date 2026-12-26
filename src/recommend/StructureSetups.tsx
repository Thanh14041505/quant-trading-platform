import {ftseNotice} from '../overview/events';
import {TechnicalEvidence} from '../structure/TechnicalEvidence';
import {useState} from 'react';
import {price,fmt} from '../model';
import {DIV_NAMES} from '../ResearchPanel';
import {GATE_LABELS} from './buy-audit';
import {RETEST_BARS,type StructureConfluenceRow} from './structure-confluence';
import type {SectorContext} from '../workspace/sector-context';
import {SymbolSectorWave} from './SectorWaveRead';

export type OpenSetup = (symbol: string, setup?: StructureConfluenceRow) => void;

const STATES: Record<StructureConfluenceRow['status'],string> = {
  READY:'Có thể mua theo cấu trúc',
  WAIT_PRICE:'Chờ giá về vùng',
  WAIT_CONFIRMATION:'Chờ xác nhận',
  WATCH:'Theo dõi cấu trúc',
  BLOCKED:'Đang bị chặn',
  EXTENDED:'Giá đã chạy xa',
};

const PHASES: Record<StructureConfluenceRow['formation']['status'],string> = {
  FORMING:'Đang hình thành',
  BREAKOUT_UNCONFIRMED:'Đã qua biên · chờ xác nhận',
  CONFIRMED:'Cấu trúc đã xác nhận',
};

const DIV_PHASES = {FORMING:'đang hình thành',EARLY:'đã phản ứng sớm',CONFIRMED:'đã xác nhận'} as const;
const RETEST_PHASES = {
  WAIT_RETEST:'Đã phá mốc · chờ kiểm thử lại',
  RETEST_CONFIRMED:'Đã xác nhận lần kiểm thử lại đầu tiên',
  RETEST_PASSED:'Đã qua lần kiểm thử lại đầu tiên',
} as const;

export function StructureEvidence({row,details=false}: {row:StructureConfluenceRow;details?:boolean}) {
  const {formation,entry,evidence,gates}=row;
  const {divergence,zone}=evidence;
  const retest=formation.retest;
  const phase = retest ? RETEST_PHASES[retest.state]
    : formation.kind==='PATTERN'||formation.status==='FORMING' ? PHASES[formation.status]
    : formation.status==='CONFIRMED' ? 'Kiểm thử biên đã xác nhận' : 'Đã giữ biên · chờ xác nhận';
  return <div className="session-plan-evidence">
    <p><b>{formation.name}</b> · {phase}{!retest && <> · {formation.knownAt}</>}</p>
    {ftseNotice(retest?.breakoutAt??formation.triggerAt)&&<p className="warning">{ftseNotice(retest?.breakoutAt??formation.triggerAt)}</p>}
    {retest && <p>Phá mốc <b>{price(formation.trigger)}</b> ngày {retest.breakoutAt} · sau {retest.ageBars}/{RETEST_BARS} phiên
      {formation.rvol!=null && <> · RVOL phiên phá mốc {fmt(formation.rvol,2)}×</>}
      {retest.firstRetestAt && <> · kiểm thử đạt điều kiện lần đầu {retest.firstRetestAt}</>}
      {retest.touched && retest.rvol!=null && <> · RVOL10 phiên này {fmt(retest.rvol,2)}×</>}
    </p>}
    {divergence && <p>{divergence.indicator} · {DIV_NAMES[divergence.kind]} · {DIV_PHASES[divergence.status]} {divergence.knownAt}
      {' '}· mốc mất phân kỳ {price(divergence.invalidation)}</p>}
    {zone && <p>{zone.kind} tăng {price(zone.low)}–{price(zone.high)} · {zone.role==='TRIGGER'?'sát mốc vào':'vùng đỡ trong mẫu'} · có từ {zone.knownAt}
      {' '}· {zone.reactionAt ? 'kiểm thử giữ vùng ' + zone.reactionAt : 'chờ nến phản ứng giữ vùng'}</p>}
    {row.technical&&<TechnicalEvidence context={row.technical} title="Đối chiếu hiện tại"/>}
    <p>{row.trigger}</p>
    <p className="session-plan-levels">
      {entry ? <>Vùng giá theo điều kiện <b>{price(entry[0])}–{price(entry[1])}</b></> : 'Chưa có vùng giá đạt điều kiện'}
      {row.stop!=null && <> · SL {price(row.stop)}</>}
      {row.ticket && <> · TP1 {price(row.ticket.tp1)}</>}
      {!row.ticket && row.target!=null && <> · mốc trên để đối chiếu {price(row.target)}</>}
      {row.ticket?.netRRNow!=null && <> · R:R ròng tại giá đóng {fmt(row.ticket.netRRNow,2)}x</>}
    </p>
    {details && <>
      {!retest && formation.triggerAt && <p>Phiên qua mốc {formation.triggerAt}{formation.rvol!=null && ' · RVOL ' + fmt(formation.rvol,2) + '×'}</p>}
      {gates.length>0 && <ul>{gates.map((gate,i)=><li key={gate.id+i}><b>{GATE_LABELS[gate.id]}</b> · {gate.detail}</li>)}</ul>}
    </>}
  </div>;
}

export function StructureCase({row,onOpen,sectorContext}: {row:StructureConfluenceRow;onOpen?:OpenSetup;sectorContext?:SectorContext}) {
  return <article className="session-plan-card">
    <header className="session-plan-card-head">
      {onOpen ? <button type="button" className="rc-ticker" onClick={()=>onOpen(row.symbol,row)}>{row.symbol}</button> : <b>{row.symbol}</b>}
      <b data-bias={row.status} className={row.status==='READY'?'positive':''}>{STATES[row.status]}</b>
    </header>
    <SymbolSectorWave context={sectorContext} symbol={row.symbol} asOf={row.asOf}/>
    <p>{row.reason}</p>
    <StructureEvidence row={row}/>
    {!!row.gates.length && <details><summary>Các điều kiện còn thiếu</summary>
      <ul>{row.gates.map((gate,i)=><li key={gate.id+i}><b>{GATE_LABELS[gate.id]}</b> · {gate.detail}</li>)}</ul>
    </details>}
  </article>;
}

const order: Record<StructureConfluenceRow['status'],number> = {
  READY:0,WAIT_PRICE:1,WAIT_CONFIRMATION:2,WATCH:3,BLOCKED:4,EXTENDED:5,
};

export function StructureSetups({rows,onOpen,sectorContext}: {rows:StructureConfluenceRow[];onOpen?:OpenSetup;sectorContext?:SectorContext}) {
  const [expanded,setExpanded]=useState(false);
  const ordered=[...rows].sort((a,b)=>order[a.status]-order[b.status]
    || Number(b.formation.status==='CONFIRMED')-Number(a.formation.status==='CONFIRMED')
    || Number(!!a.technical?.conflict)-Number(!!b.technical?.conflict)
    || Number(!!b.technical?.matched)-Number(!!a.technical?.matched)
    || Number(!!b.technical?.aligned)-Number(!!a.technical?.aligned)
    || b.formation.knownAt.localeCompare(a.formation.knownAt) || a.symbol.localeCompare(b.symbol));
  return <section className="panel session-plan" aria-label="Kịch bản T+ theo cấu trúc">
    <header className="session-plan-head"><div><h3>Kịch bản T+ theo cấu trúc</h3>
      <p>Mẫu hình, hộp hoặc kênh hội tụ với phân kỳ dương hoặc vùng FVG/OB tăng cùng nhịp.</p>
    </div><span>{rows.length} mã</span></header>
    {ordered.length ? <div className="session-plan-grid">{ordered.slice(0,expanded?ordered.length:5)
      .map(row=><StructureCase key={row.id} row={row} onOpen={onOpen} sectorContext={sectorContext}/>)}</div>
      : <p className="session-plan-muted">Chưa thấy cấu trúc tăng cùng nhịp với phân kỳ dương hoặc vùng FVG/OB đủ điều kiện.</p>}
    {ordered.length>5 && <div><button type="button" className="button ghost" onClick={()=>setExpanded(v=>!v)}>
      {expanded?'Thu gọn':'Xem thêm ' + (ordered.length-5) + ' mã'}
    </button></div>}
  </section>;
}
