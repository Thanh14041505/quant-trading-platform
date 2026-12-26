import {Track,usePage} from './Browse';
import {signalLabel} from './engine';
import {InfoKind} from './InfoKind';
import {useId, useMemo, useState} from 'react';
import {fmt, price} from '../model';
import {buildBuyAudit, GATE_LABELS} from './buy-audit';
import type {BuyAuditInput} from './buy-audit';
import type {BuyGateId} from '../execution';
import type {SectorContext} from '../workspace/sector-context';
import {SymbolSectorWave} from './SectorWaveRead';
import './buy-audit.css';
import {EvidenceLink} from '../validation/EvidenceLink';


type View = 'all'|'ready'|'probe'|'screened'|'setup'|'scannerHeld'|BuyGateId;

export function BuyAudit({input, onOpen, expanded, recommend = false, sectorContext}: {
  input: BuyAuditInput;
  onOpen?: (symbol: string) => void;
  expanded?: boolean;
  recommend?: boolean;
  sectorContext?: SectorContext;
}) {
  const audit = useMemo(() => buildBuyAudit(input), [input]);
  const canonical=useMemo(()=>new Map(input.decisionRun?.records.map(r=>[r.symbol,r])),[input.decisionRun]);
  const aid = useId();
  const [view, setView] = useState<View>('all');
  const [query,search]=useState("");
  const change = (next: View) => { setView(next); };
  const visible = audit.rows.filter(row => {
    if(!row.symbol.includes(query.trim().toUpperCase()))return false;
    switch (view) {
      case 'all': return true;
      case 'ready': return row.status === 'READY';
      case 'probe': return row.status === 'PROBE';
      case 'screened': return row.screened;
      case 'setup': return row.setup;
      case 'scannerHeld': return row.scannerStatus!=null && row.scannerStatus!=='WAIT' && (row.status==='WAIT'||row.status==='BLOCKED');
      default: return row.gates.some(gate => gate.id === view);
    }
  });
  const {items,pager}=usePage(visible,view+":"+query);
  const headline = audit.ready ? `${audit.ready} mã có thể mua · Xem điều kiện từng mã` : 'Vì sao “Có thể mua” đang trống?';
  return <details className="panel buy-audit" open={expanded}>
    <summary>{headline} <small>{audit.probe} mã thăm dò</small></summary>
    <div className="buy-audit-body">
      <p className="buy-audit-context">{recommend ? 'Mua T+ đọc ticket Scanner qua Focus và kiểm tra riêng kịch bản cấu trúc trên nến đã chốt.' : 'Theo quyết định mua của Scanner.'}
        {' '}VNINDEX {audit.benchmark ?? 'chưa tải'}.{audit.benchmarkError && ` ${audit.benchmarkError}`}
      </p>
      {recommend && <p className="buy-audit-context">Trước khi xét Focus và cấu trúc có <b>{audit.scannerReady} mua · {audit.scannerProbe} thăm dò</b>.
        {' '}Khuyến nghị có <b>{audit.ready} mua · {audit.probe} thăm dò</b>{audit.structureReady>0 && `, gồm ${audit.structureReady} ticket cấu trúc`}.</p>}
      {input.decisionRun && <p className="buy-audit-context">revision {input.decisionRun.id}</p>}
      {input.scanIssue && <p className="buy-audit-context" role="status">{input.scanIssue}</p>}
      <div className="buy-audit-steps" role="group" aria-label="Tiến độ xét mua">
        <button type="button" aria-pressed={view==='all'} onClick={() => change('all')}><b>{audit.analyzed}/{audit.rows.length}</b> Đã phân tích</button>
        <button type="button" aria-pressed={view==='screened'} onClick={() => change('screened')}><b>{audit.screened}</b> Qua điều kiện đầu vào</button>
        <button type="button" aria-pressed={view==='setup'} onClick={() => change('setup')}><b>{audit.setup}</b> Có setup</button>
        <button type="button" aria-pressed={view==='ready'} onClick={() => change('ready')}><b>{audit.ready}</b> Có thể mua</button>
        <button type="button" aria-pressed={view==='probe'} onClick={() => change('probe')}><b>{audit.probe}</b> Thăm dò</button>
        {recommend && audit.scannerHeld>0 && <button type="button" aria-pressed={view==='scannerHeld'} onClick={() => change('scannerHeld')}><b>{audit.scannerHeld}</b> Có ticket Scanner, còn chờ trong Khuyến nghị</button>}
      </div>
      {!!audit.blockers.length && <>
        <div className="buy-audit-filters" role="group" aria-label="Điều kiện chặn mua">
          {audit.blockers.map(({id,count,only}) =>
            <button type="button" key={id} aria-pressed={view===id} onClick={() => change(view===id?'all':id)}>
              {GATE_LABELS[id]} <strong>{count}</strong><Track value={count} max={audit.rows.length}/>{only>0 && <small> · một nhóm lỗi ghi nhận {only}</small>}
            </button>)}
        </div>
        {audit.mostCommon.length>0 && <p className="buy-audit-context">Lý do lặp lại nhiều nhất · {audit.mostCommon.map(({gate,count}) => `${count} mã — ${gate.detail}`).join(' · ')}</p>}
        <p className="buy-audit-context">Mỗi dòng là một mã và setup chủ đạo của mã, nếu có. Một mã có thể vướng nhiều mục. “Một nhóm lỗi ghi nhận” không chứng minh bỏ một luật sẽ cấp vé; có thể chứa nhiều điều kiện cùng nhóm.</p>
      </>}
      <input type="search" aria-label="Tìm mã theo điều kiện chặn" placeholder="Tìm mã…" value={query} onChange={e=>search(e.target.value)}/> <p id={aid} aria-live="polite" className="buy-audit-context">Hiển thị {items.length}/{visible.length} mã trong mục đang chọn.</p>
      <div className="buy-audit-results" aria-describedby={aid}>
        {items.map(row => <div key={row.symbol} className="buy-audit-result">
          <details>
            <summary>
              <b>{row.symbol}</b> <span>{row.strategy || '—'}</span>
              <small>{signalLabel[row.status]}{row.status==='WAIT'||row.status==='BLOCKED'?' · '+row.gates.map(gate=>GATE_LABELS[gate.id]).filter((name,i,names)=>names.indexOf(name)===i).join(' · '):''}</small>
            </summary>
            <div className="buy-audit-plan">
              {row.quote!=null && <p><InfoKind of="price"/>Giá {price(row.quote)} nghìn VNĐ · {row.date}</p>}
              <SymbolSectorWave context={sectorContext} symbol={row.symbol} asOf={row.date} detail/>
              {row.ticket && <p><InfoKind of="levels"/>Vùng kỹ thuật {price(row.ticket.low)}–{price(row.ticket.high)} ·
                {row.ticket.state==='INVALIDATED'||row.ticket.state==='TARGET_PASSED' ? 'Ticket đã vô hiệu' :
                  (row.ticket.pricing&&!row.ticket.pricing.zone)||row.ticket.maxBuyPrice<row.ticket.low ? 'Chưa có giá đạt trong vùng' :
                    `Giá mua tối đa ${price(Math.min(row.ticket.high,row.ticket.maxBuyPrice))}`} ·
                SL {price(row.ticket.sl)} · TP1 {price(row.ticket.tp1)} ·
                <InfoKind of="economics"/>R:R ròng tại giá hiện tại {fmt(row.ticket.netRRNow,2)}</p>}
              {row.trigger && <p><strong>Tín hiệu cần thấy</strong> · {row.trigger}</p>}
              {row.reason && <p><strong>Kết quả engine</strong> · {row.reason}</p>}
              {!!row.gates.length && <ul>{row.gates.map(gate => <li key={gate.id+gate.detail}><b>{GATE_LABELS[gate.id]}</b> · {gate.detail}</li>)}</ul>}
              <EvidenceLink row={canonical.get(row.symbol)} asOf={input.decisionRun?.snapshot.asOf}/>
              {onOpen && row.quote!=null && <button type="button" className="button ghost" onClick={() => onOpen(row.symbol)}>Mở chart {row.symbol}</button>}
            </div>
          </details>
        </div>)}
      </div>
      {pager}
    </div>
  </details>;
}
