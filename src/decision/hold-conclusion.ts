import type {RecommendReport,Pick as StockPick} from '../recommend/engine';

export type HoldRow={symbol:string;status:string;zone:[number,number]|null;price:number;stop:number|null;why:string;score:number};
export type HoldConclusion={income:HoldRow[];hold:HoldRow[];waiting:HoldRow[];technicalOnly:HoldRow[];missingFinancials:number};

const inZone=(p:StockPick)=>p.rangeEntry?.state==='IN_RANGE'&&!!p.buyZone&&p.price>=p.buyZone[0]&&p.price<=p.buyZone[1];
const row=(p:StockPick,status:string,why:string):HoldRow=>
 ({symbol:p.symbol,status,why,zone:p.buyZone,price:p.price,stop:p.stop,score:p.score});
const top=(rows:HoldRow[],limit:number)=>rows.sort((a,b)=>
 Number(b.status.startsWith('TRONG'))-Number(a.status.startsWith('TRONG'))||b.score-a.score||a.symbol.localeCompare(b.symbol)).slice(0,limit);

/**
 * Danh sách trung / dài hạn cho kết luận cuối ngày. Chỉ sắp xếp lại kết quả của Khuyến nghị tổng hợp,
 * không thêm tiêu chí. Mã trong vùng gom xếp trước vì đó là việc có thể cân nhắc ngay.
 * - income: đạt đủ kế hoạch cổ tức. hold: đạt PTKT + cơ bản. waiting: định giá còn cao hơn tham chiếu.
 * - technicalOnly: chỉ hiện khi chưa có mã nào đạt cơ bản, để không nhầm PTKT với đã kiểm tra cơ bản.
 */
export function holdConclusion(report:Pick<RecommendReport,'hold'|'holdWatch'|'technicalHold'|'missingFinancials'>,limit=5):HoldConclusion{
 const view=(p:StockPick)=>row(p,inZone(p)?'TRONG VÙNG GOM':'CHỜ GIÁ',p.incomePlan?.eligible?p.incomePlan.detail:p.label??p.thesis);
 const income=report.hold.filter(p=>p.incomePlan?.eligible);
 const hold=report.hold.filter(p=>!p.incomePlan?.eligible);
 return {
  income:top(income.map(view),limit),
  hold:top(hold.map(view),limit),
  waiting:top(report.holdWatch.map(p=>row(p,'CHỜ ĐỊNH GIÁ',p.label??p.thesis)),limit),
  technicalOnly:report.hold.length||report.holdWatch.length?[]:
   top(report.technicalHold.map(p=>row(p,inZone(p)?'TRONG VÙNG (CHỈ PTKT)':'CHỜ GIÁ',p.label??p.thesis)),limit),
  missingFinancials:report.missingFinancials.length,
 };
}
