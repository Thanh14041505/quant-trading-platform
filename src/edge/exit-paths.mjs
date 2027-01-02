import {playReversal,dailySetups} from './reversal-model.mjs';
import {mean} from './signals.mjs';
import {median} from '../research/market.mjs';

export const stages={break:'Thủng đáy',base:'Tạo nền',bounce:'Hồi kỹ thuật',turn:'Đảo chiều có xác nhận',trend:'Xu hướng tăng',wait:'Chưa rõ'};
export const exits=['3','5','10','20','ride'];
export const exitLabel=k=>!k?'Chưa chọn':k==='ride'?'T+10 → 60':'T+'+k;
const low=(arr,i,n)=>Math.min(...arr.slice(i+1-n,i+1));
const high=(arr,i,n)=>Math.max(...arr.slice(i+1-n,i+1));

// Mọi mốc trước nến xác nhận đều lấy tại i hoặc sớm hơn, kể cả lúc phát lại.
export function readStage(d,i,index){
 const {a,f,off}=d,b=a[i],j=i+off;
 if(i<60||!index[j]||!(b.volume>0))return {key:'wait',reason:'Thiếu phiên hợp lệ'};
 const floor=low(f.low,i-1,20),prior=low(f.low,i-21,20),cap=high(f.high,i-1,20);
 const held=b.low>=floor&&floor>=prior;
 const strong=b.close/a[i-20].close>index[j].close/index[j-20].close;
 const recovered=b.close>f.ma9[i]&&b.close>a[i-1].close;
 const rising=b.close>f.ma20[i]&&f.ma20[i]>f.ma20[i-5];
 const crossed=b.close>cap||b.close>f.ma50[i]&&f.ma20[i]>f.ma50[i]&&f.ma50[i]>f.ma50[i-10];
 const priorWeak=f.close.slice(i-40,i-5).some((p,k)=>p<f.ma50[i-40+k]);
 const confirmed=rising&&strong&&held&&crossed;
 const data={floor,cap,ma20:f.ma20[i],held,strong,rising,confirmed};
 const tag=(key,reason)=>({...data,key,reason});
 if(b.close<floor)return tag('break','Đóng dưới đáy 20 phiên trước');
 if(confirmed)return tag(priorWeak?'turn':'trend',priorWeak?'Từng dưới MA50, nay giữ đáy và thắng VNINDEX 20 phiên':'Nền giữ vững, xu hướng và sức mạnh tương đối cùng tăng');
 if(held&&high(f.high,i,20)/low(f.low,i,20)<=1.12&&f.ma20[i]<=f.ma50[i])return tag('base','Đáy sau không thấp hơn đáy trước, biên 20 phiên ≤ 12% dưới xu hướng dài');
 if(recovered)return tag('bounce','Giá hồi trên MA9, chưa đủ xác nhận xu hướng');
 return tag('wait','Chưa có nến hồi hoặc nền đủ chặt');
}

// Khóa quyết định tại đóng cửa T+9. Không dùng giá mở T+10 để quyết định có giữ tiếp.
export function continueAt(d,i,index,priceIn){
 const s=readStage(d,i,index);
 return !!(s.confirmed&&d.a[i].close>priceIn&&d.f.cmf20[i]>0);
}
export const ridePolicy={extend:continueAt,limit:60};

// Một kế hoạch đã xác định trước khớp, không thử phương án thứ hai nếu lỡ lệnh.
export function exitTrial(plans,d,i,index,symbol,industry,phase,settings){
 const p=plans.filter(x=>x.eligible).sort((x,y)=>y.rr-x.rr||x.family.localeCompare(y.family))[0];
 if(!p)return null;
 const start=i+d.off,stage=readStage(d,i,index).key;
 /** @type {Record<string,{net:number,stress:number,excess:number,breach:boolean,exit:string,reason:string}>} */
 const out={};
 let end=start+61,switched=false;
 for(const key of exits){
  const t=playReversal(p,d,i,index,symbol,settings,true,key==='ride'?10:+key,key==='ride'?ridePolicy:null);
  if(t.state!=='done')return null;
  out[key]={net:t.net,stress:t.stress,excess:t.excess,breach:t.breach,exit:t.exit,reason:t.reason};
  end=Math.max(end,t.end);
  if(key==='ride')switched=!!t.switched;
 }
 return {symbol,industry,phase,family:p.family,start,end,stage,switched,out};
}

const blocks=rows=>new Set(rows.map(t=>Math.floor(t.start/20))).size;
function describe(rows,choice){
 const sampled=rows.map(r=>r.out[choice??r.choice]);
 const values=sampled.map(s=>s.net),n=values.length,net=mean(values);
 const delta=values.map((v,i)=>v-rows[i].out[10].net);
 const removeTop=list=>n>1?(n*mean(list)-Math.max(...list))/(n-1):null;
 const stress=mean(sampled.map(t=>t.stress)),excess=mean(sampled.map(t=>t.excess));
 const trimmed=removeTop(values),lift=mean(delta),robust=removeTop(delta),clusters=blocks(rows);
 return {choice,n,blocks:clusters,net,median:median(values),stress,excess,trimmed,lift,robust,
  hit:n?100*sampled.filter(x=>x.breach).length/n:null,
  pass:n>=12&&clusters>=4&&trimmed>0&&stress>0&&excess>0&&(choice==='10'||choice===null&&rows.every(r=>r.choice==='10')||robust>0)};
}
const stats=rows=>exits.map(key=>describe(rows,key));
const choose=grid=>grid.filter(x=>x.pass).sort((a,b)=>b.trimmed-a.trimmed)[0];

