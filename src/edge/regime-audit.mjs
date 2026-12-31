// Nhiều mã cùng hồi một ngày không tương đương nhiều lần dự báo độc lập.
// Mỗi cụm 20 phiên có cùng trọng số, kể cả cụm chỉ có một tín hiệu.
const avg=(rows,key)=>rows.length?rows.reduce((sum,r)=>sum+r[key],0)/rows.length:null;
export function audit(rows){
 if(!rows.length)return null;
 const blocks=new Map(),days=new Map(),folds=new Map();
 for(const t of rows){
  if(!blocks.has(t.block))blocks.set(t.block,[]);
  blocks.get(t.block).push(t);
  if(!folds.has(t.fold))folds.set(t.fold,[]);
  folds.get(t.fold).push(t);
  if(t.day)days.set(t.day,(days.get(t.day)??0)+1);
 }
 const byBlock=[...blocks.values()].map(a=>({net:avg(a,'net'),excess:avg(a,'excess')}));
 const net=avg(byBlock,'net'),excess=avg(byBlock,'excess'),n=byBlock.length;
 let peak=0,day=null;
 for(const [date,count] of days)if(count>peak){peak=count;day=date;}
 const paired=rows.filter(t=>t.pair);
 const exit=key=>paired.length?paired.reduce((s,t)=>s+t.pair[key],0)/paired.length:null;
 return {net,excess,days:days.size,day,peak,up:byBlock.filter(b=>b.net>0).length,
  without:n>1?(net*n-Math.max(...byBlock.map(b=>b.net)))/(n-1):null,
  positive:[...folds.values()].filter(v=>avg(v,'net')>0).length,
  pair:paired.length?{n:paired.length,base:avg(paired,'net'),half:avg(paired,'half'),five:exit('five'),
   ten:exit('ten'),twenty:exit('twenty'),ma:exit('ma'),index:exit('index')}:null};
}

// Các lối thoát chỉ dùng để đối chiếu. Không làm đổi tập lệnh gốc hay quyết định chọn trước.
// Dùng chính mô phỏng T+ và trần sàn của ma trận, đo ở mở cửa T+h sau ngày mua.
export function pairedExits(sim,i,cut,details=false){
 const cases=[['TIME',5],['TIME',10],['TIME',20],['MA',10]].map(([mode,h])=>sim.trade(i,'OPEN',mode,h));
 if(!cases.every(t=>t.state==='done'&&t.end<cut))return null;
 const [five,ten,twenty,ma]=cases;
 const pair={five:five.net,ten:ten.net,twenty:twenty.net,ma:ma.net,index:ten.net-ten.excess};
 if(details){
  for(const [key,t] of Object.entries({five,ten,twenty,ma})){
   pair[key+'Excess']=t.excess;
   pair[key+'Heavy']=t.heavy;
  }
 }
 return pair;
}

export function resilient(cell){
 const a=cell?.audit;
 return !!a&&cell.n>=10&&cell.net>0&&cell.heavy>0&&cell.excess>0&&cell.blocks>=5&&a.positive>=2&&a.net>0&&a.excess>0&&a.without>0&&a.peak*2<=cell.n;
}
