import type {Trade,Regime,Strategy} from './regime-lab';

const mean=(values:number[])=>values.reduce((sum,value)=>sum+value,0)/values.length;

// Tính theo nhóm lệnh cùng phiên vào để phản ánh việc nhiều mã cùng chịu một cú sốc thị trường.
export function sessionInterval(trades:readonly Trade[]):[number,number]|null{
  const groups=new Map<number,number[]>();
  for(const trade of trades){
    const rs=groups.get(trade.entry)??[];
    rs.push(trade.r);
    groups.set(trade.entry,rs);
  }
  const count=trades.length,k=groups.size;
  if(k<10)return null;
  const avg=mean(trades.map(trade=>trade.r));
  const variance=[...groups.values()].reduce((sum,rs)=>sum+(rs.reduce((r,x)=>r+x-avg,0))**2,0);
  const half=2.262*Math.sqrt(k/(k-1)*variance)/count;
  return [avg-half,avg+half];
}

// Mỗi mã có một phần vốn bằng nhau. Vị thế đang mở được định giá theo giá đóng cửa từng phiên.
// Vốn trong mỗi phần được tái sử dụng sau khi thoát. Các phần chưa vào lệnh giữ tiền.
export function sleeveDrawdown(trades:readonly Trade[],symbols:number){
  const changes=new Map<number,number>(),capital=new Map<string,number>();
  for(const trade of [...trades].sort((a,b)=>a.entry-b.entry)){
    let last=1;
    const initial=capital.get(trade.symbol)??1;
    for(const [offset,next] of trade.marks.entries()){
      const session=trade.entry+offset;
      changes.set(session,(changes.get(session)??0)+initial*(next-last));
      last=next;
    }
    capital.set(trade.symbol,initial*last);
  }
  let nav=symbols,peak=symbols,drawdown=0;
  for(const [,change] of [...changes].sort(([a],[b])=>a-b)){
    nav+=change;
    peak=Math.max(peak,nav);
    drawdown=Math.max(drawdown,(peak-nav)/peak);
  }
  return drawdown*100;
}

type Selection={from:number;strategy:Strategy};
export function walkForward(trades:readonly Trade[],regime:Regime,first:number,sessions:number,minTrades:number,keys:readonly Strategy[]=['breakout','pullback','reversal']){
  const tested:Trade[]=[],selected:Selection[]=[];
  // Mỗi đoạn 20 phiên chọn lại từ các lệnh đã thoát trước đoạn đó.
  // Không dùng lệnh còn mở hoặc tín hiệu phát trước ranh giới để chấm đoạn kiểm định.
  for(let from=first+60;from<sessions;from+=20){
    const training=new Map<Strategy,number[]>();
    for(const trade of trades){
      if(trade.regime!==regime||trade.exit>=from)continue;
      const rs=training.get(trade.strategy)??[];
      rs.push(trade.r);
      training.set(trade.strategy,rs);
    }
    const best=[...training].filter(([,rs])=>rs.length>=minTrades).map(([strategy,rs])=>({strategy,avg:mean(rs)}))
      .filter(row=>row.avg>0).sort((a,b)=>b.avg-a.avg||a.strategy.localeCompare(b.strategy))[0];
    if(!best)continue;
    selected.push({from,strategy:best.strategy});
    tested.push(...trades.filter(t=>t.regime===regime&&t.strategy===best.strategy&&t.signal>=from&&t.signal<from+20));
  }
  const byStrategy=keys.map(strategy=>{
    const rows=tested.filter(trade=>trade.strategy===strategy);
    return {strategy,n:rows.length,avg:rows.length?mean(rows.map(trade=>trade.r)):null,interval:sessionInterval(rows)};
  });
  return {selected,tested,byStrategy};
}
