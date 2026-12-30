// node --use-env-proxy --import tsx scripts/ro-thuc.mjs /thu-muc-rieng  (Node 24)
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {FULL_WATCHLIST} from '../src/quant/config';
import {loadOne} from '../server/market.mjs';
import {overviewMarket} from '../src/overview/market';
import {defaults} from '../src/model';
import {matrix} from '../src/edge/matrix.mjs';
const dir=process.argv[2];
if(!dir)throw Error('Cần thư mục riêng để ghi báo cáo');
mkdirSync(dir,{recursive:true});
const feeds={},failures={};
const codes=['VNINDEX',...FULL_WATCHLIST];
for(let i=0;i<codes.length;i+=3){
 await Promise.all(codes.slice(i,i+3).map(async s=>{
  const file=dir+'/'+s+'.json';
  try{
   const feed=process.argv.includes('--offline')?JSON.parse(readFileSync(file,'utf8')):await loadOne(s,1200);
   if(!process.argv.includes('--offline'))writeFileSync(file,JSON.stringify(feed));
   feeds[s]=feed;
  }catch(e){failures[s]=String(e);}
 }));
 if(i%15===0)console.error(i,Object.keys(failures).length);
 if(!process.argv.includes('--offline'))await new Promise(r=>setTimeout(r,450));
}
const {quotes,benchmark:index,asOf}=overviewMarket(feeds,FULL_WATCHLIST,{},false);
if(!index.length)throw Error('Thiếu VNINDEX');
const result=await matrix({index,quotes,settings:defaults,demo:false,config:{entry:'OPEN',exit:'BASE',duration:10}},({done})=>{if(done%20===0)console.error('Ma trận',done);});
const excluded=FULL_WATCHLIST.filter(s=>!quotes.some(q=>q.symbol===s));
const counts={};
const rows=result.people.flatMap(p=>p.rows.map(r=>{
 counts[r.role]=(counts[r.role]||0)+1;
 return [p.symbol,r.id,r.n,r.net,r.excess,r.role].join(',');
}));
const report={asOf,requested:FULL_WATCHLIST.length,matched:quotes.length,excluded,failures,failed:result.failed,counts,folds:result.test.map(f=>f.summary)};
writeFileSync(dir+'/ket-qua.json',JSON.stringify(report,null,2));
writeFileSync(dir+'/ma-tran.csv',['Mã,Quy tắc,Số lệnh OOS,Ròng %,Hơn chỉ số %,Vai trò',...rows].join('\n'));
console.log(JSON.stringify(report));
