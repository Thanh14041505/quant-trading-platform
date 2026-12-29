import {sessionClose} from '../session-clock.mjs';
import type {LedgerRun} from '../desk/engine';
import type {DecisionRun} from '../decision/record';
import {liquidity20} from '../liquidity';
import {vnDateFromUnix} from '../quant/dates';
import type {Candle} from '../quant/types';
import {tradingCosts,type TransactionCosts} from '../trading-costs';
import {connectDots,horizonView} from './horizons';
import type {Quote} from './market';
import {REGIMES,regimeSeries,type Regime} from './regime-lab';

const HOLD=5;
const MAX_PERIODS=20;
const mean=(values:number[])=>values.length?values.reduce((sum,value)=>sum+value,0)/values.length:null;

type Trial={unfilled:number;lateExits:number;regime:Regime;list:number;basket:number;index:number;withScanner:number|null;scannerRank:number|null};

export function shortlistReplay(index:Candle[],quotes:Quote[],options:{
  floor:number|null;costs:TransactionCosts;history:readonly DecisionRun[];scanHistory?:readonly LedgerRun[];demo:boolean;
}){
  const marketDays=index.map(bar=>vnDateFromUnix(bar.time));
  const history=new Map<string,DecisionRun>();
  for(const run of options.history){
    const day=run.snapshot.asOf;
    if(!day||run.snapshot.mode!==(options.demo?'demo':'live')||!run.snapshot.cutoffICT)continue;
    const time=run.observedAt;
    if(!Number.isFinite(time)||time<Date.parse(run.snapshot.cutoffICT))continue;
    const previous=history.get(day);
    // Giữ bản lưu sớm nhất đã chốt để không dùng quyết định ghi khi cửa sổ chấm đã bắt đầu.
    if(!previous||time<previous.observedAt)history.set(day,run);
  }
  const scannerHistory=(options.scanHistory??[]).filter(run=>run.mode===(options.demo?'demo':'live')&&
    run.phase==='CLOSED'&&!run.partial).slice().sort((a,b)=>a.observedAt-b.observedAt);
  const regimes=regimeSeries(index,quotes);
  const {buyFactor,sellFactor}=tradingCosts(options.costs);
  const trials:Trial[]=[];
  let skipped=0;
  for(let end=index.length-1;end>HOLD&&end>=index.length-HOLD*MAX_PERIODS;end-=HOLD){
    const signal=end-HOLD;
    const regime=regimes[signal];
    if(!regime){skipped++;continue;}
    const offsetFromEnd=index.length-1-signal;
    const pastIndex=index.slice(0,signal+1);
    // Quote.sessions đã căn theo đuôi lịch VNINDEX. Cắt trước khi tính thanh khoản và thứ hạng.
    const available=quotes.flatMap(quote=>{
      const sessions=quote.sessions.slice(0,Math.max(0,quote.sessions.length-offsetFromEnd));
      if(sessions.length<20)return [];
      return [{...quote,sessions}];
    });
    const past=available.filter(quote=>options.floor===null||(liquidity20(undefined,quote.sessions,index[signal].time*1000).avgValue20??-1)>=options.floor!);
    const eligible=new Set(past.map(quote=>quote.symbol));
    if(past.length<2){skipped++;continue;}
    const views=([5,20,60] as const).map(period=>{
      const view=horizonView(pastIndex,available,period);
      return {...view,leaders:view.leaders.filter(row=>eligible.has(row.symbol))};
    });
    // Một mã không khớp KHÔNG được làm mất cả đợt: các đợt bị bỏ thường rơi vào lúc thanh khoản xấu,
    // nên bỏ chúng làm kết quả lệch. Mỗi mã được chấm riêng, dùng chung cho danh sách và rổ để so công bằng:
    //  - Phiên mua không có khớp (KL = 0): lệnh không vào, phần vốn đó giữ tiền mặt (0%, không phí).
    //    Không loại mã khỏi rổ, vì lúc chọn chưa thể biết phiên sau mã có khớp hay không.
    //  - Đã mua nhưng phiên thứ 5 KL = 0: bán ở giá đóng của phiên có khớp đầu tiên sau đó (không kéo giá cũ).
    //  - Chưa bán được tới hết dữ liệu, hoặc có khớp mà giá hỏng: null, bỏ đợt vì thật sự thiếu căn cứ.
    let unfilled=0,lateExits=0;
    const orders=new Map(quotes.filter(quote=>eligible.has(quote.symbol)).map(quote=>{
      // sessions là đoạn đuôi liên tục theo lịch VNINDEX nên đếm ngược từ cuối là đúng phiên.
      const last=quote.sessions.length-1-(index.length-1-end);
      const entry=quote.sessions[last-HOLD+1];
      if(entry?.volume===0){unfilled++;return [quote.symbol,0] as const;}
      let exit=last;
      while(quote.sessions[exit]?.volume===0)exit++;
      const sold=quote.sessions[exit];
      const value=entry?.volume>0&&entry.open>0&&sold?.volume>0&&sold.close>0
        ?(sold.close*sellFactor/(entry.open*buyFactor)-1)*100:null;
      if(value!==null&&exit>last)lateExits++;
      return [quote.symbol,value] as const;
    }));
    const plain=connectDots(views,[]).slice(0,10);
    const basket=mean([...orders.values()].flatMap(value=>value===null?[]:[value]));
    if(!plain.length||basket===null||[...orders.values()].some(value=>value===null)){skipped++;continue;}
    const list=mean(plain.map(row=>orders.get(row.symbol)!))!;
    const run=history.get(marketDays[signal]);
    const openCutoff=Date.parse(marketDays[signal+1]+'T09:00:00+07:00');
    const visible=run&&run.observedAt<openCutoff?new Map(run.records.map(record=>[record.symbol,record])):null;
    // Dùng đúng điểm thưởng trạng thái như "Nên xem trước". Bản lưu thiếu mã thì bỏ phép so Scanner ở đợt đó.
    const actionable=visible&&past.every(q=>visible.get(q.symbol)?.finalStatus&&visible.get(q.symbol)?.finalStatus!=='UNKNOWN')
      ?past.filter(q=>['READY','PROBE'].includes(visible.get(q.symbol)!.finalStatus)).map(q=>q.symbol):null;
    const withScanner=actionable?mean(connectDots(views,actionable).slice(0,10).map(row=>orders.get(row.symbol)!)):null;
    const closeCutoff=sessionClose(marketDays[signal]);
    let scannerRank:number|null=null;
    for(const archive of scannerHistory){
      if(archive.observedAt<closeCutoff||archive.observedAt>=openCutoff)continue;
      const rows=new Map(archive.rows.filter(row=>row.session===marketDays[signal]&&row.scoreSession===marketDays[signal]&&
        row.scoreAvailable===true&&row.scoreVersion==='STRENGTH-1'&&!row.missing&&row.issue!=='DATA'&&Number.isFinite(row.score))
        .map(row=>[row.symbol,row.score]));
      if(!past.every(quote=>rows.has(quote.symbol)))continue;
      const ranked=past.slice().sort((a,b)=>rows.get(b.symbol)!-rows.get(a.symbol)!||a.symbol.localeCompare(b.symbol));
      scannerRank=mean(ranked.slice(0,plain.length).map(row=>orders.get(row.symbol)!));
      break;
    }
    trials.push({unfilled,lateExits,regime,list,basket,index:(index[end].close/index[signal+1].open-1)*100,withScanner,scannerRank});
  }
  const summarize=(rows:Trial[])=>{
    const paired=rows.filter(row=>row.withScanner!==null);
    const ranked=rows.filter(row=>row.scannerRank!==null);
    return {rankedPeriods:ranked.length,rankDelta:mean(ranked.map(row=>row.list-row.scannerRank!)),periods:rows.length,list:mean(rows.map(row=>row.list)),basket:mean(rows.map(row=>row.basket)),
      excess:mean(rows.map(row=>row.list-row.basket)),vsIndex:mean(rows.map(row=>row.list-row.index)),
      scannerPeriods:paired.length,scannerDelta:mean(paired.map(row=>row.withScanner!-row.list))};
  };
  // Đếm theo lượt (mã × đợt) của rổ, chỉ tính các đợt được chấm, để người đọc biết giả định này đụng bao nhiêu lệnh.
  const count=(key:'unfilled'|'lateExits')=>trials.reduce((sum,row)=>sum+row[key],0);
  return {total:summarize(trials),skipped,unfilled:count('unfilled'),lateExits:count('lateExits'),byRegime:(Object.keys(REGIMES) as Regime[]).map(regime=>({
    regime,...summarize(trials.filter(row=>row.regime===regime)),
  }))};
}
