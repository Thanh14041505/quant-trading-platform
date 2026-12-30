import {sizeShares} from '../risk-sizing';
import {mean} from './signals.mjs';

// Cực trị chỉ xác nhận khi đã đóng đủ hai nến bên phải. Không dùng đỉnh vừa tạo làm cản.
export function shape(a,i){
 const highs=[],lows=[];
 for(let j=Math.max(2,i-50);j<=i-3;j++){
  const w=a.slice(j-2,j+3);
  if(w.every(b=>b===a[j]||b.high<a[j].high))highs.push(a[j].high);
  if(w.every(b=>b===a[j]||b.low>a[j].low))lows.push(a[j].low);
 }
 const cap=highs.at(-1),floor=lows.at(-1),b=a[i],p=a[i-1];
 const trend=cap>highs.at(-2)&&floor>lows.at(-2);
 const lost=floor>0&&b.close<floor;
 const spring=b.low<floor&&b.close>floor&&p.close>=floor;
 const bos=b.close>cap&&p.close<=cap;
 return {cap,floor,trend,lost,bos,spring,name:lost?'Mất đáy':bos?'Vượt đỉnh xác nhận':spring?'Thủng rồi lấy lại':trend?'Đỉnh và đáy cao dần':'Chưa rõ xu hướng'};
}

export function stress(a,i,atr,settings){
 const p=a[i].close,draw=[],gap=[];
 for(let j=Math.max(1,i-251);j<=i-2;j++){
  if(!(a[j].open>0&&a[j-1].close>0))continue;
  draw.push(Math.max(0,1-Math.min(a[j].low,a[j+1].low,a[j+2].low)/a[j].open));
  gap.push(Math.max(0,1-a[j].open/a[j-1].close));
 }
 if(draw.length<60||!(atr>0&&p>0))return null;
 const q=x=>x.sort((a,b)=>a-b)[Math.ceil(x.length*.95)-1];
 const adverse=q(draw),overnight=q(gap),loss=Math.max(2*atr,p*adverse);
 return {n:draw.length,atr,adverse:100*adverse,overnight:100*overnight,loss,
  qty:sizeShares({capital:settings.capital,riskPct:settings.risk,riskMultiplier:1,maxPositionPct:settings.maxPosition,unitLoss:loss,unitBuyCost:p})};
}

export function diagnostic(cuts,settings){
 const pairs=new Map(),counts=new Map(),sets=new Map();
 let latest=null;
 function visit(data,index,i,fires,sim){
  const {a,f,off,week}=data,k=i+off;
  if(k<cuts[0])return;
  const s=shape(a,i),b=a[i];
  if(k===index.length-1)latest={...s,stress:stress(a,i,f.atr14[i],settings),cmf:f.cmf20[i],turnover:mean(a.slice(-20).map(d=>d.close*d.volume))};
  const ids=[...new Set(fires)].sort();
  ids.forEach((id,j)=>{
   counts.set(id,(counts.get(id)||0)+1);
   for(const other of ids.slice(j+1)){
    const key=id+' / '+other;pairs.set(key,(pairs.get(key)||0)+1);
   }
  });
  const record=(label,entry='OPEN',exit='BASE',duration=10)=>{
   if(!sets.has(label))sets.set(label,[]);
   const tape=sets.get(label);
   if(tape.at(-1)?.end>=k)return;
   const trade=sim.trade(i,entry,exit,duration);
   if(trade.state==='done'&&trade.end<cuts.find(c=>c>k))tape.push(trade);
  };
  if(ids.includes('EMA20')){
   record('EMA20 gốc');
   const gates={Tuần:week(i),RS:b.close/a[i-20].close>index[k].close/index[k-20].close,
    CMF:f.cmf20[i]>0,KL:b.volume>=f.volMa20[i-1]};
   for(const skip of ['',...Object.keys(gates)])if(Object.entries(gates).every(([key,v])=>key===skip||v))record(skip?'Bỏ '+skip:'Đủ bốn lọc');
   record('Hồi EMA · hỗ trợ / đáy 10 và 2R','SUPPORT','SWING');
   record('Hồi EMA · chia hai / cản 60','SPLIT','CAP');
  }
  if(s.bos&&s.trend)record('HH–HL vượt đỉnh · gap ≤ 1 ATR / bám đỉnh','GAP','TRAIL',20);
  if(s.spring)record('Lấy lại đáy · mở / đáy 10 và 2R','OPEN','SWING');
  if(s.lost)return;
  // Phá đáy giả, sau đó tăng vượt đỉnh phiên rút chân với KL lớn rồi kiểm định lại.
  if(b.low<=a[i-1].high&&b.close>b.open&&b.volume<a[i-1].volume&&a[i-1].volume>f.volMa20[i-2]){
   for(let j=i-2;j>=i-9;j--)if(a[i-1].close>a[j].high&&b.low>=a[j].low&&b.close>=a[j].high&&shape(a,j).spring){
    record('Spring → SOS → LPS · vượt đỉnh / MA20','BREAK','MA',20);break;
   }
  }
 }
 function summary(){
  const overlaps=[];
  for(const [pair,n] of pairs){
   const [a,b]=pair.split(' / '),score=n/(counts.get(a)+counts.get(b)-n);
   if(n>=5&&score>=.5)overlaps.push({pair,n,score});
  }
  const avg=t=>mean(t.map(r=>r.net));
  const full=avg(sets.get('Đủ bốn lọc')??[]);
  const studies=[...sets].map(([name,t])=>({name,n:t.length,net:avg(t),
   win:t.length?100*t.filter(r=>r.net>0).length/t.length:null,
   delta:name.startsWith('Bỏ ')&&full!=null&&t.length?full-avg(t):null}));
  return {latest,studies,overlaps:overlaps.sort((a,b)=>b.score-a.score)};
 }
 return {visit,summary};
}

export function candidate(p,config,current){
 const shape=p.diagnosis?.latest;
 if(!shape||shape.lost||!current||config.regime!==current||!p.industry||config.pit)return null;
 return p.rows.filter(r=>r.today&&r.plan?.stop>0&&r.role==='Chính (thử nghiệm)'&&r.peer>0&&r.adjusted>0)
  .sort((a,b)=>b.adjusted-a.adjusted)[0]?.id??null;
}
