// Deterministic greedy complete-link groups. Not exhaustive maximal-clique enumeration.
export function correlationGroups(data,threshold=.55){
 if(!Number.isFinite(threshold)||threshold<.55||threshold>1)throw Error('Ngưỡng phải từ 0.55 đến 1.');
 const ids=data.labels.map((s,i)=>s==='VNINDEX'?-1:i).filter(i=>i>=0),pairs=[],neighbors=new Map(ids.map(i=>[i,new Set()]));
 for(let a=0;a<ids.length;a++)for(let b=a+1;b<ids.length;b++){
  const i=ids[a],j=ids[b],r=data.cells[i]?.[j];
  if(Number.isFinite(r)&&r>=threshold){pairs.push({symbols:[data.labels[i],data.labels[j]],r});neighbors.get(i).add(j);neighbors.get(j).add(i);}
 }
 pairs.sort((a,b)=>b.r-a.r||a.symbols.join(',').localeCompare(b.symbols.join(',')));
 const found=new Map();
 for(const seed of ids){
  const group=[seed];let candidates=[...neighbors.get(seed)].map(i=>({i,score:data.cells[i][seed]}));
  while(candidates.length){
   let best=0;for(let j=1;j<candidates.length;j++)if(candidates[j].score>candidates[best].score||(candidates[j].score===candidates[best].score&&data.labels[candidates[j].i]<data.labels[candidates[best].i]))best=j;
   const next=candidates[best].i;group.push(next);candidates.splice(best,1);candidates=candidates.filter(c=>neighbors.get(next).has(c.i)).map(c=>({i:c.i,score:Math.min(c.score,data.cells[c.i][next])}));
  }
  if(group.length<2)continue;
  const symbols=group.map(i=>data.labels[i]).sort(),values=[];
  for(let i=0;i<group.length;i++)for(let j=i+1;j<group.length;j++)values.push(data.cells[group[i]][group[j]]);
  found.set(symbols.join(','),{symbols,min:Math.min(...values),mean:values.reduce((a,b)=>a+b,0)/values.length,pairs:values.length});
 }
 const groups=[...found.values()].filter(g=>![...found.values()].some(h=>h.symbols.length>g.symbols.length&&g.symbols.every(s=>h.symbols.includes(s)))).sort((a,b)=>b.symbols.length-a.symbols.length||b.min-a.min||b.mean-a.mean||a.symbols.join(',').localeCompare(b.symbols.join(',')));
 return {threshold,groups:groups.slice(0,30),pairs:pairs.slice(0,100),groupCount:groups.length,pairCount:pairs.length,n:data.n,first:data.first,last:data.last,eligible:ids.length,omitted:data.omitted||0};
}
