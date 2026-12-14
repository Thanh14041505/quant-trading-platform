export interface Rect {x:number;y:number;width:number;height:number}
export interface Weighted {name:string;weight:number}
export function weightedOrder(a:Weighted,b:Weighted){
  return b.weight-a.weight||a.name.localeCompare(b.name,'vi');
}

// Recursively bisect the long side near half the mass, preserving exact area shares.
export function treemap<T extends Weighted>(items:T[],bounds:Rect) {
  const result:{item:T;box:Rect}[]=[];
  function place(list:T[],box:Rect) {
    if(!list.length)return;
    if(list.length===1){result.push({item:list[0],box});return;}
    const total=list.reduce((s,v)=>s+v.weight,0);
    let cut=1,sum=list[0].weight;
    while(cut<list.length-1&&Math.abs(total/2-sum-list[cut].weight)<Math.abs(total/2-sum)){
      sum+=list[cut++].weight;
    }
    const {width,height,x,y}=box;
    if(width>=height){
      const split=width*(sum/total);
      place(list.slice(0,cut),{...box,width:split});
      place(list.slice(cut),{...box,x:x+split,width:width-split});
    }else{
      const split=height*(sum/total);
      place(list.slice(0,cut),{...box,height:split});
      place(list.slice(cut),{...box,y:y+split,height:height-split});
    }
  }
  place(items.filter(d=>d.weight>0&&Number.isFinite(d.weight)).sort(weightedOrder),bounds);
  return result;
}
