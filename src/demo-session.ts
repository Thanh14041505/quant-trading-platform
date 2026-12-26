import {demoFeeds} from './model';

// Chỉ bổ sung ở nút Demo. Giữ fixture nghiên cứu và mọi nến nguồn thật nguyên trạng.
export function demoSession(symbols:string[],bars:number,clock=Date.now()){
 const feeds=demoFeeds(symbols,bars,clock);
 feeds.VNINDEX.candles.forEach((b,i)=>{b.volume=500_000_000+10_000_000*(i%17);});
 return feeds;
}
