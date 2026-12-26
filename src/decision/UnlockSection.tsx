import {useMemo} from 'react';
import type {Analysis,Feed} from '../model';
import {marketUnlock,strongerThanMarket} from './market-unlock';

export function UnlockSection({analyses,feeds,minValue,onOpen}:{analyses:readonly Analysis[];feeds:Record<string,Feed>;minValue:number;onOpen:(s:string)=>void}){
 const u=useMemo(()=>marketUnlock(feeds.VNINDEX),[feeds]);
 const strong=useMemo(()=>u?strongerThanMarket(analyses,feeds,minValue):[],[u,analyses,feeds,minValue]);
 if(!u)return null;
 return <details><summary>Khi nào được mua lại: VNINDEX {u.score} điểm, cần {u.need}</summary>
  {u.regime==='STRONG_BEAR'&&<p>40 điểm chỉ đưa thị trường về BEAR. Điểm thị trường không tự cấp quyền mua hay xác định tỷ lệ vốn.</p>}
  <ul>{u.conditions.map(c=><li key={c.label}>{c.met?'✅':'⬜'} {c.label}{c.met?'':' (+'+c.points+' điểm)'} · {c.detail}</li>)}</ul>
  <p>Mốc MA thay đổi theo từng phiên. Hết khoá thị trường chưa có nghĩa là có lệnh mua: mã vẫn phải qua các cổng còn lại.</p>
  <h4>Khoẻ hơn thị trường, để canh sẵn</h4>
  {!strong.length?<p>Chưa mã nào vượt VNINDEX ở cả 20 và 60 phiên mà còn trên MA20, MA50.</p>:
   <ul>{strong.map(x=><li key={x.symbol}><button type="button" className="ov-link" onClick={()=>onOpen(x.symbol)}>{x.symbol}</button> · hơn VNINDEX {x.rs20.toFixed(1)}% (20 phiên), {x.rs60.toFixed(1)}% (60 phiên), {x.rs120?.toFixed(1)??"—"}% (120 phiên) · chênh 20 phiên {x.diff20.toFixed(1)} điểm % · cách MA20 {x.stretch.toFixed(1)}%{x.atrs==null?" · Chưa đủ ATR":x.hot&&<strong> · Quá nóng ({x.atrs.toFixed(1)} ATR), chờ nghỉ, đừng đuổi</strong>}</li>)}</ul>}
 </details>;
}
