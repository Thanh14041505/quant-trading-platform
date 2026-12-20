export const horizons=[3,5,10,20,40] as const;
export type Horizon=typeof horizons[number];
export const segments=['development','validation','test'] as const;
export type Segment=typeof segments[number];
export const segmentNames={development:'Phát triển',validation:'Xác thực',test:'Kiểm tra cuối'};
export const groups={
 READY:'T+ đủ điều kiện',PROBE:'T+ thăm dò',WATCH:'T+ chờ',BASE:'Vùng mua gom',
 TECH:'Hold PTKT',REVERSAL:'Đảo chiều',SCANNER:'Scanner mua',BREAK:'Breakout có RVOL',
 SPRING:'Spring đã test',LPS:'SOS có LPS',VSA:'VSA hấp thụ → test → SOS',
 RSI:'Phân kỳ RSI dương',SMC:'FVG/OB có kích hoạt',FLOW:'Nền và cầu bền',
};
export type Group=keyof typeof groups;
export const groupIds=Object.keys(groups) as Group[];
export interface Observation {
 symbol:string; day:string; index:number; regime:string; group:Group; segment:Segment;
 score:number|null; equal:number|null; horizon:Horizon; entryDay:string; exitDay:string;
 net:number; benchmark:number; peers:number|null; mfe:number; mae:number; stress:number;
}
export interface Exclusion {
 group:Group;segment:Segment;horizon:Horizon;day:string;symbol:string;
 reason:'BOUNDARY'|'PENDING'|'MISSING'|'NO_TRADE';
}
export function partition(i:number,n:number):Segment{
 return i<Math.floor(.6*n)?'development':i<Math.floor(.8*n)?'validation':'test';
}

const mean=(xs:number[])=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
export function ranks(values:number[]){
 const order=values.map((v,i)=>({v,i})).sort((a,b)=>a.v-b.v);
 const out:number[]=[];
 for(let i=0,j;i<order.length;i=j){
  j=i+1;
  while(j<order.length&&order[j].v===order[i].v)j++;
  for(let k=i;k<j;k++)out[order[k].i]=(i+j-1)/2;
 }
 return out;
}
export function spearman(x:number[],y:number[]){
 if(x.length!==y.length||x.length<3)return null;
 const a=ranks(x),b=ranks(y),center=(x.length-1)/2;
 let xy=0,xx=0,yy=0;
 for(let i=0;i<a.length;i++){
  xy+=(a[i]-center)*(b[i]-center);
  xx+=(a[i]-center)**2; yy+=(b[i]-center)**2;
 }
 return xx&&yy?xy/Math.sqrt(xx*yy):null;
}

function interval(wins:number,n:number){
 if(!n)return null;
 const p=wins/n,z=1.96,scale=1+z*z/n;
 const center=(p+z*z/(2*n))/scale;
 const offset=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/scale;
 return [Math.max(0,100*(center-offset)),Math.min(100,100*(center+offset))];
}

// Evaluate both scores on identical, complete cross sections. Do not select a replacement for a missing loser.
export function stats(rows:Observation[],excluded:Exclusion[]){
 const byDay=new Map<string,Observation[]>();
 const incomplete=new Set(excluded.map(e=>e.day));
 for(const row of rows){
  if(!byDay.has(row.day))byDay.set(row.day,[]);
  byDay.get(row.day)!.push(row);
 }
 const baseIC:number[]=[],equalIC:number[]=[],top:number[]=[],uniform:number[]=[];
 let end=-1,equity=1,peak=1,dd=0,periods=0;
 for(const [date,part] of [...byDay].sort(([a],[b])=>a.localeCompare(b))){
  if(incomplete.has(date))continue;
  const net=part.map(x=>x.net);
  if(part[0].index>=end){
   equity*=1+mean(net)!/100;
   peak=Math.max(peak,equity);
   dd=Math.min(dd,100*(equity/peak-1));
   end=part[0].index+part[0].horizon;
   periods++;
  }
  if(part.length<3||part.some(x=>x.score==null||x.equal==null))continue;
  const a=spearman(part.map(x=>x.score!),net),b=spearman(part.map(x=>x.equal!),net);
  if(a!=null&&b!=null){baseIC.push(a);equalIC.push(b);}
  const best=(key:'score'|'equal')=>{
   const highest=Math.max(...part.map(x=>x[key]!));
   return mean(part.filter(x=>x[key]===highest).map(x=>x.net))!;
  };
  top.push(best('score')); uniform.push(best('equal'));
 }
 const sorted=rows.map(x=>x.net).sort((a,b)=>a-b),n=sorted.length;
 const wins=sorted.filter(x=>x>0).length;
 const sector=rows.flatMap(x=>x.peers==null?[]:[x.net-x.peers]);
 const count=(reason:Exclusion['reason'])=>excluded.filter(x=>x.reason===reason).length;
 return {n,days:byDay.size,symbols:new Set(rows.map(x=>x.symbol)).size,
  pending:count('PENDING'),purged:count('BOUNDARY'),missing:count('MISSING'),noTrade:count('NO_TRADE'),
  mean:mean(sorted),median:n?(sorted[Math.floor((n-1)/2)]+sorted[Math.floor(n/2)])/2:null,
  win:n?100*wins/n:null,wilson:interval(wins,n),mfe:mean(rows.map(x=>x.mfe)),mae:mean(rows.map(x=>x.mae)),
  excess:mean(rows.map(x=>x.net-x.benchmark)),sector:mean(sector),sectorN:sector.length,
  stress:mean(rows.map(x=>x.stress)),drawdown:periods>=2?dd:null,periods,
  baseIC:mean(baseIC),equalIC:mean(equalIC),pairs:baseIC.length,
  top:mean(top),uniform:mean(uniform),topDays:top.length};
}
