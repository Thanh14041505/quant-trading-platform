// Same research protocol as Strategy Lab. Never mutates production weights or archived reports.
import {readFileSync,writeFileSync} from 'node:fs';
import {defaults,type Feed} from '../src/model';
import {runStudy,defaultOptions} from '../src/validation/study';
import {groupIds,segments,stats,horizons} from '../src/validation/statistics';

const args=process.argv.slice(2);
const optIn=args.at(-1)==='--allow-unverified';
if(optIn)args.pop();
const [file,out,count='300',step='10',bars='800']=args;
if(!file||!out||args.length>5)throw Error('npm run audit:weights -- snapshot.json result.json [300] [10] [800] [--allow-unverified]');
const input=JSON.parse(readFileSync(file,'utf8'));
if(!input.feeds||input.meta?.mode==='demo')throw Error('Cần snapshot giá thực từ Scanner.');
const feeds:Record<string,Feed>={...input.feeds};
delete feeds.VN30;
const report=runStudy({feeds,settings:{...defaults,watchlist:Object.keys(feeds).filter(s=>s!=='VNINDEX').join(', ')},
 sectors:input.sectors??{},exchanges:input.exchanges,options:{...defaultOptions,scanner:input.scanner,sessions:Number(count),stride:Number(step),
 lookback:Number(bars),allowUnverified:optIn}},
 (done,total,d)=>{if(done%5===0||done===total)console.log(done+'/'+total,d);});
const summary=segments.flatMap(segment=>horizons.flatMap(horizon=>groupIds.map(group=>{
 const selected=(x:{segment:string;horizon:number;group:string})=>x.segment===segment&&x.horizon===horizon&&x.group===group;
 return {segment,horizon,group,...stats(report.observed.filter(selected),report.excluded.filter(selected))};
})));
writeFileSync(out,JSON.stringify({report,summary},null,2),{flag:'wx'});
console.log('Đã lưu',out,report.dates,report.symbols.length,'mã');
