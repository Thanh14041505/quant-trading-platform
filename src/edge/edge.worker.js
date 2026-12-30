import {matrix} from './matrix.mjs';
self.onmessage=async({data})=>{
 try{self.postMessage({result:await matrix(data,progress=>self.postMessage({progress}))});}
 catch(e){self.postMessage({error:String(e)});}
};
