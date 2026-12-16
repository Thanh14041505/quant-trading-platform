import {fmt} from '../model';

export type LiquidityFilterState={enabled:boolean;billions:string};
export type FilterProps={filter:LiquidityFilterState;onFilter:(next:LiquidityFilterState)=>void};
export const minimum=(filter:LiquidityFilterState)=>!filter.enabled?null:
  filter.billions===''?5e9:Math.max(0,Number(filter.billions))*1e9;

export function LiquidityFilter({filter,onFilter,label,estimated}:FilterProps&{label:string;estimated:number}){
  return <div className="ov-liquidity" role="group" aria-label={label}>
    <label><input type="checkbox" checked={filter.enabled} onChange={e=>onFilter({...filter,enabled:e.target.checked})}/>
      Lọc GTGD TB20</label>
    <label>≥ <input type="number" aria-label="GTGD bình quân tối thiểu (tỷ đồng)" min="0" step="any"
      disabled={!filter.enabled} placeholder="5" value={filter.billions}
      onChange={e=>onFilter({...filter,billions:e.target.valueAsNumber<0?'0':e.target.value})}
      onBlur={()=>{if(!filter.billions)onFilter({...filter,billions:'5'});}}/> tỷ đồng</label>
    {filter.enabled&&<small>20 phiên đến ngày chốt · {fmt(estimated,0)} mã hiển thị dùng giá × KL ước tính</small>}
  </div>;
}
