import {computeFeatures} from '../quant/indicators.ts';
import {confirmedPivots} from '../quant/pivots.ts';
import {vnDateFromUnix} from '../quant/dates.ts';
import {chartZones} from '../quant/chart-zones.ts';
import {closedChartFrame,trendLines} from '../quant/chart-structure.ts';
import {candlePatternsAt,CANDLE_PATTERN_GROUPS} from '../quant/candle-patterns.ts';
import {rangeAt} from '../money-flow/range.ts';
import {darvasAt,boxState} from './boxes.mjs';

export function impulse(bars){
 const f=computeFeatures(bars),reads=[];
 for(const [name,series,mid] of [['RSI',f.rsi14,50],['MFI',f.mfi14,50],['CMF',f.cmf20,0],['MACD histogram',f.macdHist,0]]){
  const v=series.slice(-4);
  if(v.length!==4||!v.every(Number.isFinite))continue;
  const last=v[3],delta=last-v[0];
  const up=last<mid&&delta>0&&last>v[2]&&v[2]>v[1],down=last>mid&&delta<0&&last<v[2]&&v[2]<v[1];
  reads.push({name,last,delta,up,down});
 }
 return {reads,up:reads.filter(x=>x.up).length,down:reads.filter(x=>x.down).length};
}
export function candlePatterns(bars){
 if(bars.length<6)return [];
 const a=bars.at(-2),b=bars.at(-1),prior=bars.at(-6);
 const body=Math.abs(b.close-b.open),span=b.high-b.low,out=candlePatternsAt(bars).flatMap(p=>[p.label,CANDLE_PATTERN_GROUPS[p.group]]);
 if(!(span>0))return out;
 if(body<=.08*span)out.push('Doji · lưỡng lự');
 const c=bars.at(-3),small=Math.abs(a.close-a.open)<.4*Math.abs(c.close-c.open),mid=(c.open+c.close)/2;
 if(small&&c.close<prior.close&&c.close<c.open&&a.low<=c.low&&b.close>b.open&&b.close>mid)out.push('Sao mai · ứng viên đảo tăng');
 if(small&&c.close>prior.close&&c.close>c.open&&a.high>=c.high&&b.close<b.open&&b.close<mid)out.push('Sao hôm · ứng viên đảo giảm');
 return out;
}
export function channel(bars){
 const end=bars.length-1;
 const line=trendLines(bars.slice(0,-1)).sort((a,b)=>b.confirmedIndex-a.confirmedIndex)[0];
 if(!line)return null;
 const rising=line.side==='RISING',start=line.first.index;
 const at=i=>line.first.price+line.slope*(i-start);
 const width=Math.max(...bars.slice(start,line.confirmedIndex+1).map((b,j)=>rising?b.high-at(start+j):at(start+j)-b.low));
 if(!(width>0))return null;
 const low=at(end)-(rising?0:width),high=low+width;
 return {start,slope:line.slope,low,high,state:bars[end].close<low?'Phá xuống kênh':bars[end].close>high?'Phá lên kênh':rising?'Kênh tăng':'Kênh giảm'};
}
export function formations(bars,pivots){
 const end=bars.length-1,last=bars[end].close,prev=bars[end-1].close,out=[];
 const p=[];
 for(const point of pivots){
  const old=p.at(-1);
  if(old?.kind===point.kind){if(point.kind==='H'?point.price>=old.price:point.price<=old.price)p[p.length-1]=point;}
  else p.push(point);
 }
 // "Vừa xác nhận" chỉ công nhận khi nến phá biên/neckline có khối lượng cải thiện
 // (≥1.1× TB ~10 nến trước). Dữ liệu quá ngắn thì không chặn.
 const volConfirm=()=>{
  if(end<3)return true;
  const prior=bars.slice(Math.max(0,end-10),end).filter(x=>Number.isFinite(x.volume)&&x.volume>0);
  if(prior.length<3)return true;
  const avg=prior.reduce((s,x)=>s+x.volume,0)/prior.length;
  return !(avg>0)||!Number.isFinite(bars[end].volume)||bars[end].volume>=avg*1.1;
 };
 const add=(name,level,sign,points)=>{
  if(!Number.isFinite(level)||!points.length)return;
  const from=points.at(-1).confirmedI;
  if(points.length>=3){
   const limit=sign>0?Math.min(...points.map(p=>p.price)):Math.max(...points.map(p=>p.price));
   if(bars.slice(from).some(b=>sign*(b.close-limit)<0))return;
  }
  if(bars.slice(from,end).some(b=>sign*(b.close-level)>0))return;
  const prices=points.map(x=>x.price??bars[x.i].close);
  const extreme=sign>0?Math.min(...prices):Math.max(...prices);
  const height=Math.abs(level-extreme);
  // Measured move: project the structure height from the confirmation level; stop sits at the pattern extreme.
  const target=height>0?level+sign*height:null;
  const crossed=sign*(last-level)>0&&sign*(prev-level)<=0;
  out.push({name,level,sign:sign>0?'tăng':'giảm',target,stop:extreme,height,state:crossed&&volConfirm()?'Vừa xác nhận':'Đang tạo',points:points.map(x=>x.i),anchors:points.map(x=>({i:x.i,price:x.price??bars[x.i].close}))});
 };
 const similar=(a,b)=>Math.abs(a-b)<=.035*Math.min(a,b);
 for(const sign of [1,-1]){
  const side=sign===1?'L':'H',q=p.slice(-5);
  const [a,n,b]=p.slice(-3);
  if(!b||b.kind!==side||end-b.i>25||a.i<5)continue;
  const preceded=x=>sign*(bars[x.i-5].close-x.price)>0;
  if(preceded(a)&&similar(a.price,b.price)&&sign*(n.price-(a.price+b.price)/2)>.045*b.price)
   add(sign===1?'Hai đáy · đảo tăng':'Hai đỉnh · đảo giảm',n.price,sign,[a,n,b]);
  if(q.length===5&&preceded(q[0])&&similar(q[0].price,q[4].price)){
   const [s1,n1,h,n2,s2]=q,level=sign===1?Math.max(n1.price,n2.price):Math.min(n1.price,n2.price);
   if(similar(n1.price,n2.price)&&sign*(level-s2.price)>.045*s2.price){
    if(sign*((s1.price+s2.price)/2-h.price)>.04*h.price)add(sign===1?'Vai đầu vai ngược · đảo tăng':'Vai đầu vai · đảo giảm',level,sign,q);
    else if(similar(h.price,s1.price)&&similar(h.price,s2.price))add(sign===1?'Ba đáy · đảo tăng':'Ba đỉnh · đảo giảm',level,sign,q);
   }
  }
 }
 const cup=p.slice(-4);
 if(cup.length===4&&cup[0].kind==='H'){
  const [l,b,r,h]=cup,depth=l.price-b.price;
  const floor=bars.slice(l.i,r.i+1).filter(x=>x.low<=b.price+.25*depth);
  if(l.i>=8&&l.price>bars[l.i-8].close*1.05&&r.i-l.i>=16&&similar(l.price,r.price)&&depth>.08*l.price&&floor.length>=3&&h.price>b.price+.5*depth&&h.i-r.i>=3&&end-h.i<=15)add('Cốc tay cầm · tiếp tăng',Math.max(r.price,l.price),1,cup);
 }
 if(end>=20){
  const pole=bars[end-6].close/bars[end-16].close-1,flag=bars.slice(end-5,end);
  const hi=Math.max(...flag.map(v=>v.high)),lo=Math.min(...flag.map(v=>v.low)),sign=Math.sign(pole);
  if(Math.abs(pole)>=.12&&(hi-lo)<.5*Math.abs(bars[end-6].close-bars[end-16].close)&&sign*(flag.at(-1).close-flag[0].close)<0)
   add(sign>0?'Cờ tăng · tiếp diễn':'Cờ giảm · tiếp diễn',sign>0?hi:lo,sign,[{i:end-6,confirmedI:end}]);
 }
 // --- Nêm / Tam giác / Hình chữ nhật: dùng các đỉnh–đáy swing gần nhất ---
 const recentP=p.filter(x=>end-x.i<=120),highs=recentP.filter(x=>x.kind==='H'),lows=recentP.filter(x=>x.kind==='L');
 const fit=arr=>{if(arr.length<2)return null;const f=arr[0],l=arr.at(-1),mid=(f.price+l.price)/2;return mid>0&&l.i>f.i?((l.price-f.price)/(l.i-f.i))/mid:null;};
 if(highs.length>=2&&lows.length>=2){
  const hs=fit(highs),ls=fit(lows),lastHigh=highs.at(-1),lastLow=lows.at(-1);
  const pts=[...highs.slice(-2),...lows.slice(-2)].sort((a,b)=>a.i-b.i);
  const firstI=Math.min(highs.at(-2).i,lows.at(-2).i),span=end-firstI;
  const priorClose=bars[Math.max(0,firstI-8)].close,trendUp=pts[0].price>priorClose,trendDown=pts[0].price<priorClose;
  const active=Math.max(lastHigh.i,lastLow.i)>=end-18,flat=.0012;
  if(hs!=null&&ls!=null&&span>=15&&active){
   if(hs<-flat&&ls<-flat&&hs<ls*1.1)add('Nêm giảm · đảo tăng',lastHigh.price,1,pts);
   else if(hs>flat&&ls>flat&&ls>hs*1.1)add('Nêm tăng · đảo giảm',lastLow.price,-1,pts);
   else if(Math.abs(hs)<=flat&&ls>flat)add('Tam giác tăng · thiên tăng',lastHigh.price,1,pts);
   else if(Math.abs(ls)<=flat&&hs<-flat)add('Tam giác giảm · thiên giảm',lastLow.price,-1,pts);
   else if(hs<-flat&&ls>flat){if(trendUp)add('Tam giác cân · tiếp tăng',lastHigh.price,1,pts);else if(trendDown)add('Tam giác cân · tiếp giảm',lastLow.price,-1,pts);}
   else if(Math.abs(hs)<=flat&&Math.abs(ls)<=flat){const hgt=lastLow.price>0?(lastHigh.price-lastLow.price)/lastLow.price:0;if(hgt>=.04&&hgt<=.25){if(trendUp)add('Hình chữ nhật · tiếp tăng',lastHigh.price,1,pts);else if(trendDown)add('Hình chữ nhật · tiếp giảm',lastLow.price,-1,pts);}}
  }
  // --- VCP (Minervini): nền co thắt dần, đáy nâng, volume cạn → pivot vượt đỉnh co cuối ---
  const hv=highs.slice(-3),lv=lows.slice(-3),depths=[];
  for(const h of hv){const lw=lv.find(l=>l.i>h.i);if(lw&&h.price>0)depths.push((h.price-lw.price)/h.price);}
  const higherLows=lv.length>=2&&lv.every((l,idx)=>idx===0||l.price>lv[idx-1].price);
  const narrowing=depths.length>=2&&depths.every((d,idx)=>idx===0||d<=depths[idx-1]*.8);
  const baseI=Math.min(hv[0].i,lv[0].i),priorLow=bars.slice(Math.max(0,baseI-30),baseI).reduce((m,x)=>Math.min(m,x.low),Infinity);
  const uptrend=Number.isFinite(priorLow)&&priorLow>0&&hv[0].price/priorLow-1>=.30;
  const vcpLast=hv.at(-1),dw=end-4>Math.max(0,end-24)?(()=>{const v5=bars.slice(end-4,end+1).reduce((s,x)=>s+x.volume,0)/5,pre=bars.slice(Math.max(0,end-24),end-4),v20=pre.length?pre.reduce((s,x)=>s+x.volume,0)/pre.length:0;return v20>0&&v5<=v20*.9;})():false;
  if(higherLows&&narrowing&&uptrend&&dw&&vcpLast.i>=end-18)add('VCP · co thắt (Minervini)',vcpLast.price,1,[...lv.slice(-2),vcpLast].sort((a,b)=>a.i-b.i));
 }
 // --- Cờ đuôi nheo (Pennant): cán mạnh + nhịp co hội tụ ngắn ---
 if(end>=24){
  const pole=bars[end-7].close/bars[end-17].close-1,cons=bars.slice(end-6,end+1),sign=Math.sign(pole);
  const chi=Math.max(...cons.map(v=>v.high)),clo=Math.min(...cons.map(v=>v.low));
  const early=cons[0].high-cons[0].low,late=cons.at(-1).high-cons.at(-1).low;
  if(Math.abs(pole)>=.12&&late<early*.7&&(chi-clo)<.6*Math.abs(bars[end-7].close-bars[end-17].close))
   add(sign>0?'Cờ đuôi nheo · tiếp tăng':'Cờ đuôi nheo · tiếp giảm',sign>0?chi:clo,sign,[{i:end-7,confirmedI:end}]);
 }
 // --- Kim cương: mở rộng rồi co lại qua 5 pivot (ít gặp, nhận diện thận trọng) ---
 const dia=p.slice(-5);
 if(dia.length===5&&end-dia[4].i<=12){
  const r1=Math.abs(dia[1].price-dia[0].price),r2=Math.abs(dia[2].price-dia[1].price),r3=Math.abs(dia[3].price-dia[2].price),r4=Math.abs(dia[4].price-dia[3].price);
  if(r2>r1&&r3>=r2*.8&&r4<r3*.8){
   const sign=dia[0].price>bars[Math.max(0,dia[0].i-8)].close?-1:1;
   add(sign>0?'Kim cương đáy · đảo tăng':'Kim cương đỉnh · đảo giảm',sign>0?Math.max(dia[1].price,dia[3].price):Math.min(dia[1].price,dia[3].price),sign,dia);
  }
 }
 return out;
}
// Vùng tích lũy FVG/Order Block tăng tính trực tiếp từ nến (khi engine không có SMC).
export function bullishFvgOb(bars){
 const end=bars.length-1,tags=[];
 if(end<20)return tags;
 const price=bars[end].close,pre=bars.slice(Math.max(0,end-20),end);
 const v20=pre.length?pre.reduce((s,x)=>s+x.volume,0)/pre.length:0,quiet=v20>0&&Number.isFinite(bars[end].volume)&&bars[end].volume<=v20*.85;
 let fvg=null;
 for(let i=end;i>=Math.max(2,end-60);i--){if(bars[i-2].high<bars[i].low){const lo=bars[i-2].high,hi=bars[i].low;if(price>=lo*.99&&price<=hi*1.01){fvg=[lo,hi];break;}}}
 let ob=null;
 for(let i=end-1;i>=Math.max(1,end-60);i--){const c=bars[i];if(c.close<c.open){const after=bars.slice(i+1,Math.min(bars.length,i+6));if(after.some(x=>x.close>c.high)){const lo=c.low,hi=c.high;if(price>=lo*.99&&price<=hi*1.01){ob=[lo,hi];break;}}}}
 if(fvg&&quiet)tags.push('Tích lũy trong FVG tăng');
 if(ob&&quiet)tags.push('Tích lũy trong OB tăng');
 return tags;
}
export function inspect(feed,frame,scale,swing=.065){
 const clock=feed.fetchedAt;
 const {bars:all}=closedChartFrame(feed.candles,frame,clock);
 const bars=all.slice(-510),end=bars.length-1;
 if(end<5)return null;
 const b=bars[end],p=confirmedPivots(bars.slice(0,-1)),momentum=impulse(bars),tags=candlePatterns(bars);
 const patterns=formations(bars,p),trend=channel(bars);
 let range=rangeAt(bars,end,scale);
 if(!range){
  for(let age=1;age<=3&&end-age>=0;age++){
   const prior=rangeAt(bars,end-age,scale);
   if(prior&&bars[end-age].close<prior.low){range=prior;break;}
  }
 }
 const boxes=[['Wyckoff',range],['Darvas',darvasAt(bars,{SHORT:20,MEDIUM:60,LARGE:120}[scale])]].filter(x=>x[1]).map(([name,box])=>({name,...boxState(bars,box)}));
 for(const box of boxes){
  tags.push(box.name+' · '+box.state);
  if(box.position>=0&&box.position<=1&&b.close/box.low<=1.15)tags.push(box.name+' · trong hộp, cao hơn giá đáy ≤15%');
  if(box.state!=='Sát đáy'&&box.position>=0&&box.position<=.15)tags.push(box.name+' · Sát đáy');
  if(box.state==='Lấy lại đáy'&&tags.some(t=>t.includes('đảo tăng')||t==='Đảo chiều tăng'))tags.push('Lấy lại đáy + nến đảo tăng');
  if(box.position<0&&momentum.up>=2)tags.push('Gãy đáy · lực giảm yếu dần');
 }
 if(momentum.up>=2)tags.push('Động lượng hồi sớm');
 if(momentum.down>=2)tags.push('Động lượng yếu sớm');
 if(trend)tags.push(trend.state);
 for(const x of patterns)tags.push(x.name+' · '+x.state);
 const recent=bars.slice(-5);
 const zones=chartZones(feed.candles,frame,clock,swing).filter(z=>z.side==='tăng'&&z.known<=recent[0].time&&recent.filter(x=>x.close>=z.low&&x.close<=z.high).length>=3&&b.close>=z.low&&b.close<=z.high&&(Math.max(...recent.map(x=>x.high))-Math.min(...recent.map(x=>x.low)))/b.close<=.08);
 for(const z of zones)tags.push('Tích lũy trong '+z.kind);
 for(const t of bullishFvgOb(bars))tags.push(t);
 // Full OHLCV + confirmed pivots so the chart can draw candlesticks, volume and swing markers.
 const pivots=p.map(x=>({i:x.i,kind:x.kind,price:x.price??bars[x.i].close}));
 return {date:vnDateFromUnix(b.time),bars:bars.map(v=>({time:v.time,open:v.open,high:v.high,low:v.low,close:v.close,volume:v.volume})),pivots,tags:[...new Set(tags)],boxes,patterns,trend,momentum,zones};
}
