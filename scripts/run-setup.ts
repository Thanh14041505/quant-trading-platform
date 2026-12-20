import {studyUniverse} from './study-universe';
import {setupEvents} from './setup-events';
import {report} from './study-setup';
const data=studyUniverse();
const events=data.symbols.flatMap((symbol,i)=>{
 console.log(i+1,'/',data.symbols.length,symbol);
 return setupEvents(data,symbol);
});
report(data,events);
