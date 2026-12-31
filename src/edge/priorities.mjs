import {liquidityFloor} from '../liquidity';
import {orderEvidence,evidence} from './radar-view.mjs';
import {resilient} from './regime-audit.mjs';

export const hasTicket=p=>p?.short?.tier==='BUY'&&!!p.decision?.finalTicket;
export const fitLabel=['Chưa đủ cơ sở','Quan sát · mẫu mỏng','Ứng viên riêng mã','Đạt bộ lọc mã'];
export function support(row){
 const s=row.s;
 if(s?.drift?.weak)return 0;
 if(row.pass)return 3;
 if(!(s?.net>0&&s.heavy>0))return 0;
 if(row.picked&&s.n>=3&&s.excess>0&&s.trimmed>0&&s.blocks>=2)return 2;
 // Nêu giả thuyết cần kiểm tra khi mẫu riêng còn mỏng. Không gộp với nhóm phù hợp.
 if(s.n>=3&&s.blocks>=3&&(s.n<10||s.folds<2)&&(s.trimmed>0||s.excess>0)&&(row.peer>0||s.trimmed>0&&s.excess>0))return 1;
 return 0;
}
const order=(a,b)=>support(b)-support(a)||Number(resilient(b.s))-Number(resilient(a.s))||Number(b.s?.trimmed>0)-Number(a.s?.trimmed>0)||orderEvidence(a,b);

// Chọn đúng cặp mã × quy tắc. Một tín hiệu khác cùng mã không được hưởng kết quả của quy tắc tốt.
export function currentFits(list,firedOnly=false){
 return list.flatMap(({stock,rows})=>{
  const choices=rows.filter(r=>support(r)>=2&&(!firedOnly||stock.latest.ids.includes(r.id))).sort(order);
  return choices.length?[{stock,rows:choices}]:[];
 }).sort((a,b)=>order(a.rows[0],b.rows[0])||a.stock.symbol.localeCompare(b.stock.symbol));
}

export function watchlist(list,settings,book){
 const floor=liquidityFloor('entry',settings.minValue*1e6);
 const ranked=list.map(({stock,rows})=>{
  const choices=[...rows].sort(order),top=choices[0],profile=book?.profiles.get(stock.symbol);
  const reason=stock.latest.warnings.length?'Kèm cảnh báo':!(stock.price>=settings.minPrice)?'Dưới ngưỡng giá':
   !(stock.avgValue20>=floor)?'Thiếu thanh khoản':top.s?.drift?.weak?'Hiệu quả giảm':!support(top)?'Thiếu xác nhận':null;
  return {stock,rows:choices,reason,ticket:hasTicket(profile),level:support(top)};
 }).sort((a,b)=>Number(!!a.reason)-Number(!!b.reason)||Number(b.ticket)-Number(a.ticket)||
  order(a.rows[0],b.rows[0])||a.stock.symbol.localeCompare(b.stock.symbol));
 const shortlist=[],perGroup=new Map();
 for(const row of ranked){
  const group=row.stock.industry,used=perGroup.get(group)??0;
  if(row.reason||used>=2)continue;
  shortlist.push(row);
  perGroup.set(group,used+1);
  if(shortlist.length===5)break;
 }
 return {ranked,shortlist,floor};
}

export function leaders(report,industry,state,id){
 return report.stocks.filter(p=>(!industry||industry===p.industry)&&p.cells[state+'|'+id]?.net>0)
  .map(stock=>({stock,row:evidence(report,stock,state,id),active:report.current===state&&stock.latest.ids.includes(id)}))
  .sort((a,b)=>Number(b.row.pass)-Number(a.row.pass)||Number(b.row.s.n>=3)-Number(a.row.s.n>=3)||
   b.row.s.net-a.row.s.net||b.row.s.n-a.row.s.n||a.stock.symbol.localeCompare(b.stock.symbol));
}

// Giữ lựa chọn nguyên gốc của từng đoạn. Bộ lọc hiển thị không được chọn lại bằng kết quả tương lai.
export function sections(report,stock){
 if(!stock)return [['Theo mã',report.validation],['Theo ngành',report.sectorTest]];
 const peers=new Set(report.stocks.filter(p=>p.industry===stock.industry).map(p=>p.symbol));
 const self=p=>p.symbol===stock.symbol;
 return [['Riêng '+stock.symbol,report.validation.filter(self)],
  ...(stock.industry?[['Theo ngành '+stock.industry,report.sectorTest.filter(p=>peers.has(p.symbol))],
  [stock.symbol+' dùng quy tắc ngành',report.sectorTest.filter(self)]]:[])];
}
