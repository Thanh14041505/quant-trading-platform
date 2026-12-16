import type {Feed} from '../model';
import {rmaSeries,sma} from '../quant/math';
import type {Candle} from '../quant/types';
import {percentile} from './impact';
import {daily} from './market';

export const moods=['Cực kỳ sợ hãi','Sợ hãi','Trung lập','Tham lam','Cực kỳ tham lam'];
export const moodIndex=(score:number)=>score<25?0:score<45?1:score<56?2:score<76?3:4;
const stats=()=>({ma:0,above:0,high:0,low:0,extremes:0,rising:0,falling:0,flow:0,rs:0,stronger:0});
type Stats=ReturnType<typeof stats>;

// Same calendar key as sessionIndex (Asia/Ho_Chi_Minh), without formatting each bar.
const session=(time:number)=>Math.floor((time+7*3600)/86400);

// Use the membership of the selected list, including stocks missing at the end of
// the chart. Each observation only uses data through that benchmark session.
function addStock(bars:Candle[],index:Candle[],calendar:Map<number,number>,out:Stats[]){
  let previous=-1,latest=-1,run=0,sum=0;
  const highs:number[]=[],lows:number[]=[];
  for(let j=0;j<bars.length;j++){
    const bar=bars[j];
    const i=bar.time>0&&bar.time<8.64e12-86400?calendar.get(session(bar.time)):undefined;
    if(i==null||i<=latest||!(bar.close>0&&Number.isFinite(bar.close)&&bar.high>=bar.close&&bar.low<=bar.close&&bar.low>0)){
      previous=-1;
      continue;
    }
    if(previous<0||i!==previous+1||bars[j-1].time>=bar.time){
      run=sum=0;
      highs.length=lows.length=0;
    }
    latest=previous=i;
    const day=out[i];
    sum+=bar.close;
    if(++run>50)sum-=bars[j-50].close;
    const traded=bar.volume>0&&Number.isFinite(bar.volume);
    if(run>=50&&traded){
      day.ma++;
      if(bar.close>sum/50)day.above++;
    }
    if(run>=21&&traded){
      day.rs++;
      if(bar.close/bars[j-20].close>index[i].close/index[i-20].close)day.stronger++;
    }
    if(run>=2&&traded){
      // A uniform proxy avoids a source change where the 60-day matched history starts.
      const value=bar.close*bar.volume;
      if(bar.close>bars[j-1].close)day.rising+=value;
      if(bar.close<bars[j-1].close)day.falling+=value;
      day.flow++;
    }
    // Monotonic queues. Compare against the prior 252 sessions before inserting today.
    if(run>=253&&traded){
      day.extremes++;
      if(bar.high>bars[highs[0]].high)day.high++;
      if(bar.low<bars[lows[0]].low)day.low++;
    }
    if(highs[0]<=j-252)highs.shift();
    if(lows[0]<=j-252)lows.shift();
    while(highs.length&&bars[highs[highs.length-1]].high<=bar.high)highs.pop();
    while(lows.length&&bars[lows[lows.length-1]].low>=bar.low)lows.pop();
    highs.push(j);lows.push(j);
  }
}

