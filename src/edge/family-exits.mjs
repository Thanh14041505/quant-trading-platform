import {methods} from './radar-rules.mjs';
import {styles} from './price-style.mjs';
import {mean} from './signals.mjs';

export const exitLabels={base:'SL 2 ATR',half:'Chốt ½ ở 1R',ma:'Mất MA20',five:'T+5',ten:'T+10',twenty:'T+20'};
export const familyById=Object.fromEntries(methods.map(r=>[r.id,r.family]));
const keys=Object.keys(exitLabels);
export const exitValue=(e,key)=>key==='base'||key==='half'?e[key]:e.pair[key];
const result=(e,key,field)=>key==='base'?e[field.toLowerCase()]:key==='half'?e['half'+field]:e.pair[key+field];
const group=(map,key,e)=>{
 if(!map.has(key))map.set(key,[]);
 map.get(key).push(e);
};

// Gộp quy tắc cùng họ trên một mã. Dành đủ cửa sổ 20 phiên cho mọi phương án.
// Đây là so sánh sự kiện chứ không phải sổ vốn. Khóa sàn có thể kéo dài cửa sổ.
export function familyEvents(people){
 const groups=new Map();
 for(const p of people){
  const until=new Map();
  for(const e of p.events){
   for(const family of new Set(e.ids.map(id=>familyById[id]).filter(Boolean))){
    if(e.start<=until.get(family))continue;
    until.set(family,e.start+21);
    if(!e.pair)continue;
    group(groups,e.state+'|'+family,e);
   }
  }
 }
 return groups;
}

// Mỗi cụm 20 phiên có một phiếu. Chỉ đổi lối thoát nếu thắng phương án gốc
// ở đa số cụm và còn lợi thế khi bỏ cụm có chênh lệch cao nhất.
export function exitChoice(rows){
 const blocks=new Map();
 for(const e of rows)group(blocks,Math.floor(e.start/20),e);
 const bins=[...blocks.values()],n=bins.length;
 const choices=keys.map(key=>{
  const d=bins.map(b=>mean(b.map(e=>exitValue(e,key)-e.base)));
  const lift=mean(d),avg=mean(bins.map(b=>mean(b.map(e=>exitValue(e,key)))));
  const without=n>1?(n*lift-Math.max(...d))/(n-1):null;
  const wins=d.filter(v=>v>0).length;
  const excess=mean(bins.map(b=>mean(b.map(e=>result(e,key,'Excess')))));
  const heavy=mean(bins.map(b=>mean(b.map(e=>result(e,key,'Heavy')))));
  return {key,lift,avg,without,wins,excess,heavy};
 });
 const eligible=rows.length>=30&&n>=5;
 const lead=eligible&&choices.filter(c=>c.avg>0&&c.excess>0&&c.heavy>0&&c.without>0&&c.wins>n/2)
  .sort((a,b)=>b.without-a.without||b.lift-a.lift)[0];
 return {key:lead?.key??'base',trained:eligible,n:rows.length,blocks:n,choices};
}

function evaluate(rows,choose){
 const measure=e=>exitValue(e,choose(e));
 const blocks=new Map();
 for(const e of rows)group(blocks,Math.floor(e.start/20),e);
 const bins=[...blocks.values()];
 const changes=bins.map(b=>mean(b.map(e=>measure(e)-e.base)));
 return {n:rows.length,blocks:bins.length,net:mean(rows.map(measure)),
  excess:mean(rows.map(e=>result(e,choose(e),'Excess'))),heavy:mean(rows.map(e=>result(e,choose(e),'Heavy'))),base:mean(rows.map(e=>e.base)),
  equal:mean(bins.map(b=>mean(b.map(measure)))),lift:mean(changes),wins:changes.filter(v=>v>0).length};
}

export function familyResearch(people){
 const out=new Map();
 for(const [key,all] of familyEvents(people)){
  const [state,family]=key.split('|');
  const folds=[1,2,3].map(fold=>{
   const c=exitChoice(all.filter(e=>e.fold<fold));
   const test=all.filter(e=>e.fold===fold);
   return {fold,key:c.key,trained:c.trained,train:c.n,...evaluate(test,()=>c.key)};
  });
  const oos=all.filter(e=>e.fold>0);
  const byStyle=Object.entries(styles).flatMap(([kind])=>{
   const events=oos.filter(e=>e.style===kind);
   if(!events.length)return [];
   const sample=evaluate(events,()=>'base');
   return [{...sample,kind}];
  });
  out.set(key,{family,state,folds,byStyle,next:exitChoice(all),
   ...evaluate(oos,e=>folds[e.fold-1].key)});
 }
 return Object.fromEntries(out);
}

// Hiển thị tách biệt phép chọn cho kỳ tới và bằng chứng của cả bộ chọn ở ba kỳ trước.
export function exitWarning(g){
 if(!g||g.n<30||g.blocks<5)return 'Ngoài mẫu còn ít';
 if(!g.folds.some(f=>f.n&&f.key!=='base'))return 'Ngoài mẫu chỉ dùng SL gốc';
 if(!(g.net>0&&g.heavy>0))return 'Chưa giữ lãi khi thử phí đôi';
 if(!(g.excess>0))return 'Chưa hơn VNINDEX';
 if(!(g.lift>0))return 'Chưa hơn SL gốc khi đều cụm';
 return null;
}
