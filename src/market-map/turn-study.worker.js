import {turnStudy} from './turn-study.mjs';
self.onmessage=({data})=>{try{self.postMessage({result:turnStudy(data.feeds,data.symbols,data.demo)});}catch(e){self.postMessage({error:e.message});}};
