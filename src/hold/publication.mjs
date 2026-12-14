import {isIsoDay} from './catalog.mjs';

// Calendar days. A fallback cutoff is a screening assumption, not proof of publication.
export const FISCAL_LAG_DAYS=60;
export function fiscalAvailability(period) {
 const date=period?.date;
 if(!isIsoDay(date))return null;
 const published=period.publicationDate??period.availableOn;
 if(published!=null)return isIsoDay(published)&&published>=date?published:null;
 return new Date(Date.parse(date)+FISCAL_LAG_DAYS*864e5).toISOString().slice(0,10);
}
export function released(period,asOf) {
 const cutoff=fiscalAvailability(period);
 return !!cutoff&&isIsoDay(asOf)&&cutoff<=asOf;
}
export function publicationOf(rows){
 const dates=rows.map(r=>r.publicationDate).filter(v=>v!=null);
 if(!dates.length)return null;
 if(dates.some(d=>!isIsoDay(d)))return '';
 return dates.sort().at(-1);
}
