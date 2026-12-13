import type {PvTag} from './price-volume';
import type {Candle} from './quant/types';

export const periods = [1,5,10,20] as const;
type Period = typeof periods[number];
export type Reading = 'DEMAND'|'SUPPLY'|'ABSORPTION'|'OVERHEAD'|'STALL'|'THIN'|'QUIET'|'MIXED';
export const interpretations:Record<Reading,string> = {
  DEMAND:'Cầu có kết quả', SUPPLY:'Bán có tác động', ABSORPTION:'Có thể hấp thụ ở vùng thấp',
  OVERHEAD:'Gặp cung ở vùng cao', STALL:'Khối lượng cao, giá giằng co',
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
  comparison?:FiveSessionChange;
  state:FlowState;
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

export const flowLabels={
  DEMAND:'Cầu duy trì', EMERGING:'Cầu mới xuất hiện', PULLBACK:'Kiểm định hỗ trợ',
  ABSORPTION:'Có thể hấp thụ', CONFLICT:'Lực trái chiều', SUPPLY:'Áp lực bán',
  OVERHEAD:'Cung ở vùng cao', THIN:'Tăng thiếu khối lượng', STALL:'Nỗ lực lớn, giá giằng co', FADING:'Đà tăng yếu dần',
  QUIET:'Giao dịch thu hẹp', MIXED:'Chưa rõ hướng', MISSING:'Thiếu dữ liệu'
};
export type FlowState=keyof typeof flowLabels;

export function locationLabel(mid:number|null,long:number|null) {
  if(mid==null||long==null)return 'Thiếu biên 63 hoặc 252 phiên';
  if(mid>=.75&&long>=.75)return 'Cao cả hai khung';
  if(mid<=.25&&long<=.25)return 'Thấp cả hai khung';
  if(mid>=.75&&long<=.25)return 'Cao 63 phiên, thấp 252 phiên';
  if(mid<=.25&&long>=.75)return 'Thấp 63 phiên, cao 252 phiên';
  if(long>=.75)return 'Vùng cao dài hạn';
  if(long<=.25)return 'Vùng thấp dài hạn';
  return mid>=.75?'Vùng cao 63 phiên':mid<=.25?'Vùng thấp 63 phiên':'Giữa biên giá';
}

interface FiveSessionChange {
  volumePct:number;
  beforePct:number;
  currentPct:number;
}

// Unlike 5/10/20 windows, these blocks do not overlap. Use the last close
// before each five-session block as the denominator for that block.
function compareFive(c:Candle[],end:number):FiveSessionChange {
  let before=0,current=0;
  for(let i=end-4;i<=end;i++){
    before+=c[i-5].volume;
    current+=c[i].volume;
  }
  return {volumePct:(current/before-1)*100,beforePct:(c[end-5].close/c[end-10].close-1)*100,
    currentPct:(c[end].close/c[end-5].close-1)*100};
}

// One assessment per observation. Daily reactions qualify the longer windows,
// never count a nested window as another independent confirmation.
export function assessEffort(windows:EffortWindow[],mid:number|null,long:number|null,tags:readonly PvTag[]=[],comparison?:FiveSessionChange){
  const read=(n:Period)=>windows.find(w=>w.sessions===n)?.reading;
  const day=read(1),fast=read(5),bridge=read(10),slow=read(20);
  const levels=[fast,bridge,slow];
  const top=(mid??0)>=.75||(long??0)>=.75;
  const supply=levels.includes('SUPPLY');
  const dailyBreak=tags.includes('DOWN_SUPPLY')||tags.includes('DOWN_QUIET_WEAK');
  const result=(state:FlowState,context:string,caution=false,supportive=false)=>({
    state,context,caution,supportive,mid,long,windows,
  });
  if(dailyBreak)return result('SUPPLY','Giá giảm dưới đáy cũ hoặc MA50. Chờ lấy lại hỗ trợ trước khi xét nhịp hồi.',true);
  if(tags.includes('UP_STALL')||day==='OVERHEAD'||levels.includes('OVERHEAD'))
    return result('OVERHEAD','Giao dịch lớn nhưng giá chững gần cản hoặc ở vùng cao. Tránh mua đuổi.',true);
  if(!fast||!slow)return result('MISSING','Chưa đủ giao dịch để so 5 và 20 phiên.',supply);
  if(supply){
    if(fast==='DEMAND'||day==='DEMAND'||tags.includes('DOWN_RECLAIM'))
      return result('CONFLICT',fast==='DEMAND'?'Cầu 5 phiên đang hồi nhưng áp lực bán dài hơn chưa hết. Chờ giữ được hỗ trợ.':'Phản ứng một phiên chưa đảo lực bán nhiều phiên. Chờ kiểm định đáy.',true);
    if(slow==='DEMAND')return result('CONFLICT','Lực bán mới ngược đà tăng 20 phiên. Kiểm tra hỗ trợ.',true);
    return result('SUPPLY','Giá giảm có khối lượng đi kèm. Chờ lấy lại hỗ trợ.',true);
  }
  if(tags.includes('DOWN_RECLAIM'))return result('PULLBACK','Giá lấy lại đáy 20 phiên cuối ngày. Chờ vượt đỉnh nến hồi và kiểm tra lại hỗ trợ.');
  if(day==='SUPPLY')return result('CONFLICT','Bán mạnh phiên cuối. Chờ kiểm tra lại hỗ trợ dù áp lực nhiều phiên chưa rõ.',true);
  if(comparison&&comparison.volumePct>=25&&comparison.beforePct>=2&&comparison.currentPct>=0&&
      comparison.currentPct<=comparison.beforePct/2)
    return result('FADING','Khối lượng tăng ít nhất 25% nhưng mức tăng giá còn tối đa một nửa so với 5 phiên trước.'+
      (top?' Cẩn trọng với cung ở vùng cao.':' Chờ cầu đẩy giá qua cản.'),top);
  if(levels.includes('ABSORPTION')||day==='ABSORPTION')
    return result('ABSORPTION','Giá trụ ở vùng thấp dù giao dịch lớn. Cần vượt cản và giữ đáy để xác nhận hấp thụ.');
  if(tags.includes('UP_QUIET_UNCONFIRMED')||fast==='THIN')
    return result('THIN','Giá nhích lên với khối lượng thấp. Chờ dòng tiền xác nhận khi vượt cản.');
  if(tags.includes('DOWN_QUIET_RETEST')||tags.includes('DRY_HOLD')&&slow==='DEMAND')
    return result('PULLBACK','Khối lượng co lại khi giá giữ hỗ trợ. Chờ nến hồi có cầu xác nhận.');
  if(levels.includes('STALL')||tags.includes('EFFORT_NO_PROGRESS'))
    return result('STALL','Giá giằng co dù khối lượng lớn. Kiểm tra khả năng giữ mốc sau khi vượt cản.');
  if(fast==='DEMAND'&&slow==='DEMAND')
    return result('DEMAND',top?'Có cầu 5 và 20 phiên nhưng giá đã ở vùng cao. Chờ kiểm định.':'Giá tăng có lực cả 5 và 20 phiên. Kiểm tra điểm vào theo kế hoạch.',false,true);
  if(fast==='DEMAND'||day==='DEMAND')
    return result('EMERGING',(fast==='DEMAND'?'Cầu 5 phiên':'Cầu phiên cuối')+
      (slow==='QUIET'?' nổi lên sau 20 phiên giao dịch trầm.':' chưa được cả nhịp 5 và 20 phiên xác nhận.')+
      (top?' Sát vùng cao, chờ kiểm định.':' Chờ giữ mốc với khối lượng giảm.'));
  if(fast==='QUIET'||slow==='QUIET')return result('QUIET','Giá đi ít và thanh khoản co lại. Chờ giá thoát biên với khối lượng tăng.');
  if(slow==='DEMAND')return result('MIXED','Đà tăng 20 phiên chậm lại trong 5 phiên gần nhất. Kiểm tra lực cầu tại hỗ trợ.');
  return result('MIXED','Giá và khối lượng chưa rõ hướng. Chờ đóng cửa ra khỏi biên 20 phiên.');
}

export function effortAt(c:Candle[],end=c.length-1,tags:readonly PvTag[]=[]):EffortResult {
  const mid=position(c,end,63),long=position(c,end,252);
  const low=mid!=null&&long!=null&&mid<=.25&&long<=.25;
  const high=mid!=null&&long!=null&&mid>=.75&&long>=.75;
  const windows=periods.flatMap(n=>measure(c,end,n,low,high)??[]);
  const comparison=windows.some(w=>w.sessions===5)?compareFive(c,end):undefined;
  return {...assessEffort(windows,mid,long,tags,comparison),comparison};
}
