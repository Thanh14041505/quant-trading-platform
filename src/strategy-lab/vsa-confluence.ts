import {sessionIndex} from '../quant/dates';
import type {FramePack} from '../research';
import {vsaSequence,type VsaSequenceRead} from './vsa-sequence';

export const VSA_CONFLUENCE_PRESETS=[
  {id:'VSA_EMA_RSI',name:'VSA + EMA20 + RSI · hồi theo xu hướng',note:'D · chuỗi cạn cung trong nhịp chỉnh, test gần EMA20 và RSI từ dưới 50 hồi lên trong cửa sổ test.'},
  {id:'VSA_CMF_MFI',name:'VSA + CMF + MFI · cầu xác nhận',note:'D · hấp thụ → test → SOS; CMF dương và tăng, MFI vượt 50 và cải thiện so với phiên hấp thụ.'},
  {id:'VSA_KIJUN_RETEST',name:'VSA + Ichimoku · test cung quanh Kijun',note:'D · test Kijun ±1% trong nhịp chỉnh, giá trên Kumo và Tenkan trên Kijun khi xác nhận.'},
  {id:'VSA_BB_DRY',name:'VSA + BB · cạn cung sau nén',note:'D · hấp thụ → test → SOS, có trạng thái BB nén trong 5 phiên đến test. Cần đủ 120 mẫu BB trước.'},
] as const;
export type VsaConfluenceId=typeof VSA_CONFLUENCE_PRESETS[number]['id'];
const ids:ReadonlySet<string>=new Set(VSA_CONFLUENCE_PRESETS.map(p=>p.id));
export const isVsaConfluence=(id:string):id is VsaConfluenceId=>ids.has(id);

/** Exact rule variant. Confirmation is tied to the core sequence's observed trigger date. */
export function vsaConfluence(p:FramePack,i:number,id:VsaConfluenceId,squeeze:(j:number)=>boolean):VsaSequenceRead {
  const core=vsaSequence(p,i,id==='VSA_EMA_RSI'||id==='VSA_KIJUN_RETEST'?'VSA_PULLBACK_NS':'VSA_STOP_TEST_SOS');
  if(!core.buy)return core;
  const seed=core.setupDate?sessionIndex(p.candles,core.setupDate):-1;
  const test=core.testDate?sessionIndex(p.candles,core.testDate):-1;
  const {features:f,candles:c}=p;
  const note=VSA_CONFLUENCE_PRESETS.find(rule=>rule.id===id)!.note;
  let context=true,confirm=true;
  if(id==='VSA_EMA_RSI'){
    context=test<0||(f.ema20[test]!=null&&Math.abs(c[test].low/f.ema20[test]!-1)<=.02);
    confirm=test>=0&&f.rsi14[i]!=null&&f.rsi14[i]!>=50&&f.rsi14.slice(test,i).some(r=>r!=null&&r<50);
  }else if(id==='VSA_CMF_MFI'){
    confirm=seed>=0&&f.cmf20[i]!=null&&f.cmf20[i-1]!=null&&f.mfi14[i]!=null&&f.mfi14[seed]!=null
      &&f.cmf20[i]!>0&&f.cmf20[i]!>=f.cmf20[i-1]!&&f.mfi14[i]!>50&&f.mfi14[i]!>f.mfi14[seed]!;
  }else if(id==='VSA_KIJUN_RETEST'){
    context=test<0||(p.kijun[test]!=null&&Math.abs(c[test].low/p.kijun[test]!-1)<=.01&&c[test].close>=p.kijun[test]!);
    confirm=p.cloudTop[i]!=null&&p.tenkan[i]!=null&&p.kijun[i]!=null&&c[i].close>p.cloudTop[i]!&&p.tenkan[i]!>p.kijun[i]!;
  }else{
    context=i>=144&&(test<0||[0,1,2,3,4].some(age=>test-age>=139&&squeeze(test-age)));
  }
  const matches=context&&(!core.trigger||confirm);
  return {...core,ready:core.ready&&(id!=='VSA_BB_DRY'||i>=144),buy:matches,trigger:core.trigger&&matches,
    ...(matches?{}:{phase:'NONE',triggerDate:null}),reason:`${core.reason} ${note}${!matches?' Điều kiện bổ sung chưa đạt.':''}`,
    next:matches?core.next:'Theo dõi một chuỗi có đủ điều kiện bổ sung để xác nhận.'};
}
