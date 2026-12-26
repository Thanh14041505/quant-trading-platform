type Item={symbol:string;sector:string;risk:number};
// Chỉ so với các khoản đã được cấp trong mô phỏng gốc, không tái cấp phần bị loại.
export function auditSlots(current:Item[],proposed:Item[],cap:number|null){
 const risk=new Map<string,number>(),sectors=new Map<string,string>();
 const add=(x:Item)=>{
  if(!x.symbol||!x.sector?.trim()||!Number.isFinite(x.risk)||x.risk<0||
   (sectors.has(x.symbol)&&sectors.get(x.symbol)!==x.sector))throw Error('Thiếu hoặc xung đột ngành / rủi ro mã');
  risk.set(x.symbol,(risk.get(x.symbol)??0)+x.risk);
  sectors.set(x.symbol,x.sector);
 };
 current.forEach(add);
 const size=(sector:string)=>[...sectors.values()].filter(s=>s===sector).length;
 const over=risk.size>8||[...sectors.values()].some(s=>size(s)>3);
 const decisions=proposed.map(x=>{
  const fresh=!risk.has(x.symbol);
  const issue=cap==null||!Number.isFinite(cap)?'Thiếu trần rủi ro':over?'Danh mục đã vượt hạn mức':
   fresh&&risk.size>=8?'Đủ 8 mã':fresh&&size(x.sector)>=3?'Ngành đủ 3 mã':
   (risk.get(x.symbol)??0)+x.risk>cap?'Vượt rủi ro mã':null;
  if(!issue)add(x);
  return {symbol:x.symbol,issue};
 });
 return {count:risk.size,over,risk,decisions};
}
