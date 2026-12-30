import {sizeShares} from '../risk-sizing';
import {vnDateFromUnix} from '../quant/dates';

// Không suy ngược cổng lịch sử từ cấu hình hôm nay. Chỉ lấy quyết định đầu tiên sau chốt.
export function permissions(index,runs,demo){
 const days=index.map(b=>vnDateFromUnix(b.time)),byDay=new Map();
 for(const run of [...runs].sort((a,b)=>a.observedAt-b.observedAt)){
  const s=run.snapshot,i=days.indexOf(s.asOf);
  if(i<0||!s.cutoffICT||s.mode!==(demo?'demo':'live')||byDay.has(s.asOf))continue;
  const end=days[i+1]?Date.parse(days[i+1]+'T09:00:00+07:00'):Infinity;
  if(!(run.observedAt>=Date.parse(s.cutoffICT)&&run.observedAt<end))continue;
  byDay.set(s.asOf,new Set(run.records.filter(r=>r.runId===run.id&&r.finalTicket&&['READY','PROBE'].includes(r.finalStatus)).map(r=>r.symbol)));
 }
 return byDay;
}

export const cutsFor=length=>[.5,2/3,5/6,1].map(p=>Math.floor(length*p));
export const policies={fixed:'BASE_MA cố định',common:'Chọn chung',sector:'Chọn theo ngành',own:'Chọn theo mã',scanner:'Mọi vé đã lưu'};

// Ghi đầu ra kiểm tra riêng với dữ liệu huấn luyện. Một tài khoản giả lập độc lập cho mỗi mã.
// Chặn tín hiệu quá muộn theo ngày đã biết trước, thay vì chỉ bỏ các lệnh thua thoát trễ.
export function account(tape,start,end,setting,config){
 let capital=setting.capital,n=0,skipped=0,until=-1;
 const delay=config.entry==='LATE'?2:1;
 for(const t of tape){
  if(t.start<start||t.start<=until||t.start+delay+config.duration>=end)continue;
  if(t.state==='miss')continue;
  if(t.state!=='done'||t.end>=end)return {n,skipped,net:null};
  const planned=sizeShares({capital,riskPct:setting.risk,riskMultiplier:1,maxPositionPct:setting.maxPosition,
   unitLoss:t.risk,unitBuyCost:t.debit});
  const qty=config.entry==='SPLIT'?200*Math.floor(planned/200)*(t.fraction??1):planned;
  if(!qty){skipped++;continue;}
  capital+=qty*(t.credit-t.debit);
  n++;until=t.end;
 }
 return {n,skipped,net:100*(capital/setting.capital-1)};
}

const empty=()=>({count:0,n:0,total:0,excess:0,stress:0});
function add(map,id,f){
 if(!f.size)return;
 const a=map.get(id)??empty();
 a.count++;a.n+=f.size;a.total+=f.train*f.size;a.excess+=f.trainExcess*f.size;a.stress+=f.trainHeavy*f.size;
 map.set(id,a);
}
function best(scores){
 return scores.filter(p=>p.score>0).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id))[0]?.id??null;
}
const pooled=a=>a?.count>=2&&a.n>=30&&a.excess>0&&a.stress>0?a.total/a.n:0;

// Hàm chọn chỉ nhận thống kê kết thúc trước mốc chia. Không chấm theo bảng vai trò cuối kỳ.
export function choose(people){
 const bySector=new Map(),pool=new Map();
 for(const p of people){
  if(!bySector.has(p.industry))bySector.set(p.industry,new Map());
  for(const [id,f] of p.train){add(pool,id,f);if(p.industry)add(bySector.get(p.industry),id,f);}
 }
 const common=best([...pool].map(([id,s])=>({id,score:pooled(s)})));
 return people.map(p=>{
  const peers=[],own=[];
  for(const [id,f] of p.train){
   const g=bySector.get(p.industry).get(id);
   const score=g?pooled({count:g.count-Number(f.size>0),n:g.n-f.size,total:g.total-f.train*f.size,
    excess:g.excess-f.trainExcess*f.size,stress:g.stress-f.trainHeavy*f.size}):0;
   peers.push({id,score});
   if(f.size>=8&&f.train>0&&f.trainExcess>0&&f.trainHeavy>0&&f.trainTrim>0)
    own.push({id,score:(f.train*f.size+30*score)/(f.size+30)});
  }
  return {fixed:'BASE_MA',common,sector:best(peers),own:best(own),scanner:'scanner'};
 });
}

export function evaluation(people,index,restricted){
 const cuts=cutsFor(index.length);
 return cuts.slice(0,3).map((start,j)=>{
  const training=people.map(p=>({industry:p.industry,train:p.rows.map(r=>{
   const {size,train,trainExcess,trainHeavy,trainTrim}=r.folds[j];
   return [r.id,{size,train,trainExcess,trainHeavy,trainTrim}];
  })}));
  const choices=choose(training);
  const selections=people.map((p,i)=>{
   const rows=new Map(p.rows.map(r=>[r.id,r.folds[j].account]));
   if(restricted)rows.set('scanner',p.scanner[j]);
   return {symbol:p.symbol,policies:Object.fromEntries(Object.entries(choices[i]).filter(([k])=>k!=='scanner'||restricted)
    .map(([k,id])=>[k,{id,...(id?rows.get(id):{net:0,n:0,skipped:0})}]))};
  });
  const summary=Object.keys(policies).filter(k=>k!=='scanner'||restricted).map(key=>{
   const a=selections.map(s=>s.policies[key]),missing=a.filter(x=>x.net==null).length;
   const selected=a.filter(x=>x.id).length;
   return {key,selected,missing,n:a.reduce((n,x)=>n+x.n,0),skipped:a.reduce((n,x)=>n+x.skipped,0),
    net:a.length&&!missing&&selected?a.reduce((n,x)=>n+x.net,0)/a.length:null};
  });
  return {from:vnDateFromUnix(index[start].time),to:vnDateFromUnix(index[cuts[j+1]-1].time),summary,selections};
 });
}
