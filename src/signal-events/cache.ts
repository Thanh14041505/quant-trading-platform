import {smcSwingPercent} from '../quant/smc-config';
import type {Feed,Settings} from '../model';
import {changeFeedFingerprint} from '../workspace/changes';
import {SIGNAL_EVENTS_VERSION} from './types';
const stamps=new WeakMap<Feed,string>();
const stamp=(f:Feed|undefined)=>{if(!f)return 'missing';let s=stamps.get(f);if(!s){s=changeFeedFingerprint(f);stamps.set(f,s);}return s;};
export function signalEventsCacheKey(feeds:Record<string,Feed>,scope:string[],settings:Settings,mode:string){
 const {tenkanPeriod,kijunPeriod,spanBPeriod,displacement,dgTolerance,minPrice,minVol,minValue}=settings;
 return JSON.stringify([SIGNAL_EVENTS_VERSION,'SIG-1',mode,{tenkanPeriod,kijunPeriod,spanBPeriod,displacement,dgTolerance,minPrice,minVol,minValue,smcSwingPct:smcSwingPercent(settings),strategyLeads:settings.strategyLeads??'all'},stamp(feeds.VNINDEX),[...scope].sort().map(s=>[s,stamp(feeds[s])])]);
}
