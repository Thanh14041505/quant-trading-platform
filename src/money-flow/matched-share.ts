import type {Feed} from '../model';
import {matchedMetric,matchedRows} from '../workspace/matched-activity';

export interface MatchedShare {
  dailyAverage: number;
  dailyAverageChangePct: number | null;
  sharePct: number;
  deltaPp: number;
  aboveBaseline: number;
  exPeakDeltaPp: number;
  peakDay: string;
}

const sum=(values:readonly number[])=>values.reduce((total,value)=>total+value,0);

export function moneyFlowMatchedShares(feeds:Record<string,Feed>, scope:readonly string[], sessions:readonly string[]) {
  const days=sessions.slice(-10);
  const bySymbol:Record<string,MatchedShare>={};
  const names=[...new Set(scope)].filter(symbol=>symbol!=='VNINDEX'&&symbol!=='VN30');
  if(days.length!==10)return {covered:0,expected:names.length,bySymbol};

  const cohort=names.flatMap(symbol=>{
    const activity=feeds[symbol]?.activity;
    const rows=matchedRows(activity,days);
    const values=days.map(day=>matchedMetric(rows.get(day),'matchedValue'));
    return values.every(value=>value!==null) ? [{symbol,values}] : [];
  });
  const totals=days.map((_,i)=>sum(cohort.map(stock=>stock.values[i])));
  const coverage={covered:cohort.length,expected:names.length,bySymbol};
  if(cohort.length<3||totals.some(value=>value<=0))return coverage;

  const priorTotal=sum(totals.slice(0,5));
  const currentTotal=sum(totals.slice(5));
  for(const {symbol,values} of cohort){
    const prior=sum(values.slice(0,5));
    const current=sum(values.slice(5));
    const baseline=prior/priorTotal;
    const share=current/currentTotal;
    const dailyShares=values.map((value,i)=>value/totals[i]);
    const orderedPrior=dailyShares.slice(0,5).sort((a,b)=>a-b);
    const peak=dailyShares.slice(5).reduce((best,value,i)=>
      value > dailyShares[best] ? i+5 : best,5);
    bySymbol[symbol]={
      dailyAverage:current/5,
      dailyAverageChangePct:prior>0?(current/prior-1)*100:null,
      sharePct:share*100,deltaPp:(share-baseline)*100,
      aboveBaseline:dailyShares.slice(5).filter(value=>value>orderedPrior[2]+1e-12).length,
      exPeakDeltaPp:((current-values[peak])/(currentTotal-totals[peak])-baseline)*100,
      peakDay:days[peak],
    };
  }
  return coverage;
}
