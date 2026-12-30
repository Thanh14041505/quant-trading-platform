// Chạy lại kiểm định mẫu công khai cùng một engine với ma trận desktop.
import {matrix} from '../src/edge/matrix.mjs';
import {defaults} from '../src/model';
import {overviewMarket} from '../src/overview/market';
import {readFileSync} from 'node:fs';
const {feeds}=JSON.parse(readFileSync(new URL('../docs/entry-audit/provider-sample.json',import.meta.url),'utf8'));
const {quotes,benchmark:index}=overviewMarket(feeds,Object.keys(feeds),{},false);
const config={entry:'OPEN',exit:'BASE',duration:10};
const result=await matrix({index,quotes,settings:defaults,demo:false,config});
if(result.failed.length)throw Error(result.failed.join(', '));
console.log('Mã,Quy tắc,Tín hiệu,Lệnh toàn kỳ,Ròng toàn kỳ %,Lệnh ngoài mẫu,Ròng ngoài mẫu %,Hơn VNINDEX %,Bỏ tốt nhất %,Chi phí gấp đôi %,Trễ %,Vai trò');
for(const p of result.people)for(const r of p.rows){
 console.log([p.symbol,r.id,r.signals,r.full.n,r.full.net,r.n,r.net,r.excess,r.trimmed,r.heavy,r.late,r.role]
   .map(v=>typeof v==='number'&&!Number.isInteger(v)?v.toFixed(4):v).join(','));
}
if(process.argv.includes('--chon-truoc')){
 for(const f of result.test)console.error(JSON.stringify({from:f.from,to:f.to,summary:f.summary,selections:f.selections}));
}
