const groups=[
 ['bank','Ngân hàng',['ACB','BID','CTG','HDB','MBB','STB','TCB','VCB','VPB']],
 ['consumer','Hàng tiêu dùng và bán lẻ',['MSN','MWG','PNJ','VNM']],
 ['property','Bất động sản',['VIC','VHM','VRE']],
 ['chemicals','Hóa chất',['DGC']],
 ['steel','Thép',['HPG','HSG','NKG','GDA','TLH','TVN','POM','VGS','SMC']],
 ['energy','Năng lượng',['GAS']],
 ['tech','Công nghệ',['FPT']],
 ['securities','Chứng khoán',['SSI']]
];

export function demoIndustryMembership(level){
 return Object.fromEntries(groups.flatMap(([id,name,symbols])=>symbols.map(symbol=>[
  symbol,{id:`demo-${id}`,name:`${name} · DEMO`,level,taxonomy:'DEMO'}
 ])));
}

export function demoMapSymbols(symbols){
 const bankSymbols=groups[0][2];
 const hasBankExample=bankSymbols.every(symbol=>symbol==='BID'||symbols.includes(symbol));
 // BID is left without a generated series when it is outside the original watchlist.
 return hasBankExample&&!symbols.includes('BID')?[...symbols,'BID']:symbols;
}
