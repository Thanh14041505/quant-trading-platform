import {replaySymbol,replayPrefix} from './engine';
import {replayRuleProfile} from './rule-profile';
import {health} from '../desk/engine';
self.onmessage=e=>{const {job,feeds,settings,date,selected,includeProfile}=e.data;try{if(!feeds.VNINDEX)throw Error('Thiếu VNINDEX.');const symbols=Object.keys(feeds).filter(x=>x!=='VNINDEX');if(symbols.length>20)throw Error('Replay tối đa20 mã/lượt.');const rows=[],errors:Record<string,string>={},prefix:Record<string,any>={VNINDEX:replayPrefix(feeds.VNINDEX,date)};let detail=null;for(let i=0;i<symbols.length;i++){const symbol=symbols[i];try{const a=replaySymbol(symbol,feeds[symbol],feeds.VNINDEX,settings,date,symbol===selected,symbol===selected);prefix[symbol]=a.feed;rows.push({symbol,price:a.row.price,score:a.strength?.score??null,action:a.action,reason:a.reason,decision:a.decision,regime:a.row.regime,session:a.feed.sessionDate,shortBase:a.shortBase?.days?a.shortBase:null,plan:a.ticket&&(!a.ticket.pricing||a.ticket.pricing.zone)?{id:a.ticket.planId,primary:a.primaryId,session:a.ticket.planSession,low:a.ticket.pricing?.zone?.low??a.ticket.low,high:a.ticket.pricing?.zone?.high??a.ticket.high,sl:a.ticket.sl,tp1:a.ticket.tp1,tp2:a.ticket.tp2,cap:Math.min(a.ticket.high,a.ticket.maxBuyPrice)}:null});if(symbol===selected)detail=a;}catch(e){errors[symbol]=String(e);}self.postMessage({job,type:'progress',done:i+1,total:symbols.length});}let profile=null,profileError='';
if(includeProfile&&detail){
  try{profile=replayRuleProfile(detail,prefix.VNINDEX,settings,date,(done,total)=>
    self.postMessage({job,type:'profile-progress',symbol:selected,done,total}));}
  catch(error){profileError=String(error);}
}
self.postMessage({job,type:'result',rows,detail,errors,profile,profileError,market:health(prefix,symbols)});}catch(e){self.postMessage({job,type:'error',message:String(e)});}};