// Lệnh phải qua đủ 60 phiên, kể cả khi đã bán sớm. Loại lệnh vắt qua ranh giới.
export function walkExits(rows,cuts){
 const prior=end=>rows.filter(r=>r.end<end);
 const selected=[],folds=[];
 for(let k=1;k<cuts.length;k++){
  const start=cuts[k-1],end=Math.min(cuts[k],cuts.at(-1)-1);
  const pick=choose(stats(prior(start)));
  const test=pick?rows.filter(r=>r.start>=start&&r.end<end):[];
  selected.push(...test.map(r=>({...r,choice:pick.choice})));
  folds.push({choice:pick?.choice,n:test.length,net:mean(test.map(r=>r.out[pick.choice].net))});
 }
 const finished=prior(cuts.at(-1)-1);
 const fit=describe(selected,null),grid=stats(finished),candidate=choose(grid);
 const repeat=folds.filter(f=>f.net>0).length;
 const check=candidate&&describe(finished.filter(r=>r.start>=cuts[0]),candidate.choice);
 const pass=!!(candidate&&check.pass&&repeat>=2&&fit.pass);
 return {n:finished.length,grid,folds,fit,repeat,candidate:candidate?.choice,choice:pass?candidate.choice:null};
}
const collect=(groups,key,r)=>{
 if(!groups.has(key))groups.set(key,[]);
 groups.get(key).push(r);
};
export const phaseList=['STRONG_BULL','BULL','SIDEWAYS','BEAR','STRONG_BEAR'];
const quickStats=list=>{
 const {n,blocks,net,median,excess,stress,hit,trimmed}=describe(list,'10');
 return {n,blocks,net,median,excess,stress,hit,trimmed};
};
function conversion(list){
 const changed=list.filter(t=>t.switched),x=describe(changed,'ride');
 return {...x,baseline:mean(changed.map(r=>r.out[10].net)),all:list.length,
  totalLift:mean(list.map(r=>r.out.ride.net-r.out[10].net))};
}
export function routeReport(trials,cuts,current){
 const complete=trials.filter(r=>r.end<cuts.at(-1)-1);
 const stocks=new Map(),sectors=new Map(),methods=new Map();
 for(const r of complete){
  collect(stocks,r.symbol,r);
  if(r.industry)collect(sectors,r.industry,r);
  collect(methods,[r.phase,r.family].join('|'),r);
 }
 const grouped=map=>Object.fromEntries([...map].map(([key,items])=>{
  const groups=new Map();
  for(const t of items)collect(groups,t.family,t);
  const families=[...groups].map(([family,list])=>{
   const result=walkExits(list,cuts);
   const {fit,choice,n,candidate}=result;
   return {family,n,candidate,choice,base:result.grid[2].net,
    net:fit.net,checked:fit.n,stress:fit.stress,excess:fit.excess};
  }).sort((a,b)=>Number(!!b.choice)-Number(!!a.choice)||Number(!!b.candidate)-Number(!!a.candidate)||b.n-a.n);
  return [key,{...walkExits(items,cuts),families}];
 }));
 const out={stocks:grouped(stocks),sectors:grouped(sectors),methods:grouped(methods)};
 for(const r of current){
  const own=out.stocks[r.symbol],sector=out.sectors[r.industry];
  // Cố định phạm vi theo cỡ mẫu, không lùi sang ngành khác vì kết quả của mã bị âm.
  const level=own?.n>=12?'stock':sector?.n>=12?'sector':null;
  const decision=level==='stock'?own:level==='sector'?sector:null;
  r.route={level,choice:decision?.choice,n:own?.n??0,sectorN:sector?.n??0};
 }
 // Tách phần kiểm tra chưa dùng để chọn quy tắc. Giữ cả các ca thua và các ca không chuyển.
 const sample=complete.filter(t=>t.start>=cuts[0]);
 const panels=phaseList.map(phase=>{
  const list=sample.filter(t=>t.phase===phase);
  const stagesInPhase=Object.keys(stages).map(key=>({key,...quickStats(list.filter(t=>t.stage===key))}));
  const selective=list.filter(t=>['base','turn','trend'].includes(t.stage));
  const excluded=list.filter(t=>!selective.includes(t));
  return {phase,stages:stagesInPhase,base:quickStats(list),selective:quickStats(selective),excluded:quickStats(excluded),
   conversion:conversion(list),methods:Object.keys(dailySetups).map(family=>({family,...quickStats(list.filter(t=>t.family===family))}))};
 });
 return {...out,panels,conversion:conversion(sample),total:complete.length};
}
