import type {Candle} from '../quant/types';
import {vnDateFromUnix} from '../quant/dates';

// Các nhánh chỉ đọc để đối chứng, không kết nối với nơi phát vé.
// Khóa end trước ngày phá đỉnh. Đỉnh cửa sổ không được gọi là đỉnh lịch sử.
export function blueSkyWindow(bars:readonly Candle[],anchor:string,asOf:string,window=252){
 const cut=bars.filter(b=>vnDateFromUnix(b.time)<=asOf);
 const at=cut.findIndex(b=>vnDateFromUnix(b.time)===anchor);
 if(!Number.isSafeInteger(window)||window<1||at<window||cut.some((x,i)=>!Number.isFinite(x.high)||x.high<=0||
  !Number.isFinite(x.close)||x.close<=0||x.close>x.high||i>0&&vnDateFromUnix(x.time)<=vnDateFromUnix(cut[i-1].time))||
  vnDateFromUnix(cut.at(-1)!.time)!==asOf)return null;
 const high=Math.max(...cut.slice(at-window,at).map(x=>x.high));
 return {anchor,asOf,high,breakout:cut[at].close>high,holding:cut.at(-1)!.close>high,
  age:cut.length-1-at,range:window};
}
export function evidenceNote(descriptive:boolean,closed:number,paired:number){
 if(descriptive||closed<20)return 'Chỉ mô tả · chưa đủ mẫu hoặc nhóm tham chiếu';
 if(!paired)return 'Thiếu dự báo ngoài mẫu';
 return 'Có đối chứng · chưa duyệt thay đổi luật';
}
