export function industryMembership(rows,level='3'){
 const map={},ambiguous=[];for(const r of rows||[]){if(String(r.industryLevel)!==String(level))continue;for(const symbol of String(r.codeList||'').split(',').map(x=>x.trim()).filter(Boolean)){
  const entry={id:String(r.industryCode),name:r.vietnameseName||r.englishName,level:String(level),taxonomy:'VNDIRECT',taxonomyVerified:'Provider classification; ICB version unverified'};
  if(map[symbol]&&map[symbol].id!==entry.id){map[symbol]=null;ambiguous.push(symbol);}else if(!(symbol in map))map[symbol]=entry;
 }}return {map,ambiguous:[...new Set(ambiguous)]};
}
