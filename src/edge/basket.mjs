import {sortRows} from './fit-store.mjs';

// Xếp theo vai trò đã kiểm định, sau đó theo ròng co về ngành.
// Không cộng điểm các quy tắc tương quan, không nâng vai trò khi thu hẹp rổ.
export function basket(people,ids,{symbols='',industry='',today=false,qualified=false}={}){
 const codes=symbols.trim().toUpperCase().split(/[\s,;]+/).filter(Boolean);
 const stocks=[],groups=new Map();
 for(const p of people){
  if(industry&&p.industry!==industry||codes.length&&!codes.includes(p.symbol))continue;
  const rows=p.rows.filter(r=>ids.has(r.id)&&(!today||r.today)&&(!qualified||usable(r))).sort(sortRows);
  if(!rows.length)continue;
  stocks.push({p,rows});
  for(const r of rows){
   if(!groups.has(r.id))groups.set(r.id,[]);
   groups.get(r.id).push({p,r});
  }
 }
 stocks.sort((a,b)=>sortRows(a.rows[0],b.rows[0])||a.p.symbol.localeCompare(b.p.symbol));
 const methods=[...groups].map(([id,list])=>({id,list:list.sort((a,b)=>sortRows(a.r,b.r)||a.p.symbol.localeCompare(b.p.symbol))}))
  .sort((a,b)=>sortRows(a.list[0].r,b.list[0].r)||a.id.localeCompare(b.id));
 return {stocks,methods};
}
export const usable=r=>['Chính (thử nghiệm)','Bổ trợ'].includes(r.role);
