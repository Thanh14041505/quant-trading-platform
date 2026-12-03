import type {Analysis,Feed,Settings} from '../model';
import {profileMatch,studyCutoff,studySymbol} from '../strategy-lab/profiles';
import {replayPrefix} from './engine';

export function replayRuleProfile(a:Analysis,benchmark:Feed,settings:Settings,date:string,
  progress?:(done:number,total:number)=>void){
  const bm=replayPrefix(benchmark,date),feed=replayPrefix(a.feed,date);
  if(a.feed.sessionDate!==date||feed.sessionDate!==date||bm.sessionDate!==date){
    throw Error('Mã và VNINDEX cần có nến đã chốt đúng phiên Replay.');
  }
  const cut=studyCutoff(bm),mode=/demo/i.test(feed.source)?'demo':'live';
  const p=studySymbol(a.row.symbol,feed,bm,settings,mode,cut,undefined,progress);
  const match=profileMatch({...a,feed},p,bm,p.key);
  return {symbol:p.symbol,date,cut,first:p.first,trials:p.rows.length,min:p.min,
    row:match.row,matched:!!match.matched,alert:!!match.alert,note:match.note};
}
export type ReplayRuleProfile=ReturnType<typeof replayRuleProfile>;
