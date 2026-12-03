import {buildSignalEvents} from './engine';
import type {Feed,Settings} from '../model';
let context:{benchmark?:Feed;settings:Settings;mode:string}|undefined;
self.onmessage=e=>{
 if(e.data.type==='configure'){context=e.data;return;}
 const {job,symbol,feed}=e.data;
 try{
  if(!context?.benchmark||!feed)throw Error('Chưa có giá/benchmark.');
  const demo=/DEMO/i.test(feed.source),bmDemo=/DEMO/i.test(context.benchmark.source);
  if(demo!==bmDemo||demo!==(context.mode==='demo'))throw Error('Không trộn dữ liệu thật với Demo.');
  self.postMessage({job,symbol,pack:buildSignalEvents(symbol,feed,context.benchmark,context.settings)});
 }catch(e){self.postMessage({job,symbol,error:String(e)});}
};
