// Chỉ dùng dữ liệu tới nến báo. Biến động cao có ưu tiên để không trộn với xu hướng êm.
export const styles={fast:'Biến động cao',trend:'Theo xu hướng',range:'Đi ngang',mixed:'Chuyển tiếp'};
export function priceStyle(f,i){
 if(i<60||!(f.close[i]>0)||!Number.isFinite(f.atr14[i])||!Number.isFinite(f.adx14[i]))return null;
 const c=f.close;
 let path=0;
 for(let j=i-59;j<=i;j++)path+=Math.abs(c[j]-c[j-1]);
 const atr=100*f.atr14[i]/c[i],adx=f.adx14[i],eff=path?Math.abs(c[i]-c[i-60])/path:0;
 const kind=atr>=4?'fast':adx>=25&&eff>=.25?'trend':adx<20&&eff<.2?'range':'mixed';
 return {kind,atr,adx,eff,move:100*(c[i]/c[i-60]-1)};
}
