import type {Analysis} from '../model';
import type {FocusRead} from '../focus';

export type BuyRow={symbol:string;status:string;zone:[number,number]|null;stop:number|null;target:number|null;why:string;score:number};
export type Conclusion={buy:BuyRow[];pending:BuyRow[];held:BuyRow[]};

/**
 * Gom kết quả Scanner + Focus thành ba danh sách để đọc cuối ngày. Không tạo luật mới, không đổi quyết định.
 * - buy:     Focus đã duyệt (MUA hoặc THĂM DÒ).
 * - pending: kế hoạch đúng nhưng giá chưa vào vùng / chờ xác nhận, tức có thể canh ở phiên sau.
 * - held:    engine cho mua nhưng Focus chưa duyệt; hiện lý do để không có tín hiệu nào "biến mất" âm thầm.
 * Chỉ lấy mã đạt thanh khoản mở mua (minValue của Focus).
 */
export function dailyConclusion(analyses:readonly Analysis[],reads:readonly FocusRead[],minValue:number,limit=5):Conclusion{
 const read=new Map(reads.map(r=>[r.symbol,r]));
 const out:Conclusion={buy:[],pending:[],held:[]};
 for(const a of analyses){
  const symbol=a.row.symbol,r=read.get(symbol);
  if(!r||r.avgValue<minValue)continue;
  const plan=a.playbooks.find(p=>p.id===a.primaryId),t=plan?.ticket;
  const zone=t?.pricing?t.pricing.zone:t?{low:t.low,high:t.maxBuyPrice}:null;
  const row=(status:string,why:string):BuyRow=>({symbol,status,why,score:r.score,
   zone:zone?[zone.low,zone.high]:null,stop:t?.sl??null,target:t?.tp1??null});
  if(r.buy==='READY'||r.buy==='PROBE')out.buy.push(row(r.buy==='READY'?'MUA':'THĂM DÒ',r.buyText));
  else if(a.decision==='BUY_NOW'||a.decision==='PROBE')out.held.push(row('CHƯA DUYỆT',r.exclusions.join(' · ')||r.buyText));
  else if((a.decision==='WAIT_PRICE'||a.decision==='WAIT_CONFIRMATION')&&zone)
   out.pending.push(row(a.decision==='WAIT_PRICE'?'CHỜ GIÁ':'CHỜ XÁC NHẬN',a.reason));
 }
 for(const k of ['buy','pending','held'] as const)
  out[k]=out[k].sort((a,b)=>b.score-a.score||a.symbol.localeCompare(b.symbol)).slice(0,limit);
 return out;
}