// Give input and paint a chance between batches on long scans. Cancellation
// prevents a previous universe from publishing results into a newer session.
const scheduler=(globalThis as {scheduler?:{yield?:()=>Promise<void>}}).scheduler;
const nextTask=()=>scheduler?.yield?.()??new Promise<void>(resolve=>setTimeout(resolve,0));
export async function sentimentSeries(index:Candle[],feeds:Record<string,Feed>,scope:string[],demo:boolean,signal?:AbortSignal){
  let deadline=performance.now()+10;
  const calendar=new Map(index.map((b,i)=>[session(b.time),i]));
  const aggregate=index.map(stats);
  for(const symbol of scope){
    if(performance.now()>=deadline){
      await nextTask();
      deadline=performance.now()+10;
    }
    if(signal?.aborted)return [];
    addStock(daily(feeds[symbol],demo),index,calendar,aggregate);
  }
  // Only RSI is needed here. Match computeFeatures' Wilder seeds and smoothing.
  const close=index.map(b=>b.close);
  const deltas=close.map((v,i)=>i?v-close[i-1]:0);
  const gains=rmaSeries(deltas.map(d=>Math.max(0,d)),14);
  const losses=rmaSeries(deltas.map(d=>Math.max(0,-d)),14);
  const rsi14=gains.map((gain,i)=>{
    const loss=losses[i];
    if(gain==null||loss==null)return null;
    if(i>=14&&close.slice(i-14,i+1).every(v=>v===close[i]))return 50;
    return loss===0?100:100-100/(1+gain/loss);
  });
  const minimum=Math.max(5,.7*scope.length);
  const momentum:number[]=[],volatility:number[]=[];
  const points=[];
  for(const [i,bar] of index.entries()){
    if(i%32===0&&performance.now()>=deadline){
      await nextTask();
      deadline=performance.now()+10;
    }
    if(signal?.aborted)return [];
    const day=aggregate[i],ma=sma(close,125,i);
    const distance=ma?100*(bar.close/ma-1):null;
    if(distance!=null)momentum.push(distance);
    let sigma=null;
    if(i>=20){
      const returns=close.slice(i-19,i+1).map((c,j)=>Math.log(c/close[i-20+j]));
      const avg=returns.reduce((s,v)=>s+v,0)/20;
      sigma=100*Math.sqrt(returns.reduce((s,v)=>s+(v-avg)**2,0)/19);
      volatility.push(sigma);
    }
    const risk=percentile(volatility.slice(-252),sigma,60);
    const five=aggregate.slice(Math.max(0,i-4),i+1),ten=aggregate.slice(Math.max(0,i-9),i+1);
    const hi=five.reduce((s,v)=>s+v.high,0),lo=five.reduce((s,v)=>s+v.low,0);
    const up=ten.reduce((s,v)=>s+v.rising,0),down=ten.reduce((s,v)=>s+v.falling,0);
    const components=[
      {name:'Động lượng VNINDEX',score:percentile(momentum.slice(-252),distance,60),
        detail:distance==null?'Cần MA125':distance.toFixed(2)+'% so với MA125'},
      {name:'RSI của VNINDEX',score:rsi14[i],detail:'RSI Wilder 14 phiên'},
      {name:'Biến động VNINDEX',score:risk==null?null:100-risk,
        detail:sigma==null?'Cần 21 phiên':sigma.toFixed(2)+'% mỗi phiên · 20 phiên'},
      {name:'Độ rộng MA50',score:day.ma>=minimum?100*day.above/day.ma:null,
        detail:day.above+'/'+day.ma+' mã trên MA50'},
      {name:'Đỉnh / đáy 52 tuần',score:five.length===5&&five.every(d=>d.extremes>=minimum)&&hi+lo?100*hi/(hi+lo):null,
        detail:hi+' đỉnh, '+lo+' đáy · 5 phiên, tối thiểu '+Math.min(...five.map(d=>d.extremes))+'/'+scope.length+' mã'},
      {name:'GTGD mã tăng / giảm',score:ten.length===10&&ten.every(d=>d.flow>=minimum)&&up+down?100*up/(up+down):null,
        detail:'10 phiên · giá × KL · tối thiểu '+Math.min(...ten.map(d=>d.flow))+'/'+scope.length+' mã'},
      {name:'Sức mạnh tương đối',score:day.rs>=minimum?100*day.stronger/day.rs:null,
        detail:day.stronger+'/'+day.rs+' mã vượt VNINDEX trong 20 phiên'},
    ];
    const valid=components.flatMap(c=>c.score!=null&&Number.isFinite(c.score)?[c.score]:[]);
    const score=valid.length>=5&&day.ma>=minimum?Math.round(valid.reduce((a,b)=>a+b,0)/valid.length):null;
    points.push({time:bar.time,close:bar.close,score,components,n:valid.length});
  }
  return points;
}
export type Sentiment=Awaited<ReturnType<typeof sentimentSeries>>[number];
