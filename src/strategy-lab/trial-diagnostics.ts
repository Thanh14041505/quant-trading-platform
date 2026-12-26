// Đối chứng Sharpe trên cùng lịch train, không dùng kết quả test để chọn cấu hình.
// Bailey và López de Prado, Deflated Sharpe Ratio (2014) và CSCV (2017).
export type ReturnPoint={time:number;value:number};
const mean=(x:number[])=>x.reduce((s,v)=>s+v,0)/x.length;
const variance=(x:number[],m=mean(x))=>x.reduce((s,v)=>s+(v-m)**2,0)/(x.length-1);
function sharpe(x:number[]){
 const m=mean(x),sd=Math.sqrt(variance(x,m));
 return sd>0?m/sd:NaN;
}
// Xấp xỉ hàm phân phối chuẩn, sai số tuyệt đối dưới 8e-8.
function cdf(z:number){
 const x=Math.abs(z),t=1/(1+.2316419*x);
 const p=Math.exp(-x*x/2)/Math.sqrt(2*Math.PI)*t*(.31938153+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
 return z>=0?1-p:p;
}
function quantile(p:number){
 let lo=-8,hi=8;
 for(let i=0;i<50;i++){const mid=(lo+hi)/2;if(cdf(mid)<p)lo=mid;else hi=mid;}
 return (lo+hi)/2;
}

export function trialDiagnostics(trials:ReturnPoint[][]){
 const dates=trials[0]?.map(x=>x.time)??[],n=dates.length;
 const empty={trials:trials.length,usable:0,sessions:n,folds:0,pbo:null,dsr:null,descriptive:true};
 if(n<80||dates.some((d,i)=>!Number.isFinite(d)||(i>0&&d<=dates[i-1]))||
  trials.some(t=>t.length!==n||t.some((x,i)=>x.time!==dates[i]||!Number.isFinite(x.value))))return empty;
 const rows=trials.map(t=>t.map(x=>x.value)).filter(x=>Number.isFinite(sharpe(x)));
 const usable=rows.length;
 if(usable<2)return {...empty,usable};
 const scores=rows.map(sharpe),best=Math.max(...scores);
 const x=rows[scores.indexOf(best)],m=mean(x);
 const sd=Math.sqrt(variance(x,m)*(n-1)/n);
 const skew=mean(x.map(y=>((y-m)/sd)**3)),kurt=mean(x.map(y=>((y-m)/sd)**4));
 const gamma=.5772156649;
 // Giả định độc lập của số phép thử chỉ là xấp xỉ khi các rule tương quan.
 const benchmark=Math.sqrt(variance(scores))*((1-gamma)*quantile(1-1/usable)+gamma*quantile(1-1/(usable*Math.E)));
 const denom=1-skew*best+(kurt-1)*best*best/4;
 const dsr=denom>0&&scores.filter(s=>s===best).length===1?cdf((best-benchmark)*Math.sqrt(n-1)/Math.sqrt(denom)):null;
 let bad=0,folds=0;
 for(let mask=0;mask<256;mask++){
  if(mask.toString(2).split('1').length!==5)continue;
  const train=(i:number)=>!!(mask&(1<<Math.floor(i*8/n)));
  const a=rows.map(r=>sharpe(r.filter((_,i)=>train(i))));
  const b=rows.map(r=>sharpe(r.filter((_,i)=>!train(i))));
  if(!a.every(Number.isFinite)||!b.every(Number.isFinite))continue;
  const top=Math.max(...a);
  const selected=b.filter((_,i)=>a[i]===top);
  // Đồng hạng lấy hạng trung bình. Chia đều trọng số cho các ứng viên đồng hạng nhất.
  bad+=mean(selected.map(v=>Number(b.filter(z=>z<v).length+b.filter(z=>z===v).length/2<=usable/2)));
  folds++;
 }
 return {...empty,usable,folds,pbo:folds===70?bad/folds:null,dsr};
}
