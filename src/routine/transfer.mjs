import {parseBackup,bookKey,restoreLedger} from '../decision/backup';
import {fingerprint} from '../decision/snapshot';
import {readJournal} from '../capital/desk.mjs';
import {isIsoDay} from '../hold/catalog.mjs';
import {dividendEvents} from '../hold/dividends.mjs';

export const personal='quantlens.personal.1.live';
export const rulesKey='quantlens.alerts.live.1';
const good=s=>typeof s==='string'&&/^[A-Z][A-Z0-9]{2,9}$/.test(s);
export function rules(raw){
 const list=JSON.parse(raw??'[]');
 if(!Array.isArray(list)||list.length>500||!list.every(r=>good(r.symbol)&&['below','above','pe','pb','report','rights','setup'].includes(r.kind)&&Number.isFinite(r.value)&&r.value>0))throw Error('Cần mã và ngưỡng dương.');
 return list;
}

export function alerts(frame,prior,list,run){
 if(!frame)return [];
 const out=[];
 for(const {symbol,kind,value} of list){
  const now=frame.rows.find(r=>r.symbol===symbol),prev=prior?.rows.find(r=>r.symbol===symbol);
  if(!now)continue;
  const p=now.price?.close;
  const note=msg=>out.push(symbol+' · '+msg);
  if(kind==='below'&&p>0&&p<=value||kind==='above'&&p>=value)note('Giá '+p+' đ '+(kind==='below'?'≤ ':'≥ ')+value);
  if(kind==='report'&&prev?.published&&now.published?.date>prev.published.date)note('Kỳ mới '+now.published.date);
  if(['pe','pb'].includes(kind)&&now.ratios?.[kind]?.value>0&&now.ratios[kind].value<=value)note(kind.toUpperCase()+' còn '+now.ratios[kind].value+'×');
  if(kind==='rights'&&now.calendar){
   const e=dividendEvents(now.calendar.rows,symbol,frame.day).events.filter(e=>e.date>frame.day&&Date.parse(e.date)-Date.parse(frame.day)<=value*864e5);
   for(const event of e)note('GDKHQ '+event.date+' · '+event.type);
  }
  if(kind==='setup'&&run?.id===frame.decision&&run.snapshot.mode==='live'&&run.snapshot.asOf===frame.day){
   const d=run.records.find(r=>r.symbol===symbol&&r.runId===run.id);
   if(d?.finalTicket&&['READY','PROBE'].includes(d.finalStatus))note('Đã có vé '+d.finalStatus);
  }
 }
 return [...new Set(out)];
}

export function serialize(backup,storage,frames){
 const journal=storage.getItem(personal),list=rules(storage.getItem(rulesKey));
 const body={schema:1,backup,journal,list,frames};
 return JSON.stringify({...body,check:fingerprint(body)});
}
export function decode(raw,day){
 const {check,...body}=JSON.parse(raw);
 if(body.schema!==1||fingerprint(body)!==check)throw Error('Gói sai phiên bản hoặc nội dung đã thay đổi.');
 const b=parseBackup(JSON.stringify(body.backup),day);
 if(body.journal!=null)readJournal(body.journal,'live');
 rules(JSON.stringify(body.list));
 if(!Array.isArray(body.frames)||body.frames.some(f=>!isIsoDay(f.day)||f.day>b.day||typeof f.id!=='string'||!Number.isFinite(f.observedAt)||
  !Array.isArray(f.rows)||!f.rows.every(r=>good(r?.symbol))))throw Error('Ảnh phiên không hợp lệ.');
 return body;
}

// Không ghi đè khi di chuyển giữa máy. Dữ liệu nhập chỉ đi vào kho đối chiếu.
export function restore(storage,body){
 const records=[[personal,body.journal],[rulesKey,JSON.stringify(body.list)],[bookKey,body.backup.text]];
 for(const [k,v] of records){
  const prior=storage.getItem(k);
  if(v&&prior&&prior!==v)throw Error('Máy này đã có dữ liệu khác. Giữ nguyên hai bản.');
 }
 restoreLedger(storage,body.backup);
 for(const [k,v] of records.slice(0,2))if(v&&!storage.getItem(k))storage.setItem(k,v);
}
