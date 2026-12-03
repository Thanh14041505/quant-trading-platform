import {eventStudy} from './study';
self.onmessage=e=>{const {candles,benchmark,config}=e.data;try{const result=eventStudy(candles,benchmark,config,(done,total)=>self.postMessage({progress:[done,total]}));self.postMessage({result});}catch(e){self.postMessage({error:String(e)});}};
