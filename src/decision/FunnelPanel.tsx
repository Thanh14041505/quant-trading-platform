import {useMemo} from 'react';
import type {Analysis} from '../model';
import {buildFunnel,type FunnelRow} from './funnel';

function Table({title,rows,total}:{title:string;rows:FunnelRow[];total:number}){
 return <table><thead><tr><th>{title}</th><th>Số</th><th>Tỷ lệ</th><th>Mã (tối đa 8)</th></tr></thead>
  <tbody>{rows.map(r=><tr key={r.code}><td>{r.label}</td><td>{r.count}</td><td>{total?Math.round(100*r.count/total):0}%</td>
   <td>{[...new Set(r.symbols)].slice(0,8).join(', ')}</td></tr>)}</tbody></table>;
}

/** Đóng mặc định để không tốn chỗ; chỉ tính lại khi danh sách phân tích đổi. */
export function FunnelPanel({analyses}:{analyses:readonly Analysis[]}){
 const f=useMemo(()=>buildFunnel(analyses),[analyses]);
 if(!f.total)return null;
 const plans=f.byPlan.reduce((n,r)=>n+r.count,0);
 return <details className="panel"><summary>Phễu lọc: {f.total} mã đang dừng ở đâu</summary>
  <div style={{overflowX:'auto'}}><Table title="Quyết định cuối (mỗi mã 1 dòng, khớp nút lọc)" rows={f.bySymbol} total={f.total}/>
  <Table title="Setup kỹ thuật, trước lớp quyết định cuối (1 mã có thể nhiều setup)" rows={f.byPlan} total={plans}/></div></details>;
}
