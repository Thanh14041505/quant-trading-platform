export const INITIAL_VIEW={k:1,tx:0,ty:0};
export function zoomView(v,factor,px,py){
 const k=Math.max(1,Math.min(20,v.k*factor)),ratio=k/v.k;
 return k===1?{...INITIAL_VIEW}:{k,tx:px-(px-v.tx)*ratio,ty:py-(py-v.ty)*ratio};
}
export function panView(v,dx,dy){return {...v,tx:v.tx+dx,ty:v.ty+dy};}
