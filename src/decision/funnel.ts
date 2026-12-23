import type {Analysis} from '../model';
import {DECISIONS,type DecisionCode} from '../execution';

/**
 * Đo phễu lọc: mỗi mã / mỗi playbook đang dừng ở cổng nào.
 * Mục đích: trả lời "vì sao hôm nay không có MUA" bằng số, trước khi quyết định chỉnh ngưỡng.
 * Chỉ đọc kết quả đã tính, không thay đổi quyết định.
 */
export interface FunnelRow {code:DecisionCode;label:string;count:number;symbols:string[]}
function group(items:{code:DecisionCode;symbol:string}[]):FunnelRow[]{
 const map=new Map<DecisionCode,string[]>();
 for(const x of items)map.set(x.code,[...(map.get(x.code)??[]),x.symbol]);
 return [...map].map(([code,symbols])=>({code,label:DECISIONS[code],count:symbols.length,symbols:symbols.sort()}))
  .sort((a,b)=>b.count-a.count||a.code.localeCompare(b.code));
}
export function buildFunnel(analyses:readonly Analysis[]){
 return {
  total:analyses.length,
  // Quyết định cuối của từng mã (đầu vào là scannerRows: đã gồm Focus và khoá thị trường).
  bySymbol:group(analyses.map(a=>({code:a.decision,symbol:a.row.symbol}))),
  // Theo từng setup đã nhận diện: thấy cổng chặn cả những kế hoạch không được chọn làm chính.
  byPlan:group(analyses.flatMap(a=>a.playbooks.filter(p=>p.candidate).map(p=>({code:p.decision,symbol:a.row.symbol})))),
 };
}
