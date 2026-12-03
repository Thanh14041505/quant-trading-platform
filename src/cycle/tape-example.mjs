// A fixed teaching sample. The Cycle screen does not import it into Hold or Scanner.
export function sectorTapeExample() {
 const day='2026-09-30';
 const label='Dữ liệu giả lập · 12 mã, 3 nhóm';
 const days=[];
 for(let at=Date.parse('2026-05-01');at<=Date.parse(day);at+=864e5){
  const weekday=new Date(at).getUTCDay();
  if(weekday!==0&&weekday!==6)days.push(at/1000);
 }
 const fetchedAt=Date.parse(day+'T16:30:00+07:00');
 function feed(start,change,closeLocation){
  const candles=days.map((time,i)=>{
   const close=start*(1+change)**i;
   const range=close*.035;
   return {time,close,open:close,high:close+range*(1-closeLocation),low:close-range*closeLocation,volume:500_000};
  });
  return {candles,fetchedAt,sessionDate:day,source:'Ví dụ giả lập',cached:false};
 }
 const membership={},symbols=[];
 for(const group of ['A','B','C']){
  for(let i=1;i<=4;i++){
   const symbol=group+'M'+i;
   membership[symbol]={id:'sample-'+group,name:'Nhóm '+group};
   symbols.push(symbol);
  }
 }
 const leads=()=>feed(12_000,.002,.8);
 const weak=()=>feed(15_000,-.002,.2);
 const traded=leads(),noTrade=leads(),prior=leads();
 noTrade.candles.at(-1).volume=0;
 prior.candles.pop();
 prior.sessionDate=new Date(prior.candles.at(-1).time*1000).toISOString().slice(0,10);
 return {day,label,symbols,membership,feeds:{
  VNINDEX:feed(1_200,.0005,.5),
  AM1:leads(),AM2:leads(),AM3:leads(),
  BM1:traded,BM2:prior,BM3:noTrade,
  CM1:weak(),CM2:weak(),CM3:weak(),CM4:weak(),
 }};
}
