import {activeDivergences} from '../quant/divergence-policy';
import type {FramePack,RuleSignal} from '../research';

export const INDICATOR_ALPHA_PRESETS=[
  {id:'VN_MOMENTUM_FLOW',name:'VN Momentum + Money Flow',note:'D · trend MA20/50, RSI/MACD, CMF/MFI cải thiện. Vượt đỉnh20 hoặc lấy lại EMA20 có RVOL, giới hạn độ giãn theo ATR.'},
  {id:'MA_CROSS_RETEST',name:'Golden Cross · MA50 retest',note:'D · MA50 vượt MA200 trong 60 phiên. Chờ lấy lại MA50 có RSI, MACD và RVOL xác nhận.'},
  {id:'BB_FLOW_BREAK',name:'BB squeeze · phá nền có dòng tiền',note:'D · nén BB trong 5 phiên trước. Vượt dải trên và đỉnh20 với CMF, MFI cải thiện và RVOL ≥1.2.'},
  {id:'BB_MEAN_RECLAIM',name:'BB · hồi về trung bình',note:'D · MA50 đi ngang. Giá lấy lại dải dưới sau quá bán RSI/MFI, CMF cải thiện. Theo dõi dải giữa và đáy gốc.'},
  {id:'FLOW_DIVERGENCE_RECLAIM',name:'Phân kỳ CMF + MFI · lấy lại EMA20',note:'D · CMF và MFI phân kỳ dương tại cụm đáy gần nhau. Chờ lấy lại EMA20 có RSI và MACD cải thiện.'},
] as const;
export type IndicatorAlphaId=typeof INDICATOR_ALPHA_PRESETS[number]['id'];
const ids:ReadonlySet<string>=new Set(INDICATOR_ALPHA_PRESETS.map(p=>p.id));
export const isIndicatorAlpha=(id:string):id is IndicatorAlphaId=>ids.has(id);

export function indicatorAlpha(p:FramePack,i:number,id:IndicatorAlphaId,squeezed=false):RuleSignal {
  const {candles:c,features:f,ma}=p,b=c[i],prev=c[i-1];
  const note=INDICATOR_ALPHA_PRESETS.find(item=>item.id===id)!.note;
  const none:RuleSignal={ready:false,buy:false,sell:false,anchor:null,stop:null,reason:note};
  if(p.frame!=='D'||!b||!prev||i<55)return none;
  const support=ma[50][i],oldSupport=ma[50][i-5],ema=f.ema20[i],oldEma=f.ema20[i-1];
  const rsi=f.rsi14[i],priorRsi=f.rsi14[i-1],mfi=f.mfi14[i],priorMfi=f.mfi14[i-1];
  const cmf=f.cmf20[i],priorCmf=f.cmf20[i-1],hist=f.macdHist[i],priorHist=f.macdHist[i-1],atr=f.atr14[i];
  const avg=f.volMa20[i-1];
  if(support==null||oldSupport==null||ema==null||oldEma==null||rsi==null||priorRsi==null||mfi==null||priorMfi==null||cmf==null||priorCmf==null||hist==null||priorHist==null||!atr||!avg)return none;
  const rv=b.volume/avg,position=b.high>b.low?(b.close-b.low)/(b.high-b.low):.5;
  const recovery=b.close>b.open&&b.close>prev.close&&position>=.6;
  const top=Math.max(...c.slice(i-20,i).map(bar=>bar.high));
  const recentLow=Math.min(...c.slice(i-4,i+1).map(bar=>bar.low));
  let anchor:number|null=null, stop=recentLow-.15*atr, entry=false;
  let exit=b.close<ema&&prev.close<oldEma;
  let evidence=`CMF ${cmf.toFixed(2)} · MFI ${mfi.toFixed(1)} · RVOL ${rv.toFixed(2)}×`;
  switch(id){
    case 'VN_MOMENTUM_FLOW': {
      const trend=b.close>ma[20][i]!&&ma[20][i]!>support&&support>oldSupport;
      const breakout=b.close>top&&prev.close<=top;
      const reclaim=prev.close<=oldEma&&b.low<=ema*1.01&&b.close>ema;
      anchor=breakout?top:reclaim?ema:null;
      entry=trend&&anchor!=null&&b.close<=ema+2*atr&&cmf>0&&cmf>=priorCmf&&mfi>50&&mfi>=priorMfi&&rsi>50&&hist>0&&hist>=priorHist-.05*atr&&rv>=1.15;
      break;
    }
    case 'MA_CROSS_RETEST': {
      if(i<201||ma[200][i]==null)return none;
      const crossed=Array.from({length:Math.min(60,i-199)},(_,k)=>i-1-k).some(j=>ma[50][j]!=null&&ma[200][j]!=null&&ma[200][j-1]!=null&&ma[50][j]!>ma[200][j]!&&ma[50][j-1]!<=ma[200][j-1]!);
      anchor=support;
      entry=crossed&&support>ma[200][i]!&&support>=oldSupport&&b.low>=support*.98&&b.low<=support*1.02&&b.close>=support&&b.close<=support*1.035&&rsi>=50&&hist>priorHist&&rv>=1.2;
      exit=b.close<support&&prev.close<(ma[50][i-1]??support);
      break;
    }
    case 'BB_FLOW_BREAK': {
      if(i<144||f.bbUpper[i]==null)return none;
      anchor=Math.max(top,f.bbUpper[i]!);
      entry=squeezed&&b.close>anchor&&b.close<=anchor+atr&&cmf>0&&mfi>=50&&mfi>priorMfi&&rsi>=50&&hist>priorHist&&rv>=1.2;
      break;
    }
    case 'BB_MEAN_RECLAIM': {
      if(f.bbLower[i]==null||f.bbLower[i-1]==null||f.bbMid[i]==null)return none;
      anchor=f.bbLower[i];
      entry=Math.abs(support/oldSupport-1)<=.015&&prev.close<f.bbLower[i-1]!&&b.close>anchor&&b.close<f.bbMid[i]!
        &&priorRsi<=30&&rsi>30&&priorMfi<=20&&mfi>20&&cmf>priorCmf;
      exit=b.close>=f.bbMid[i]!||(b.close<anchor&&prev.close<f.bbLower[i-1]!);
      evidence+=` · giữa BB ${f.bbMid[i]!.toFixed(0)} VNĐ`;
      break;
    }
    case 'FLOW_DIVERGENCE_RECLAIM': {
      const events=activeDivergences(c,p.divergences,i).filter(event=>event.kind==='bull_reg'&&i-event.confirmedAt<=8);
      const cmfDiv=events.filter(event=>event.indicator==='CMF').at(-1),mfiDiv=events.filter(event=>event.indicator==='MFI').at(-1);
      anchor=ema;
      if(cmfDiv&&mfiDiv&&Math.abs(cmfDiv.b-mfiDiv.b)<=3){
        stop=Math.min(recentLow,cmfDiv.bPrice,mfiDiv.bPrice)-.15*atr;
        entry=prev.close<=oldEma&&b.close>ema&&b.close<=ema+atr&&rsi>priorRsi&&hist>priorHist&&cmf>=priorCmf&&rv>=1;
      }
      break;
    }
  }
  return {ready:true,buy:entry&&recovery&&!exit&&b.volume>0&&anchor!=null&&stop>0&&stop<anchor,sell:exit,
    anchor,stop:stop>0?stop:null,reason:`${note} ${evidence}.`};
}
