import {computeFeatures} from '../quant/indicators';
import {confirmedPivots} from '../quant/pivots';
import type {Candle} from '../quant/types';
import {relativeStrength} from './rs-rank';

export const reversalConfig={version:'TURN-1',atr:.5,change:.05,minCmf:-.05,lookback:5,shift:20,
 cap:20,minimum:2,strong:3,terms:4};
export function confirmationLabel(n:number){
 return n>=reversalConfig.strong?'Đảo chiều có xác nhận':n<reversalConfig.minimum?
  'Ứng viên · chưa đủ xác nhận':'Ứng viên · cần xác nhận thêm';
}
export function reversalConfirmations(c:Candle[],index:Candle[],turning=false){
 const cfg=reversalConfig,f=computeFeatures(c);
 const [a,b]=confirmedPivots(c).filter(x=>x.kind==='L').slice(-2);
 const atr=f.atr14.at(-1);
 const low=!!(b&&atr&&b.price-a.price>=cfg.atr*atr&&c.slice(b.i+1).every(x=>x.low>=b.price));
 const close=c.at(-1)?.close,x=f.ma20.at(-1),prev=f.ma20.at(-2),slow=f.ma50.at(-1);
 const reclaim=!!(close&&(slow&&close>slow||x&&prev&&x>=prev&&close>x&&c.at(-2)!.close>prev));
 const rs20=relativeStrength(c,index,20),rs60=relativeStrength(c,index,60);
 const before=relativeStrength(c.slice(0,-cfg.shift),index.slice(0,-cfg.shift),60);
 const relative=rs20!=null&&rs20>0&&rs60!=null&&before!=null&&rs60>before;
 const cmf=f.cmf20.at(-1),past=f.cmf20.at(-1-cfg.lookback);
 const flow=turning||cmf!=null&&past!=null&&cmf>cfg.minCmf&&cmf-past>=cfg.change;
 const evidence=[low&&'Đáy cao hơn còn giữ',reclaim&&'Lấy lại MA',relative&&'RS hồi phục',flow&&'Dòng tiền xoay chiều'].filter((x):x is string=>!!x);
 const count=evidence.length;
 return {count,low,reclaim,relative,flow,evidence,label:confirmationLabel(count)};
}
