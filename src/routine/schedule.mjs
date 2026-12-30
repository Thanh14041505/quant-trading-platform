import {sessionClose} from '../session-clock.mjs';
export function due(time,done){
 const day=new Date(time+7*3600000).toISOString().slice(0,10);
 return time>=sessionClose(day)&&new Date(day).getUTCDay()%6!==0&&day!==done?day:null;
}
