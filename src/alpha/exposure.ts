import type {Feed} from '../model';
import {vnDateFromUnix as day,sessionIndex} from '../quant/dates';
import {classifyRegime} from '../quant/regime';
import {computeFeatures,snapshotAt} from '../quant/indicators';
import {closedDaily} from '../money-flow/pack';

import {exposureConfig} from './exposure-config';
type Level=typeof exposureConfig.levels[number];
export interface ExposureRead {score:number;level:Level;thrust:boolean;reasons:string[];coverage:number;asOf:string}
type Point={score:number;breadth:number|null};
export function exposurePath(points:Point[]){
 const cfg=exposureConfig;
 let current=0,last=-1,until=-1;
 return points.map(({score,breadth},i)=>{
  const desired=cfg.cuts.filter(c=>score>=c).length;
  const distance=desired>current?score-cfg.cuts[desired-1]:cfg.cuts[desired]-score;
  if(!i||last===desired||distance>=cfg.buffer)current=desired;
  last=desired;
  if(breadth!=null&&breadth>=cfg.thrustHigh&&points.slice(Math.max(0,i-cfg.lookback),i)
    .some(x=>x.breadth!=null&&x.breadth<=cfg.thrustLow))until=i+cfg.life;
  const thrust=i<until&&breadth!=null;
  const level=cfg.levels[current];
  return {thrust,level:thrust&&level<cfg.thrustFloor?cfg.thrustFloor:level};
 });
}

export function exposure(feeds:Record<string,Feed>,scope:string[],clock:number):ExposureRead|null{
 const cfg=exposureConfig,bm=feeds.VNINDEX;
 if(!bm||bm.fetchedAt>clock)return null;
 const bars=closedDaily(bm.candles.filter(b=>day(b.time)<=day(clock/1000)),clock);
 const features=computeFeatures(bars);
 const start=Math.max(cfg.slow,bars.length-cfg.history-cfg.lookback-cfg.life);
 const rows=bars.slice(start).map((b,i)=>({asOf:day(b.time),score:classifyRegime(snapshotAt(features,start+i)).score,
  n:0,above50:0,above200:0,extremes:0}));
 if(!rows.length||!Number.isFinite(rows.at(-1)!.score))return null;
 const dates=bars.slice(Math.max(0,start-cfg.peak-cfg.lookback)).map(b=>day(b.time));
 for(const symbol of new Set(scope)){
  const f=feeds[symbol];
  if(!f||symbol==='VNINDEX'||symbol==='VN30'||f.fetchedAt>clock)continue;
  const c=closedDaily(f.candles,f.fetchedAt);
  // Đếm mỗi mã một lần khi có đỉnh/đáy trong 10 phiên. Một phiên thiếu làm mất độ phủ.
  // Tính đỉnh/đáy trượt một lượt cho cả chuỗi, tránh quét lại 252 nến cho từng cửa sổ.
  const highs:number[]=[],lows:number[]=[],sum=[0],offset=dates.length-rows.length;
  let missing=-1,lastHigh=-1,lastLow=-1;
  const aligned=dates.map(date=>c[sessionIndex(c,date)]);
  for(const [at,bar] of aligned.entries()){
   sum.push(sum[at]+(bar?.close??0));
   if(!bar||bar.volume<=0){missing=at;continue;}
   while(highs.length&&highs[0]<=at-cfg.peak)highs.shift();
   while(lows.length&&lows[0]<=at-cfg.peak)lows.shift();
   while(highs.length&&aligned[highs.at(-1)!].high<=bar.high)highs.pop();
   while(lows.length&&aligned[lows.at(-1)!].low>=bar.low)lows.pop();
   highs.push(at);lows.push(at);
   if(highs[0]===at)lastHigh=at;
   if(lows[0]===at)lastLow=at;
   const first=at-cfg.peak-cfg.lookback+2;
   if(at<offset||first<=missing)continue;
   const r=rows[at-offset];
   const above=(n:number)=>Number(bar.close>(sum[at+1]-sum[at+1-n])/n);
   r.n++;r.above50+=above(cfg.fast);r.above200+=above(cfg.slow);
   r.extremes+=Number(at-lastHigh<cfg.lookback)-Number(at-lastLow<cfg.lookback);
  }
 }
 const points=rows.map(r=>{
  if(r.n<cfg.minimum)return {score:r.score,breadth:null};
  const [a,b,c,d]=cfg.weights,breadth=100*r.above50/r.n;
  const highs=50+50*Math.max(-1,Math.min(1,r.extremes/r.n/cfg.spread));
  return {score:r.score*a+b*breadth+c*100*r.above200/r.n+d*highs,breadth};
 });
 const now=points.at(-1)!,latest=rows.at(-1)!;
 const path=exposurePath(points.slice(-cfg.history)),warm=exposurePath(points);
 const thrust=warm.at(-1)!.thrust,raw=path.at(-1)!.level;
 // Khi thiếu độ rộng, không giữ lại một mức cao chỉ vì phiên trước có đủ mẫu.
 const cap=cfg.levels[cfg.cuts.filter(c=>now.score>=c).length];
 const level=now.breadth==null&&raw>cap?cap:thrust&&raw<cfg.thrustFloor?cfg.thrustFloor:raw;
 return {asOf:latest.asOf,coverage:latest.n,score:now.score,level,thrust,
  reasons:[now.breadth==null?'Thiếu 100 mã đủ lịch sử, chỉ dùng VNINDEX.':
   'Trên MA50 '+now.breadth.toFixed(1)+'%, trên MA200 '+(100*latest.above200/latest.n).toFixed(1)+'%.',
   thrust?'Có tín hiệu bật lại diện rộng.':'Đổi mức sau hai phiên hoặc khi vượt biên 5 điểm.']};
}
