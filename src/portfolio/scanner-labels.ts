type Exchange='HOSE'|'HNX'|'UPCOM';
const known=new Set(['HOSE','HNX','UPCOM']);
// Accept partial metadata. An omitted field must not clear a verified industry.
export function scannerLabels(text:string,symbols:string[]){
 const allowed=new Set(symbols),exchanges:Record<string,Exchange>={},sectors:Record<string,string>={};
 const seen=new Set<string>();
 for(const raw of text.split(/[;\n]/)){
  if(!raw.trim())continue;
  const parts=raw.split(',').map(x=>x.trim()),symbol=parts[0].toUpperCase(),exchange=parts[1]?.toUpperCase(),sector=parts[2];
  if(!allowed.has(symbol))throw Error('Mã chưa thuộc rổ xét · '+symbol);
  if(seen.has(symbol))throw Error('Nhãn trùng mã · '+symbol);
  if(parts.length>3||!sector&&!exchange||exchange&&!known.has(exchange))
   throw Error('Nhãn không hợp lệ · '+symbol+' · nhập MÃ,SÀN,NGÀNH.');
  if(exchange)exchanges[symbol]=exchange as Exchange;
  if(sector)sectors[symbol]=sector;
  seen.add(symbol);
 }
 return {exchanges,sectors};
}
