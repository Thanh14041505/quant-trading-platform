import type {SectorFlow} from '../recommend/engine';
import type {ParticipantHistoryRow} from '../institutional/participant-history';

export const FLOW_SESSIONS=5;
export type Buyer={symbol:string;foreign:number|null;prop:number|null;total:number;marks:string[]};

/**
 * Mã được khối ngoại + tự doanh mua ròng trong 5 phiên gần nhất, kèm nhãn mã đó đang nằm ở danh sách nào.
 * Đây là chỗ nối dòng tiền với danh sách mua / canh / Hold.
 * Một nhóm thiếu dù chỉ một phiên thì để trống, KHÔNG coi là 0, để không biến "thiếu dữ liệu" thành "không bán".
 */
export function topBuyers(rows:readonly ParticipantHistoryRow[],asOf:string,marks:ReadonlyMap<string,string[]>,limit=8){
 const dates=[...new Set(rows.filter(r=>r.date<=asOf).map(r=>r.date))].sort().slice(-FLOW_SESSIONS);
 // Phải có đủ số phiên và kết thúc đúng phiên đang xem, nếu không là số cũ.
 if(dates.length<FLOW_SESSIONS||dates.at(-1)!==asOf)return {dates,buyers:[] as Buyer[]};
 const bySymbol=new Map<string,Map<string,ParticipantHistoryRow>>();
 for(const r of rows)if(dates.includes(r.date))bySymbol.set(r.symbol,(bySymbol.get(r.symbol)??new Map()).set(r.date,r));
 const buyers=[...bySymbol].flatMap(([symbol,days])=>{
  const sum=(k:'f'|'p')=>{let total=0;for(const d of dates){const v=days.get(d)?.[k];if(v==null||!Number.isFinite(v))return null;total+=v;}return total;};
  const foreign=sum('f'),prop=sum('p'),total=(foreign??0)+(prop??0);
  return total>0?[{symbol,foreign,prop,total,marks:marks.get(symbol)??[]}]:[];
 });
 // Mã đang nằm trong danh sách nào đó xếp trước, rồi mới tới giá trị mua ròng.
 buyers.sort((a,b)=>Number(b.marks.length>0)-Number(a.marks.length>0)||b.total-a.total||a.symbol.localeCompare(b.symbol));
 return {dates,buyers:buyers.slice(0,limit)};
}
export const hotSectors=(flows:readonly SectorFlow[]|undefined)=>(flows??[]).filter(s=>s.inflow).slice(0,3);
