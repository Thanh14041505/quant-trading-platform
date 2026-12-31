// Dùng cùng điều kiện xếp hạng cho dashboard và báo cáo kiểm tra bằng dòng lệnh.
export function evidence(report,stock,state,id,withDrift=true){
 const key=state+'|'+id,cell=stock.cells[key];
 const s=!withDrift&&cell?.drift?{...cell,drift:null}:cell;
 const group=stock.industry&&report.sectors[stock.industry+'|'+key];
 const n=group?group.count-Number(!!s):0;
 const peer=n>=3?(group.net*group.count-(s?.net??0))/n:null;
 const reasons=[];
 if(s?.drift?.weak)reasons.push('Hiệu quả giảm ở 5 lệnh cuối');
 if(!s||s.n<10||s.blocks<5||s.folds<2)reasons.push('Thiếu mẫu riêng mã');
 if(s){
  if(s.net<=0)reasons.push('Ròng không dương');
  if(s.excess<=0)reasons.push('Chưa hơn VNINDEX');
  if(s.heavy<=0)reasons.push('Không chịu được phí gấp đôi');
  if(s.trimmed<=0)reasons.push('Phụ thuộc lệnh tốt nhất');
  if(s.positive<2)reasons.push('Chưa có 2 đoạn dương');
 }
 if(peer===null)reasons.push('Thiếu 3 mã ngành khác');
 else if(peer<=0)reasons.push('Ngành chưa ủng hộ');
 if(report.failed.length)reasons.push('Rổ có lỗi');
 const scope=groupPass(group)?stock.industry:groupPass(report.pool?.[key],true)?'Toàn rổ':null;
 return {id,s,n,peer,scope,reasons,pass:!reasons.length,picked:stock.picks[state]===id};
}
export function orderEvidence(a,b){
 return Number(!!a.s?.drift?.weak)-Number(!!b.s?.drift?.weak)||Number(b.pass)-Number(a.pass)||Number(b.picked)-Number(a.picked)||Number(!!b.scope)-Number(!!a.scope)||
  (b.s?.n??0)-(a.s?.n??0)||(b.s?.net??0)-(a.s?.net??0)||a.id.localeCompare(b.id);
}
export function matches(report,state,ids,industry,search,mode){
 const list=[];
 for(const stock of report.stocks){
  if(industry&&stock.industry!==industry||!stock.symbol.includes(search.trim().toUpperCase()))continue;
  const fired=stock.latest.ids.filter(id=>ids.has(id));
  const warning=stock.latest.warnings.length>0;
  if(mode==='risk'&&!warning||mode==='live'&&!fired.length)continue;
  const choices=mode==='fit'?[...ids].filter(id=>stock.cells[state+'|'+id]||stock.picks[state]===id):fired;
  const rows=choices.map(id=>evidence(report,stock,state,id)).sort(orderEvidence);
  if(!rows.length&&mode!=='risk'&&!search.trim())continue;
  list.push({stock,rows});
 }
 return list.sort((a,b)=>a.rows.length&&b.rows.length?orderEvidence(a.rows[0],b.rows[0]):
  b.rows.length-a.rows.length||a.stock.symbol.localeCompare(b.stock.symbol));
}

export function groupPass(g,all=false){
 return !!g&&g.n>=(all?30:15)&&g.count>=(all?10:4)&&g.blocks>=3&&g.trimmed>0&&g.heavy>0&&g.excess>0&&g.up>g.count/2;
}

export function leads(report,industry,state,ids){
 const best=[];
 for(const id of ids){
  const k=state+'|'+id;
  const s=industry?report.sectors[industry+'|'+k]:report.pool[k];
  if(groupPass(s,!industry))best.push({id,s});
 }
 return best.sort((a,b)=>b.s.net-a.s.net||b.s.n-a.s.n||a.id.localeCompare(b.id));
}
