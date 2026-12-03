import {reconstructRanks} from './history';
self.onmessage=e=>{const {job,feeds,settings,options}=e.data;try{const report=reconstructRanks(feeds,settings,options,message=>self.postMessage({job,type:'progress',message}),report=>self.postMessage({job,type:'checkpoint',report}));self.postMessage({job,type:'result',report});}catch(e){self.postMessage({job,type:'error',message:String(e)});}};
