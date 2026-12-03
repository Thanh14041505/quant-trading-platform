import {AXES,GROUPS,RECIPES} from './presets.mjs';
import {readGroupMember} from './group-read.mjs';
const format=n=>Number.isFinite(n)?n.toLocaleString('vi-VN',{maximumFractionDigits:4}):'N/A';
export function PresetRead({stock,horizon}) {
  const {current,previous,changed}=stock.preset;
  const {reason,change}=readGroupMember(stock,horizon);
  return <div><h3>{GROUPS[current.group]}</h3>
    <p>{previous?.date} · {GROUPS[previous?.group]??'Thiếu dữ liệu'} → {current.date} · {GROUPS[current.group]}
    {stock.provisional && ' (nến D đang hình thành)'} · RS {horizon} phiên</p>
    <p>{reason}</p>
    <p><b>{changed?'Điều kiện vừa thay đổi':'So với phiên trước'}</b> · {change}</p>
    <details><summary>Đối chiếu số liệu hai phiên và điều kiện từng nhóm</summary>
      <table><thead><tr><th>Chỉ tiêu</th><th>{previous?.date}</th><th>{current.date}</th></tr></thead><tbody>
      {Object.entries(AXES).map(([k,v])=><tr key={k}><td>{v}</td><td>{format(previous?.[k])}</td><td>{format(current[k])}</td></tr>)}
      <tr><td>Phiên leader trong 3 phiên trước</td><td>{previous?.priorLeaderDates.join(', ')||'—'}</td><td>{current.priorLeaderDates.join(', ')||'—'}</td></tr></tbody></table>
      {Object.entries(RECIPES).map(([id,rule])=><p key={id}><b>{GROUPS[id]}</b> · {rule}</p>)}</details>
  </div>;
}
