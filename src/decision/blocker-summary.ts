import type {BuyGateId} from '../execution';

const GROUPS:Record<BuyGateId,string>={
 data:'Dữ liệu và thanh khoản',liquidity:'Dữ liệu và thanh khoản',priceFloor:'Dữ liệu và thanh khoản',
 policy:'Chính sách và cảnh báo',veto:'Chính sách và cảnh báo',
 setup:'Chưa có setup hoặc chờ xác nhận',confirmation:'Chưa có setup hoặc chờ xác nhận',volume:'Chưa có setup hoặc chờ xác nhận',
 plan:'Vùng giá và kế hoạch',price:'Vùng giá và kế hoạch',
 reward:'Biên lời và R:R',rr:'Biên lời và R:R',budget:'Vốn và rủi ro mỗi lệnh',focus:'Điểm ưu tiên Focus',
};
export type BlockerRow={group:string;affected:number;only:number;examples:string[]};

/**
 * Gom trở ngại theo nhóm để trả lời "nới nhóm nào thì có ý nghĩa".
 * - affected: số mã vướng nhóm này (một mã có thể vướng nhiều nhóm).
 * - only: số mã CHỈ vướng nhóm này. Đây là trần số mã có thể mở ra nếu nới riêng nhóm đó,
 *   không phải cam kết, vì engine còn xét lại toàn bộ sau khi đổi.
 */
export function summarizeBlockers(rows:readonly {symbol:string;gates:readonly {id:BuyGateId}[]}[]):BlockerRow[]{
 const out=new Map<string,BlockerRow>();
 for(const r of rows){
  const groups=[...new Set(r.gates.map(g=>GROUPS[g.id]))];
  for(const group of groups){
   const row=out.get(group)??{group,affected:0,only:0,examples:[]};
   row.affected++;
   if(groups.length===1){row.only++;if(row.examples.length<8)row.examples.push(r.symbol);}
   out.set(group,row);
  }
 }
 return [...out.values()].sort((a,b)=>b.only-a.only||b.affected-a.affected||a.group.localeCompare(b.group));
}
