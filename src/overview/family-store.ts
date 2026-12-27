// Lưu lượt chạy gần nhất trong trình duyệt để mở lại app không phải chạy lại cả chục phút.
import type {Candle} from '../quant/types';
import type {Quote} from './market';
import type {familyReport} from './regime-lab';
import type {DetailReport} from './rule-detail';
import {vnDateFromUnix} from '../quant/dates';

const KEY='quantlens.family-lab.v1';
export interface TodaySignal{symbol:string;key:string}
export interface SavedRun{stamp:string;asOf:string;report:ReturnType<typeof familyReport>;detail:DetailReport;today:TodaySignal[];failed:string[]}
// Dấu vân tay dữ liệu: khác là kết quả đã cũ (phiên mới, đổi rổ, đổi demo/thật).
export function dataStamp(index:Candle[],quotes:Quote[]){
  const last=index.at(-1);
  return last?`${vnDateFromUnix(last.time)}|${last.close}|${index.length}|${quotes.length}`:'';
}
export function loadRun():SavedRun|null{
  try{
    const v=JSON.parse(localStorage.getItem(KEY)??'null');
    return v?.report?.matrix&&v.detail?.fits&&Array.isArray(v.today)?v:null;
  }catch{return null;}
}
export function saveRun(run:SavedRun):boolean{
  try{localStorage.setItem(KEY,JSON.stringify(run));return true;}catch{return false;} // đầy bộ nhớ
}
