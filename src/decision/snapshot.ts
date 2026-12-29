import type {Feed,Settings} from '../model';
import {settingsKey} from '../desk/settings-key';
import {sessionKey,closeISO} from '../session-clock.mjs';
import {vnDateFromUnix} from '../quant/dates';
import {version as engineVersion} from '../../package.json';

export const DECISION_SCHEMA=1;
export const POLICY_VERSION='TPLUS-1.130';
type Membership=Record<string,{id:string;name:string}|null|undefined>;

export interface ScanSnapshot {
 readonly schema:typeof DECISION_SCHEMA;
 readonly runId:string;
 readonly asOf:string|null;
 readonly cutoffICT:string|null;
 readonly observedAt:number;
 readonly engineVersion:string;
 readonly settingsKey:string;
 readonly universeId:string;
 readonly membershipVersion:string;
 readonly sourceVersions:{prices:string;participants:string};
 readonly mode:'live'|'demo';
 readonly scope:readonly string[];
}
// A deterministic revision fingerprint, not an authentication or cryptographic hash.
export function fingerprint(value:unknown):string {
 const text=JSON.stringify(value)??'null';
 let a=0x811c9dc5,b=0x9e3779b9;
 // Hash UTF-16 code units consistently in Node and browsers.
 for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);a=Math.imul(a^c,0x01000193);b=Math.imul(b^c,0x85ebca6b);}
 return (a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0');
}

const priceVersions=new WeakMap<Feed,string>();
function priceVersion(feed:Feed){
 let version=priceVersions.get(feed);
 if(!version){
  // Feeds in the analysis pipeline are immutable replacements. Include actual
  // candles and activity, not only fetchedAt (imported snapshots may reuse it).
  version=fingerprint([feed.source,feed.sessionDate,feed.fetchedAt,feed.priceBasis,feed.unit,feed.candles,feed.activity]);
  priceVersions.set(feed,version);
 }
 return version;
}
export function scanSnapshot(feeds:Record<string,Feed>,scope:readonly string[],settings:Settings,
 mode:ScanSnapshot['mode'],clock:number,membership:Membership={},participants:readonly unknown[]=[],resultRevision:unknown=null):ScanSnapshot {
 const symbols=[...new Set(scope)].filter(s=>s!=='VNINDEX').sort();
 const asOf=feeds.VNINDEX?.sessionDate??null;
 const universeId=fingerprint(symbols);
 const membershipVersion=fingerprint(symbols.map(s=>[s,membership[s]?.id??null,membership[s]?.name??null]));
 const sourceVersions={prices:fingerprint(['VNINDEX',...symbols].map(s=>[s,feeds[s]?priceVersion(feeds[s]):null])),
  participants:fingerprint(participants)};
 const key=settingsKey(settings);
 const day=vnDateFromUnix(clock/1000);
 const cutoffICT=asOf&&asOf<=day?closeISO(asOf):null;
 // Cùng dữ liệu nhưng khác mốc chốt phải có revision riêng để giữ bản đã lưu.
 const runId=fingerprint([DECISION_SCHEMA,engineVersion,POLICY_VERSION,mode,sessionKey(clock),asOf,cutoffICT,key,universeId,membershipVersion,sourceVersions,resultRevision]);
 return Object.freeze({schema:DECISION_SCHEMA,runId,asOf,cutoffICT,
  observedAt:clock,engineVersion,settingsKey:key,universeId,membershipVersion,sourceVersions:Object.freeze(sourceVersions),mode,scope:Object.freeze(symbols)});
}
