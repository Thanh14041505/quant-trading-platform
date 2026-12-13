import type {Analysis,Feed} from '../model';
import {closedDaily} from '../money-flow/pack';
import {vnDateFromUnix as day} from '../quant/dates';
import {priceVolumeAt,priceVolumeFeatures,type PvRead} from '../price-volume';

export interface ActivityOptions {lookback:number;highVolume:number;lowVolume:number;upPct:number;downPct:number;minValue:number;minVolume:number}
export const defaults:ActivityOptions={lookback:1,highVolume:1.8,lowVolume:.5,upPct:3,downPct:3,minValue:0,minVolume:0};
export const activityLabels:Record<string,string>={
  VOL_CAO:'Volume tăng mạnh',VOL_CAN:'Volume cạn',GIA_TANG:'Giá tăng mạnh',GIA_GIAM:'Giá giảm mạnh',
  CAU_CO_PHAN_UNG:'Vol cao · đóng gần đỉnh',CUNG_AP_DAO:'Vol cao · đóng gần đáy',CAN_VOL_GIU_GIA:'Vol cạn · giá giữ',
};
export interface ActivityRow {
  index:number;symbol:string;date:string;source:string;fetchedAt:number;close:number;open:number;changePct:number;
  volume:number;averageVolume:number;rvol:number;value20:number;closeLocation:number;labels:string[];read:PvRead;
}

export function volumeHistory(feeds:Record<string,Feed>,lookback:number,analyses:Analysis[]=[]){
  if(!Number.isInteger(lookback)||lookback<1||lookback>20)throw Error('Chọn từ 1 đến 20 phiên.');
  const bySymbol=new Map(analyses.map(a=>[a.row.symbol,a]));
  const rows:ActivityRow[]=[];
  for(const [symbol,feed] of Object.entries(feeds)){
    if(['VNINDEX','VN30'].includes(symbol)||feed.priceBasis==='RAW_OHLC'||feed.priceBasis==='UNVERIFIED')continue;
    const dateLimit=day(feed.fetchedAt/1000);
    let end=feed.candles.length;
    while(end&&day(feed.candles[end-1].time)>dateLimit)end--;
    const c=closedDaily(end===feed.candles.length?feed.candles:feed.candles.slice(0,end),feed.fetchedAt);
    const start=Math.max(20,c.length-lookback);
    const a=bySymbol.get(symbol);
    let features;
    for(let i=start;i<c.length;i++){
      const b=c[i],date=day(b.time);
      if(!(b.volume>0&&b.close>0&&c[i-1].close>0))continue;
      const cached=i===c.length-1&&a?.feed===feed&&a.priceVolume?.session===date&&a.priceVolume.effort?.state?a.priceVolume:null;
      const read=cached??priceVolumeAt(c,i,features??=priceVolumeFeatures(c,start));
      const prev=c.slice(i-20,i);
      const averageVolume=prev.reduce((s,b)=>s+b.volume,0)/20;
      const value20=prev.reduce((s,b)=>s+b.close*b.volume,0)/20;
      if(!(averageVolume>0))continue;
      rows.push({symbol,index:i,date,source:feed.source,fetchedAt:feed.fetchedAt,close:b.close,open:b.open,
        volume:b.volume,averageVolume,value20,read,rvol:read.rvol??b.volume/averageVolume,
        changePct:read.changePct??(b.close/c[i-1].close-1)*100,
        closeLocation:read.closeLocation??(b.high>b.low?(b.close-b.low)/(b.high-b.low):.5),labels:[]});
    }
  }
  return rows;
}

// Thresholds are a display filter. They never modify the contextual interpretation.
export function classifyActivity(rows:ActivityRow[],o:ActivityOptions){
  if(o.highVolume<=1||o.lowVolume<0||o.lowVolume>=1||o.upPct<=0||o.downPct<=0||
    ![o.highVolume,o.lowVolume,o.upPct,o.downPct,o.minValue,o.minVolume].every(Number.isFinite)||
    o.minValue<0||o.minVolume<0)throw Error('Ngưỡng giá, khối lượng hoặc thanh khoản không hợp lệ.');
  return rows.filter(r=>r.averageVolume>=o.minVolume&&r.value20>=o.minValue).map(r=>{
    const {rvol,changePct,closeLocation,close,open}=r,labels:string[]=[];
    if(rvol>=o.highVolume)labels.push('VOL_CAO');
    if(rvol<=o.lowVolume)labels.push('VOL_CAN');
    if(changePct>=o.upPct)labels.push('GIA_TANG');
    if(changePct<=-o.downPct)labels.push('GIA_GIAM');
    if(rvol>=o.highVolume&&closeLocation>=.7&&close>open)labels.push('CAU_CO_PHAN_UNG');
    if(rvol>=o.highVolume&&closeLocation<=.3&&close<open)labels.push('CUNG_AP_DAO');
    if(rvol<=o.lowVolume&&Math.abs(changePct)<=1)labels.push('CAN_VOL_GIU_GIA');
    return {...r,labels};
  });
}

export function volumeActivity(feeds:Record<string,Feed>,o:ActivityOptions):ActivityRow[]{
  return classifyActivity(volumeHistory(feeds,o.lookback),o).filter(r=>r.labels.length)
    .sort((a,b)=>b.date.localeCompare(a.date)||b.rvol-a.rvol||a.symbol.localeCompare(b.symbol));
}
