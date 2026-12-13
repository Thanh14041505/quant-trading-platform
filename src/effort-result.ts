import type {Candle} from './quant/types';

export const periods = [1,5,10,20] as const;
type Period = typeof periods[number];
export type Reading = 'DEMAND'|'SUPPLY'|'ABSORPTION'|'OVERHEAD'|'STALL'|'THIN'|'QUIET'|'MIXED';
export const interpretations:Record<Reading,string> = {
  DEMAND:'Cầu có kết quả', SUPPLY:'Bán có tác động', ABSORPTION:'Có thể hấp thụ ở vùng thấp',
  OVERHEAD:'Gặp cung ở vùng cao', STALL:'Khối lượng cao, giá đi ít',
  THIN:'Tăng với thanh khoản thấp', QUIET:'Biên hẹp, giao dịch thưa', MIXED:'Chưa rõ bên chi phối'
};
export interface EffortWindow {
  sessions:Period;
  relativeVolume:number;
  changePct:number;
  efficiency:number;
  reading:Reading;
}
export interface EffortResult {
  mid:number|null;
  long:number|null;
  windows:EffortWindow[];
  context:string;
  caution:boolean;
  supportive:boolean;
}

// Use only the prefix ending at 'end'. Positions are in the observed high-low
// range, not return percentiles. Flat ranges and short histories stay unknown.
function position(c:Candle[],end:number,n:number){
  if(end+1<n)return null;
  let low=Infinity,high=-Infinity;
  for(let i=end-n+1;i<=end;i++){
    low=Math.min(low,c[i].low);
    high=Math.max(high,c[i].high);
  }
  return high>low&&low>0?(c[end].close-low)/(high-low):null;
}

function measure(c:Candle[],end:number,n:Period,low:boolean,high:boolean):EffortWindow|null {
  const start=end+1-n;
  if(start<20)return null;
  let volume=0,baseline=0,path=0,range=0;
  for(let i=start-20;i<=end;i++){
    const b=c[i];
    if(!Number.isFinite(b.volume)||!(b.volume>0)||!(b.close>0)||!(b.low>0&&b.high>=b.close&&b.close>=b.low))return null;
    if(i<start){
      baseline+=b.volume;
      range+=b.high-b.low;
    }else{
      volume+=b.volume;
      path+=Math.abs(b.close-c[i-1].close);
    }
  }
  const net=c[end].close-c[start-1].close;
  const relativeVolume=(volume/n)/(baseline/20);
  const changePct=net/c[start-1].close*100;
  const efficiency=path?Math.abs(net)/path:0;
  // Require progress relative to a normal daily range as well as direction.
  const scale=range/20*Math.sqrt(n);
  const stalled=Math.abs(net)<=scale*.35||efficiency<.20;
  const progress=Math.abs(net)>scale*.5&&efficiency>=.35;
  const heavy=relativeVolume>=1.3;
  let reading:Reading='MIXED';
  if(heavy&&stalled)reading=high?'OVERHEAD':low?'ABSORPTION':'STALL';
  else if(relativeVolume>=1&&progress)reading=net>0?'DEMAND':'SUPPLY';
  else if(relativeVolume<=.8&&net>0&&progress)reading='THIN';
  else if(relativeVolume<=.8&&stalled)reading='QUIET';
  return {sessions:n,relativeVolume,changePct,efficiency,reading};
}

export function effortAt(c:Candle[],end=c.length-1):EffortResult {
  const mid=position(c,end,63),long=position(c,end,252);
  const low=mid!=null&&long!=null&&mid<=.25&&long<=.25;
  const high=mid!=null&&long!=null&&mid>=.75&&long>=.75;
  const windows=periods.flatMap(n=>measure(c,end,n,low,high)??[]);
  const read=(n:Period)=>windows.find(w=>w.sessions===n)?.reading;
  const fast=read(5),bridge=read(10),slow=read(20);
  const caution=[fast,bridge,slow].some(r=>r==='SUPPLY'||r==='OVERHEAD');
  const supportive=!caution&&fast==='DEMAND'&&slow==='DEMAND';
  const context=!fast||!slow?'Chưa đủ giao dịch để so 5 và 20 phiên.':
    fast==='DEMAND'&&slow==='SUPPLY'?'Nhịp hồi 5 phiên chưa đảo áp lực bán 20 phiên.':
    fast==='SUPPLY'&&slow==='DEMAND'?'Lực bán mới ngược đà tăng 20 phiên. Kiểm tra hỗ trợ.':
    [fast,bridge,slow].includes('OVERHEAD')?'Khối lượng lớn nhưng giá chững ở vùng cao. Tránh mua đuổi.':
    caution?'Giá giảm có khối lượng đi kèm. Chờ lấy lại hỗ trợ.':
    !supportive&&[fast,bridge,slow].includes('ABSORPTION')?'Giá chững vùng thấp. Chờ vượt cản để kiểm tra khả năng hấp thụ.':
    supportive?(high?'Đà tăng có lực nhưng sát đỉnh dài hạn. Chờ kiểm định.':'Giá và khối lượng cùng xác nhận đà tăng 5 và 20 phiên.'):
    fast==='THIN'?'Nhịp tăng 5 phiên thiếu khối lượng xác nhận.':'Chưa có đồng thuận về lực mua trong 5 và 20 phiên.';
  return {mid,long,windows,context,caution,supportive};
}
