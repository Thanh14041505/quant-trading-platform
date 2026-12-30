import {boardFor} from '../entry-pricing';
import {sessionClose} from '../session-clock.mjs';
import {useEffect} from 'react';
import type {Feed,Settings} from '../model';
import type {Candle} from '../quant/types';
import {vnDateFromUnix} from '../quant/dates';
import type {RecommendReport} from '../recommend/engine';
import {buildPicks,savePicks} from '../journal/picks';
import {marketState} from '../journal/market-state';
import {connectDots,liquidViews} from './horizons';
import type {Quote} from './market';

/** Không vẽ gì: ghi "Nên xem trước" và rổ dài hạn khi phiên hôm nay đã chốt và đã có quyết định. */
export default function PickRecorder({index,quotes,breadth50,floor,actionable,report,feeds,settings,demo}:{
  index:Candle[];quotes:Quote[];breadth50:{above:number;covered:number};floor:number|null;actionable:string[];
  report?:RecommendReport|null;feeds:Record<string,Feed>;settings:Settings;demo:boolean;
}){
  useEffect(()=>{
    const last=index.at(-1),snapshot=report?.decisionRun?.snapshot;
    if(demo||!last||!report)return;
    const session=vnDateFromUnix(last.time);
    // Chưa quét xong thì "Scanner thưởng điểm" còn trống; ghi lúc đó sẽ đóng băng sai danh sách.
    if(report.asOf!==session||snapshot?.asOf!==session||!snapshot.cutoffICT||snapshot.observedAt<Date.parse(snapshot.cutoffICT))return;
    const now=Date.now();
    // Thoát sớm trước khi tính trạng thái: ngoài ngày của phiên thì đằng nào cũng không ghi.
    if(session!==vnDateFromUnix(now/1000)||now<sessionClose(session))return;
    const base={session,now,feeds,demo,costs:settings,market:marketState(index,quotes,breadth50)};
    const book=report.investment;
    if(book?.day===session){
      const group=new Map(book.short.map(r=>[r.symbol,r.tier]));
      const rows=buildPicks({...base,source:'COHORT',symbols:quotes.map(q=>q.symbol)});
      for(const row of rows){
        const tier=group.get(row.symbol);
        row.bucket=tier==='BUY'?'PASS':tier==='PRICE'||tier==='TRIGGER'?'NEAR':'REJECT';
        row.board=boardFor(settings,row.symbol,session);
      }
      void savePicks(rows).catch(()=>{});
    }
    const preview=connectDots(liquidViews(index,quotes,floor),actionable).slice(0,10).map(p=>p.symbol);
    // Lỗi lưu (trình duyệt chặn IndexedDB) không được làm hỏng Tổng quan; bảng kết quả sẽ tự báo khi đọc.
    void savePicks(buildPicks({...base,source:'PREVIEW',symbols:preview})).catch(()=>{});
    void savePicks(buildPicks({...base,source:'LONG',symbols:report.longBasket?.rows.map(r=>r.symbol)??[]})).catch(()=>{});
  },[index,quotes,breadth50,floor,actionable,report,feeds,settings,demo]);
  return null;
}
