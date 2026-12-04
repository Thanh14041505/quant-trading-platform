import React from 'react';

export const PARTICIPANT_GROUP_LABELS = {
 FOREIGN_SELL_PROPRIETARY_BUY:'Ngoại bán · tự doanh mua',
 BOTH_BUY:'Đồng thuận mua',
 BOTH_SELL:'Đồng thuận bán',
 FOREIGN_BUY_PROPRIETARY_SELL:'Ngoại mua · tự doanh bán',
 ZERO_AXIS:'Trên trục 0',
 UNKNOWN:'Thiếu dữ liệu',
};
const QUADRANTS = ['FOREIGN_SELL_PROPRIETARY_BUY','BOTH_BUY','BOTH_SELL','FOREIGN_BUY_PROPRIETARY_SELL'];
const DIRECTIONS = {
 FOREIGN_SELL_PROPRIETARY_BUY:'Ngoại − · tự doanh +', BOTH_BUY:'Ngoại + · tự doanh +',
 BOTH_SELL:'Ngoại − · tự doanh −', FOREIGN_BUY_PROPRIETARY_SELL:'Ngoại + · tự doanh −',
 ZERO_AXIS:'Ít nhất một khối ròng bằng 0', UNKNOWN:'Ít nhất một khối thiếu phiên',
};

function Cell({status,groups,group,onChange}) {
 const cell=groups?.find(entry=>entry.group===status);
 return <button type="button" className="participant-quadrant" data-group={status} aria-pressed={group===status}
  onClick={()=>onChange(group===status?'':status)}>
   <span><b>{PARTICIPANT_GROUP_LABELS[status]}</b><small>{DIRECTIONS[status]}</small></span>
   <strong>{cell?.count??0}<small>mã</small></strong>
 </button>;
}

export function ParticipantMatrix({groups,group,onChange}) {
 return <section className="participant-matrix-block" aria-label="Ma trận khối ngoại và tự doanh">
  <div className="participant-panel-head">
   <div><h3>Ma trận mua bán ròng</h3><p>Trục ngang là khối ngoại. Trục dọc là tự doanh.</p></div>
   {group&&<button type="button" className="button ghost" onClick={()=>onChange('')}>Xem mọi nhóm</button>}
  </div>
  <div className="participant-matrix">{QUADRANTS.map(status=><Cell key={status} {...{status,groups,group,onChange}}/>)}</div>
  <div className="participant-matrix-secondary">{['ZERO_AXIS','UNKNOWN'].map(status=><Cell key={status} {...{status,groups,group,onChange}}/>)}</div>
 </section>;
}
