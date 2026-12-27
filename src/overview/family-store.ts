// Lưu lượt chạy gần nhất trong trình duyệt để mở lại app không phải chạy lại cả chục phút.
import type {Candle} from '../quant/types';
import type {FamilyQuote as Quote} from './family-history';
import type {familyReport} from './regime-lab';
import type {DetailReport} from './rule-detail';
import {fingerprint} from '../decision/snapshot';
import type {Settings} from '../model';
import {FAMILIES} from './families';

const KEY='quantlens.family-lab.v1';
export interface TodaySignal{symbol:string;key:string}
export interface SavedRun{stamp:string;asOf:string;report:ReturnType<typeof familyReport>;detail:DetailReport;today:TodaySignal[];failed:string[]}
// Tăng phiên bản khi đổi cách mô phỏng hoặc cấu trúc báo cáo.
// Băm từng chuỗi nến riêng để tránh tạo một chuỗi JSON khổng lồ cho cả rổ.
export const METHOD = 4;
export function dataStamp(index:Candle[], quotes:Quote[], settings:Settings, demo:boolean) {
  return fingerprint([
    METHOD, FAMILIES.map(f => [f.key, f.ids]), demo, settings, fingerprint(index),
    quotes.map(q => [q.symbol, q.industry,q.start,q.active, fingerprint(q.sessions)]),
  ]);
}
export function currentRun(saved:SavedRun|null, stamp:string) {
  return saved?.stamp === stamp ? saved : null;
}
export function loadRun():SavedRun|null{
  try{
    const v=JSON.parse(localStorage.getItem(KEY)??'null');
    return Array.isArray(v?.report?.matrix)&&Array.isArray(v.detail?.fits)&&Array.isArray(v.today)&&Array.isArray(v.failed)?v:null;
  }catch{return null;}
}
export function saveRun(run:SavedRun):boolean{
  try{localStorage.setItem(KEY,JSON.stringify(run));return true;}catch{return false;} // đầy bộ nhớ
}
