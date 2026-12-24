import type {Analysis} from '../model';
import type {FocusRead} from '../focus';
import type {DecisionCode} from '../execution';

export type BuyRow={setup:string;symbol:string;status:string;zone:[number,number]|null;stop:number|null;target:number|null;why:string;score:number};
export type Conclusion={buy:BuyRow[];pending:BuyRow[];locked:BuyRow[]};
const buys=(d:DecisionCode)=>d==='BUY_NOW'||d==='PROBE';
const waits=(d:DecisionCode)=>d==='WAIT_PRICE'||d==='WAIT_CONFIRMATION';

/**
 * Gom ba danh sách để đọc cuối ngày. Không tạo luật mới.
 * `finals` là quyết định CUỐI (cùng nguồn với nút lọc của Scanner), đã gồm Focus và khoá thị trường;
 * `raw` là kế hoạch kỹ thuật trước các lớp đó. Kết luận mua / chờ chỉ được lấy từ `finals`,
 * để Tổng quan không bao giờ nói ngược Scanner.
 * - buy / pending: quyết định cuối là mua / chờ.
 * - locked: có kế hoạch kỹ thuật nhưng quyết định cuối không cho mua; chỉ để theo dõi, kèm lý do khoá.
 */
export function dailyConclusion(raw:readonly Analysis[],finals:readonly Analysis[],reads:readonly FocusRead[],minValue:number,limit=5,frozen=false):Conclusion{
 const read=new Map(reads.map(r=>[r.symbol,r])),final=new Map(finals.map(a=>[a.row.symbol,a]));
 const out:Conclusion={buy:[],pending:[],locked:[]};
 for(const a of raw){
  const symbol=a.row.symbol,r=read.get(symbol),f=final.get(symbol);
  if(!r||!f||r.avgValue<minValue)continue;
  const t=f.ticket??a.playbooks.find(p=>p.id===a.primaryId)?.ticket;
  const zone=t?.pricing?t.pricing.zone:t?{low:t.low,high:t.maxBuyPrice}:null;
  const row=(status:string,why:string):BuyRow=>({symbol,status,why,score:r.score,setup:a.primaryId??'KHÁC',
   zone:zone?[zone.low,zone.high]:null,stop:t?.sl??null,target:t?.tp1??null});
  if(buys(f.decision))out.buy.push(row(f.decision==='BUY_NOW'?'MUA':'THĂM DÒ',f.reason));
  else if(waits(f.decision)&&!frozen)out.pending.push(row(f.decision==='WAIT_PRICE'?'CHỜ GIÁ':'CHỜ XÁC NHẬN',f.reason));
  else if((buys(a.decision)||waits(a.decision)||waits(f.decision))&&zone)out.locked.push(row('ĐANG KHOÁ',f.reason));
 }
 for(const k of ['buy','pending','locked'] as const)
  out[k]=out[k].sort((a,b)=>b.score-a.score||a.symbol.localeCompare(b.symbol)).slice(0,limit);
 return out;
}
