import type {Candle, Regime} from './quant/types';
import type {RelativeRead} from './strength';
import type {Playbook} from './execution';
import {significantZigZag} from './quant/smc';
import {vnDateFromUnix as day} from './quant/dates';
import {sma} from './quant/math';
import {closedFrameSeries} from './hold/technical.mjs';

export const SCENARIOS={
  BEAR_LEADER:'Mã tăng ngược thị trường yếu', WEEKLY_TURN:'W đảo chiều tăng · D phục hồi',
  RELIEF:'D hồi trong W giảm', TREND:'Thuận xu hướng thị trường',
  RANGE:'Thị trường đi ngang · mã chưa có trend W', DEFENSIVE:'Thị trường yếu · ưu tiên phòng thủ',
  MIXED:'Các khung chưa đồng thuận', UNKNOWN:'Thiếu dữ liệu bối cảnh'
};
type Scenario=keyof typeof SCENARIOS;
type Trend='Tăng'|'Giảm'|'Đan xen'|'Thiếu mẫu';
export function frameTrend(bars:Candle[],fast:number,slow:number):Trend {
  const c=bars.map(b=>b.close),i=c.length-1,a=sma(c,fast,i),b=sma(c,slow,i),prior=sma(c,fast,i-1);
  if(a==null||b==null||prior==null)return 'Thiếu mẫu';
  if(c[i]>a && a>b && a>prior)return 'Tăng';
  if(c[i]<a && a<b && a<prior)return 'Giảm';
  return 'Đan xen';
}

export function dailyRecovery(d:Candle[]) {
  const c=d.map(b=>b.close),i=c.length-1,ma=sma(c,20,i);
  if(i<24 || ma==null || c[i]<=ma || c[i]<=c[i-5])return null;
  for(let j=i-1;j>=i-5;j--){
    if(c[j]<=sma(c,20,j)!)return day(d[j+1].time);
  }
  return null;
}

/** First weekly closing break above a confirmed lower high after two lower highs/lows. */
export function weeklyTurn(bars:Candle[],swing:number) {
  const pivots=significantZigZag(bars,swing);
  let active:{index:number;level:number;floor:number}|null=null;
  let armed:{level:number;floor:number}|null=null, pos=0;
  for(let i=0;i<bars.length;i++){
    while(pos<pivots.length && pivots[pos].confirmedI===i){
      const low=pivots[pos++];
      if(low.kind!=='L' || pos<4)continue;
      const [h1,l1,h2]=pivots.slice(pos-4,pos-1);
      if(h2.price<h1.price && low.price<l1.price)armed={level:h2.price,floor:low.price};
    }
    const close=bars[i].close;
    if(active && (close<active.floor || i-active.index>12))active=null;
    if(armed && close<armed.floor)armed=null;
    if(armed && i>0 && bars[i-1].close<=armed.level && close>armed.level){
      active={...armed,index:i};armed=null;
    }
  }
  return active;
}
export function scenarioFor(market:Regime,d:Trend,w:Trend,m:Trend,recovering:boolean,turn:boolean,rs20:number|null,rs60:number|null):Scenario {
  if(market==='UNKNOWN'||d==='Thiếu mẫu'||w==='Thiếu mẫu')return 'UNKNOWN';
  if(recovering && turn)return 'WEEKLY_TURN';
  if(recovering && !turn && w==='Giảm')return 'RELIEF';
  if(market==='BEAR'||market==='STRONG_BEAR'){
    if(d==='Tăng' && w==='Tăng' && rs20!=null && rs20>0 && rs60!=null && rs60>0)return 'BEAR_LEADER';
    return 'DEFENSIVE';
  }
  if((market==='BULL'||market==='STRONG_BULL')&&w==='Tăng'&&d==='Tăng'&&m==='Tăng')return 'TREND';
  if(market==='SIDEWAYS' && w==='Đan xen')return 'RANGE';
  return 'MIXED';
}
export function buildMarketContext(daily:Candle[],clock:number,market:Regime,relative:RelativeRead[],swing:number){
  const weeks=closedFrameSeries(daily,'W',clock),months=closedFrameSeries(daily,'M',clock);
  const d=frameTrend(daily,20,50),w=frameTrend(weeks.bars,10,20),m=frameTrend(months.bars,6,12);
  const recovery=dailyRecovery(daily),turn=weeklyTurn(weeks.bars,swing);
  const rs=(period:number)=>relative.find(r=>r.period===period)?.relative??null;
  const rs20=rs(20),rs60=rs(60);
  const knownAt=turn?day(daily[weeks.available[turn.index]].time):null;
  const afterWeekly=!!knownAt && !!recovery && recovery>knownAt;
  const scenario=scenarioFor(market,d,w,m,!!recovery && (!turn || afterWeekly),!!turn,rs20,rs60);
  return {scenario,d,w,m,market,rs20,rs60,recovery,asOf:daily.length?day(daily.at(-1)!.time):null,
    turn:turn?{...turn,knownAt:knownAt!}:null};
}
export type MarketContext=ReturnType<typeof buildMarketContext>;

const retests=['MA_RETEST','ICHI_RETEST','DG_RETEST','PULLBACK','MA_FAST','MA_FLOW','ICHI_PULLBACK','W_TREND_D_TEST','BREAK_RETEST','DG_D','DG_W','DG_M',
 'VSA_PULLBACK_NS','VSA_EMA_RSI','VSA_KIJUN_RETEST','VSA_BREAKOUT_RETEST','ICHI_ATTRACTION','MA_CROSS_RETEST'];
const reversals=['REVERSAL','DIV_RECLAIM','WYCKOFF_DRYUP','QUIET_RANGE','BASE_WYCKOFF','VSA_STOP_TEST_SOS','VSA_CMF_MFI','WYCKOFF_SPRING_TEST','FLOW_DIVERGENCE_RECLAIM'];
const preferred:Partial<Record<Scenario,string[]>>={
  BEAR_LEADER:retests, WEEKLY_TURN:[...retests,'REVERSAL','DIV_RECLAIM','ICHI_TRIPLE_SWORD'],RELIEF:['RELIEF',...reversals],
  TREND:[...retests,'TREND_CONTINUATION','BREAKOUT','DONCHIAN_RS','BB_BREAK','ICHI_RIDE','ICHI_DOUBLE_KUMO','ICHI_CHIKOU_CLEAR','VN_MOMENTUM_FLOW'],
  RANGE:[...reversals,'BB_BASE','SQUEEZE_RS','MA_BB','BB_FLOW_BREAK','BB_MEAN_RECLAIM','VSA_BB_DRY'],DEFENSIVE:reversals
};
export function contextPrefers(plan:Playbook,scenario?:Scenario){
  return !!scenario && !!preferred[scenario]?.includes(plan.ruleId??plan.id);
}
