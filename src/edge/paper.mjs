import {vnDateFromUnix} from '../quant/dates';
import {sessionClose} from '../session-clock.mjs';
import {fingerprint} from '../decision/snapshot';
import {prepare} from './signals.mjs';
import {simulator} from './replay.mjs';
import {VERSION} from './fit-store.mjs';

const stamp=(settings,a)=>fingerprint([settings,a]);
export function freeze({p,result,parent,demo,settings,quotes},now=Date.now()){
 const {day,config}=result;
 const q=quotes.find(t=>t.symbol===p.symbol);
 if(demo||!parent||!q||config.pit||result.failed.length||vnDateFromUnix(now/1000)!==day||now<sessionClose(day)||
    vnDateFromUnix(q.sessions.at(-1).time)!==day)return null;
 const firing=p.rows.filter(r=>r.today&&r.plan);
 const best=firing.find(r=>r.id===p.candidate)??firing.filter(r=>r.n>=8&&r.net>0).sort((a,b)=>b.adjusted-a.adjusted)[0];
 if(!best)return null;
 // Chỉ đóng băng lựa chọn nghiên cứu đầu tiên của mã trong ngày, kể cả khi chạy lại tham số.
 return {id:'paper|'+day+'|'+q.symbol,day,version:VERSION,decision:parent,observedAt:now,
  rows:[{symbol:q.symbol,method:best.id,role:best.role,config,hash:stamp(settings,q.sessions.slice(-60))}]};
}

export function settle(frame,q,index,settings){
 const row=frame.rows[0],cfg=row.config;
 const i=q.sessions.findIndex(b=>vnDateFromUnix(b.time)===frame.day);
 if(i<59||frame.version!==VERSION||row.symbol!==q.symbol||stamp(settings,q.sessions.slice(i-59,i+1))!==row.hash)return null;
 const data=prepare(q,index,settings),sim=simulator(data,index,q.symbol,settings);
 const trial=sim.trade(i,cfg.entry,cfg.exit,cfg.duration),base=sim.trade(i);
 return {trial,base,delta:trial.state==='done'&&base.state==='done'?trial.net-base.net:null};
}
