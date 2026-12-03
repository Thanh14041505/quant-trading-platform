// Keep the last observable box for up to three closes after a breach.
export function darvasAt(bars, horizon=40){
 const end=bars.length-1;
 for(let top=end-7;top>=Math.max(5,end-horizon);top--){
  const high=bars[top].high;
  if(bars.slice(Math.max(0,top-Math.ceil(horizon/2)),top).some(b=>b.high>=high))continue;
  if(bars.slice(top+1,top+4).some(b=>b.high>=high))continue;
  let low=Infinity,anchor=top+3;
  for(let j=top+3;j<end;j++){
   if(bars[j].high>high)break;
   if(bars[j].low<=low){low=bars[j].low;anchor=j;}
   if(j-anchor<3||low>=high)continue;
   const broken=bars.slice(j+1,end).findIndex(b=>b.close<low||b.close>high);
   if(broken<0||end-(j+1+broken)<=3)return {low,high,startIndex:top,knownAt:j};
   break;
  }
 }
 return null;
}
export function boxState(bars,box){
 if(!box)return null;
 const b=bars.at(-1),prev=bars.at(-2),position=(b.close-box.low)/(box.high-box.low);
 let state='Trong hộp';
 if(position<0)state=prev?.close<box.low&&b.high>=box.low?'Retest đáy từ dưới':'Dưới đáy';
 else if(position>1)state='Trên đỉnh';
 else if(prev?.close<box.low||b.low<box.low)state='Lấy lại đáy';
 else if(position<=.15)state='Sát đáy';
 return {...box,state,position};
}
