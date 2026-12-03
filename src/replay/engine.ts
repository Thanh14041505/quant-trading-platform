import type {Feed,Settings,Analysis} from '../model';
import {analyze} from '../model';
import {closedDaily} from '../money-flow/pack';
import {vnDateFromUnix as day} from '../quant/dates';
export const replayClock=(date:string)=>Date.parse(date+'T16:15:00+07:00');
export function replayPrefix(feed:Feed,date:string):Feed {
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(replayClock(date)))throw Error('Ngày replay không hợp lệ.');
 const candles=closedDaily(feed.candles,feed.fetchedAt).filter(b=>day(b.time)<=date);if(!candles.length)throw Error('Chưa có giá tại ngày replay.');
 // Investor/activity rows were downloaded later and lack publication availability; excluded entirely.
 const {activity,...rest}=feed;return {...rest,candles,sessionDate:day(candles.at(-1)!.time),fetchedAt:replayClock(date),cached:true};
}
export function replaySymbol(symbol:string,feed:Feed,benchmark:Feed,s:Settings,date:string,detail=true,researchView=false):Analysis {
 if(/DEMO/i.test(feed.source)!==/DEMO/i.test(benchmark.source))throw Error('Không trộn Demo và benchmark giá thật.');
 const f=replayPrefix(feed,date),bm=replayPrefix(benchmark,date);return analyze(symbol,f,bm,s,/DEMO/i.test(feed.source),detail,replayClock(date),researchView);
}
