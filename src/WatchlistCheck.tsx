import {useState} from 'react';
import {parseWatchlist} from './model';

// Chỉ sửa bản nháp theo lựa chọn rõ ràng. Mã vắng trong một nguồn vẫn có thể hợp lệ.
export function WatchlistCheck({value,change,apiKey}:{value:string;change:(next:string)=>void;apiKey:string}){
 const [listed,setListed]=useState<Set<string>>(),[busy,setBusy]=useState(false),[error,setError]=useState('');
 let codes:string[]=[];
 try{codes=parseWatchlist(value);}catch{/* Biểu mẫu kiểm tra cú pháp khi lưu. */}
 const missing=codes.filter(code=>listed?!listed.has(code):code==='VDV');
 async function check(){
   setBusy(true);setError('');
   try{
     const {loadUniverse}=await import('./hold/client.mjs');
     const result=await loadUniverse({apiKey});
     if(!result.symbols.length||result.responses.some(r=>r.rejected))throw Error();
     setListed(new Set(result.symbols));
   }catch{setError('Không tải đủ danh sách niêm yết. Giữ nguyên danh sách cá nhân.');}
   finally{setBusy(false);}
 }
 return <>
   <button className="button subtle" disabled={busy||!codes.length} onClick={check}>{busy?'Đang đối chiếu…':'Kiểm tra mã niêm yết'}</button>
   {error&&<p role="alert">{error}</p>}
   {listed&&!missing.length&&!error&&codes.length>0&&<p role="status">Đã khớp {codes.length} mã với danh sách niêm yết.</p>}
   {!!missing.length&&<div className="warning">
    <p>{listed?'Chưa khớp với nguồn niêm yết. Hãy kiểm tra trước khi bỏ.':'VDV đã được bỏ khỏi rổ chung. Danh sách cá nhân vẫn giữ mã này.'} Chỉ áp dụng khi lưu cài đặt.</p>
    {missing.map(code=><button key={code} className="button subtle" onClick={()=>change(codes.filter(x=>x!==code).join(', '))}>Bỏ {code}</button>)}
   </div>}
 </>;
}
