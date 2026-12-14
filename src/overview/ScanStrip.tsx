import {ArrowUpRight} from 'lucide-react';
import {fmt} from '../model';
import type {ScanSummary} from './signals';

export function ScanStrip({data,working}:{data:ScanSummary;working:boolean}){
  const {counts,covered,actionable,strength,patterns,eligible}=data;
  const pending=working?'Đang phân tích…':'Chưa có phân tích cùng phiên';
  return <nav className="ov-strip ov-card" aria-label="Tín hiệu cùng phiên">
    <a href="#recommend">
      <span>Khuyến nghị tổng hợp <ArrowUpRight size={15}/></span>
      {covered?<><strong>{counts.READY} sẵn sàng · {counts.PROBE} thăm dò</strong>
        <small>{counts.WAIT} chờ · {counts.BLOCKED} bị chặn{actionable.length>0&&' · '+actionable.slice(0,3).join(', ')}</small>
      </>:<small>{pending}</small>}
    </a>
    <a href="#scanner-list">
      <span>T+ Scanner <ArrowUpRight size={15}/></span>
      {strength.length?<><strong>Sức mạnh · {strength.length} mã</strong>
        <small>{strength.slice(0,3).map(s=>s.symbol+' '+fmt(s.value,1)).join('  ·  ')}</small>
      </>:<small>{pending}</small>}
    </a>
    <a href="#structure">
      <span>Hộp · Kênh · Mẫu hình <ArrowUpRight size={15}/></span>
      {eligible?<><strong>{patterns.length}/{eligible} mã có hợp lưu</strong>
        <small>{patterns.length?patterns[0].symbol+' · '+patterns[0].name+(patterns[0].confirmed?' · Đã xác nhận':' · Chưa xác nhận'):'Chưa có cấu trúc trong nhóm T+'}</small>
      </>:<small>{covered?'Chưa có mã qua bộ lọc T+':pending}</small>}
    </a>
  </nav>;
}
