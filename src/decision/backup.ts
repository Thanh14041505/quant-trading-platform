import {legacyPreview} from '../portfolio/lot-ledger';
import {isIsoDay} from '../hold/catalog.mjs';
import {fingerprint} from './snapshot';
import type {DecisionRun} from './record';
import type {FrozenSessionPlan} from '../desk/session-plan';
import {observations} from '../journal/observations';
import type {Entry} from '../journal/journal';
import {ledger} from '../research/portfolio.mjs';

const fail=():never=>{throw Error('Gói không hợp lệ, khác phiên bản hoặc lệch đối soát.');};
const code=(s:string)=>typeof s==='string'&&/^[A-Z][A-Z0-9]{2,9}$/.test(s);
const validId=(s:string)=>typeof s==='string'&&s.length>0&&s.length<512;
function reconcile(text:string,day:string){
 const b=ledger(text,day);
 if('error' in b)throw Error(b.error);
 const l=legacyPreview(text,'live',day);
 const balances=b.stocks.map(s=>[s.symbol,s.qty,s.basis]);
 if(b.stocks.some(s=>s.qty!==l.balance.get(s.symbol)))fail();
 return {balances,cash:l.cash,realized:b.realized,dividends:b.cash,
  lots:l.lots.map(x=>[x.id,x.symbol,x.day,x.goal,x.qty,x.price,x.fee]),pending:l.pending.map(x=>x.id)};
}
// Chỉ sao lưu các trường dùng để đọc lại báo cáo. Không sao chép settingsKey hay kho đăng nhập.
export function pack(day:string,text:string,runs:DecisionRun[],plans:FrozenSessionPlan[]){
 if(!isIsoDay(day))fail();
 const live=runs.filter(r=>r.snapshot.mode==='live'&&r.snapshot.asOf&&r.snapshot.asOf<=day);
 const revisions=live.map(r=>({id:r.id,session:r.snapshot.asOf!,scope:r.snapshot.scope,observedAt:r.observedAt}));
 const signals=observations(live).map(({scope,...e})=>e);
 const watches=plans.filter(p=>p.mode==='live'&&p.day<=day).map(p=>({id:fingerprint(p.id),day:p.day,
  rows:p.rows.map(r=>({symbol:r.symbol,setup:r.setup,reason:r.reason,stop:r.ticket?.stop??null,target:r.ticket?.target??null}))}));
 const body={schema:1,mode:'live',day,text,totals:reconcile(text,day),revisions,signals,watches};
 return {...body,check:fingerprint(body)};
}
export type Backup=ReturnType<typeof pack>;
export function parseBackup(raw:string,asOf:string){
 const {check,...b}=JSON.parse(raw) as Backup;
 if(b.schema!==1||b.mode!=='live'||!isIsoDay(b.day)||b.day>asOf||typeof b.text!=='string'||
  fingerprint(b)!==check||JSON.stringify(b.totals)!==JSON.stringify(reconcile(b.text,b.day)))fail();
 const ids=new Set<string>();
 function add(id:string){if(!validId(id)||ids.has(id))fail();ids.add(id);}
 const refs=new Map(b.revisions.map(r=>{
  add(r.id);
  if(!isIsoDay(r.session)||r.session>b.day||!r.scope.every(code)||!Number.isFinite(r.observedAt))fail();
  return [r.id,r] as const;
 }));
 for(const e of b.signals){
  add(e.id);
  const r=refs.get(e.id.split('/')[0]);
  if(!r||!r.scope.includes(e.symbol)||e.id.split('/')[1]!==e.symbol||e.session!==r.session||e.observedAt!==r.observedAt||
    !(e.close>0&&Number.isFinite(e.close))||!['buy','pending','locked'].includes(e.group)||
    typeof e.setup!=='string'||typeof e.why!=='string')fail();
 }
 for(const p of b.watches){
  add(p.id);
  if(!isIsoDay(p.day)||p.day>b.day||!p.rows.every(r=>code(r.symbol)&&typeof r.reason==='string'&&
   (r.setup===null||typeof r.setup==='string')&&[r.stop,r.target].every(v=>v===null||Number.isFinite(v))))fail();
 }
 return {...b,check};
}
export function archivedEntries(b:Backup):Entry[]{
 const scope=new Map(b.revisions.map(r=>[r.id,r.scope]));
 return b.signals.map(e=>({...e,scope:scope.get(e.id.split('/')[0])}));
}
export const bookKey='tplus-ledger-v1-live';
export function restoreLedger(storage:Storage,b:Backup){
 // Chỉ phục hồi vào sổ trống. Không suy đoán cách gộp hai lịch sử.
 const current=storage.getItem(bookKey);
 if(current===b.text)return;
 if(current)throw Error('Sổ đã có dữ liệu. Không ghi đè.');
 storage.setItem(bookKey,b.text);
}
