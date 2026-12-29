import {useState} from 'react';
import type {Settings} from './model';
import {presets,profileFor,type PlanKind,type Profile} from './entry-pricing';
import {profileFields} from './settings-validation';

export function ProfileEditor({draft,change,apiKey}:{draft:Settings;change:(v:Settings)=>void;apiKey:string}){
 const [kind,select]=useState<PlanKind>('PULLBACK'),[status,setStatus]=useState('');
 const profile=profileFor(kind,draft);
 const update=(patch:Partial<Profile>)=>change({...draft,pricingProfiles:{...draft.pricingProfiles,[kind]:{...profile,...patch}}});
 const clear=()=>{const profiles={...draft.pricingProfiles};delete profiles[kind];change({...draft,pricingProfiles:profiles});};
 const sync=async()=>{
  setStatus('Đang tải…');
  try{
   const {loadUniverse}=await import('./hold/client.mjs');
   const {rows}=await loadUniverse({apiKey});
   const autoBoards:Settings['autoBoards']={};
   for(const r of rows)if(/^[A-Z0-9]{2,10}$/.test(r.code)&&['HOSE','HNX','UPCOM'].includes(r.floor))autoBoards[r.code]=r.floor;
   if(!Object.keys(autoBoards).length)throw Error('Không nhận được mã có sàn.');
   change({...draft,autoBoards});setStatus('Đã tải. Lưu để sử dụng.');
  }catch(e){setStatus((e as Error).message);}
 };
 return <details style={{gridColumn:'1/-1'}}>
  <summary>Hồ sơ giá từng chiến thuật và nhận diện sàn</summary>
  {(Object.values(draft.autoBoards??{}).includes('HNX')||/,[ ]*hnx/i.test(draft.boardOverrides??''))&&
   <p className="warning">Còn cấu hình HNX. Kiểm tra sàn ghi đè và đồng bộ lại. Với 299 mã theo QĐ 122, Scanner dùng HOSE từ 28/12/2026. Sàn ngoài danh sách chưa xác minh.</p>}
  <p>Ngoài phạm vi QĐ 122, ưu tiên sàn nhập tay, sau đó danh sách đã tải ({Object.keys(draft.autoBoards??{}).length} mã), cuối cùng dùng sàn mặc định.</p>
  <button type="button" className="button ghost" disabled={status==='Đang tải…'} onClick={sync}>Cập nhật sàn từ danh sách niêm yết</button> {status}
  <p>Áp dụng khi bật Cân bằng hoặc Chặt. Vẫn giữ sàn R:R chung và các ngưỡng của chế độ Chặt. T+ nhanh giữ mục tiêu 3% và kỳ riêng.</p>
  <label className="form-field">Chiến thuật<select value={kind} onChange={e=>select(e.target.value as PlanKind)}>
   {Object.keys(presets).map(k=><option key={k}>{k}</option>)}</select></label>
  <div className="form-grid">{(Object.keys(profileFields) as (keyof typeof profileFields)[]).map(k=>{
   if(kind==='FAST'&&['holdBars','minNet','tp1Pct','tp2Pct','trailAtr'].includes(k))return null;
   const [label,min,max]=profileFields[k];
   return <label key={k} className="form-field">{label}<input type="number" min={min} max={max} step={k==='holdBars'?1:.05}
    value={profile[k]} onChange={e=>update({[k]:Number(e.target.value)})}/></label>;
  })}</div>
  <label><input type="checkbox" checked={profile.adaptive} onChange={e=>update({adaptive:e.target.checked})}/> Thêm 0,25 ATR mỗi điều kiện khi ATR trên 3,5% giá hoặc thị trường yếu nếu có dữ liệu.</label>
  <p>Với ticket Scanner có hồ sơ tùy chỉnh, chia lô theo vị thế gốc. Phần dư và phần thiếu TP2 theo Chandelier sau TP1. Các vùng quan sát chỉ dùng ngưỡng giá.</p>
  <button className="button ghost" type="button" onClick={clear}>Khôi phục mặc định {kind}</button>
 </details>;
}
