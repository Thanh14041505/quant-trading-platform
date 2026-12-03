export function addCalendarMonths(time,months){const d=new Date((time+7*3600)*1000);const targetMonth=d.getUTCMonth()+months,year=d.getUTCFullYear()+Math.floor(targetMonth/12),month=((targetMonth%12)+12)%12,last=new Date(Date.UTC(year,month+1,0)).getUTCDate();d.setUTCFullYear(year,month,Math.min(d.getUTCDate(),last));return d.getTime()/1000-7*3600;}
export function requireTechnicalMode(mode){if(mode!=='TECHNICAL')throw Error('Chưa được chạy backtest fundamental: thiếu lịch sử point-in-time và ngày công bố thực tế. Không dùng reportDate/createdDate làm ngày công bố.');}
export function holdSignals(candles,benchmark){
 const signals=new Map(),bm=new Map((benchmark||[]).map(b=>[new Date(b.time*1000).toLocaleDateString('en-CA',{timeZone:'Asia/Ho_Chi_Minh'}),b.close]));
 const avg=(p,i)=>i>=p-1?candles.slice(i-p+1,i+1).reduce((s,b)=>s+b.close,0)/p:null;
 for(let i=200;i<candles.length;i++){
  const b=candles[i],m50=avg(50,i),m100=avg(100,i),m200=avg(200,i),date=t=>new Date(t*1000).toLocaleDateString('en-CA',{timeZone:'Asia/Ho_Chi_Minh'}),base=bm.get(date(candles[i-60].time)),current=bm.get(date(b.time));
  const rs=base>0&&current>0?(b.close/candles[i-60].close)/(current/base)-1:null,ready=rs!=null;
  signals.set(i,{ready,buy:ready&&b.close>m50&&m50>m100&&m100>m200&&rs>0,sell:false,reason:'MA50 > MA100 > MA200, giá trên MA50 và RS60 > VNINDEX; giữ tới kỳ hạn hoặc SL/trailing.',anchor:m50,stop:null});
 }return signals;
}
export function attachIndexBenchmark(result,benchmark){const map=new Map((benchmark||[]).map(b=>[new Date(b.time*1000).toLocaleDateString('en-CA',{timeZone:'Asia/Ho_Chi_Minh'}),b]));const date=t=>new Date(t*1000).toLocaleDateString('en-CA',{timeZone:'Asia/Ho_Chi_Minh'}),first=map.get(date(result.firstTime)),capital=result.config.capital;
 const equity=result.equity.map(p=>({...p,vnindex:first?.open>0&&map.get(date(p.time))?capital*map.get(date(p.time)).close/first.open:null}));const complete=equity.length>0&&equity.every(p=>p.vnindex!=null),end=equity.at(-1),indexReturn=complete?(end.vnindex/capital-1)*100:null;
 const turnover=(result.trades.reduce((s,t)=>s+(t.entry+t.exit)*t.shares,0)+(result.openPosition?result.openPosition.entry*result.openPosition.shares:0))/(2*capital)*100;
 return {...result,equity,indexReturnPct:indexReturn,indexComplete:complete,turnoverPct:turnover,ownStockBuyHoldReturnPct:result.metrics.benchmarkReturnPct,mode:'TECHNICAL_ONLY',fundamentalBacktest:false};
}
