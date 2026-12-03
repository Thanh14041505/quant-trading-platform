import {inspect} from './engine.mjs';
self.onmessage=({data:{feeds,frame,scale,swing}})=>{
 const rows=[],errors=[];
 for(const [symbol,feed] of Object.entries(feeds)){
  try{
   const result=inspect(feed,frame,scale,swing);
   if(result)rows.push({symbol,...result});
   else errors.push(symbol+' · thiếu nến');
  }catch(e){errors.push(symbol+' · '+e.message);}
 }
 self.postMessage({rows,errors});
};
