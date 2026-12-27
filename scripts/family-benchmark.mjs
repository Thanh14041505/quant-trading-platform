// Chạy bằng node scripts/family-benchmark.mjs <tệp JSON có feeds>.
// Dùng chung một bộ nến cho các lượt. Trình duyệt mới mỗi lượt để không lẫn bộ nhớ lượt trước.
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '@playwright/test';
import {build,preview} from 'vite';

const input=await readFile(process.argv[2],'utf8');
const temp=await mkdtemp(join(process.cwd(),'.family-bench-'));
const outDir=join(temp,'dist');
let server;
try{
  await writeFile(join(temp,'index.html'),'<script type="module" src="./run.js"></script>');
  await writeFile(join(temp,'run.js'),`
    import {overviewMarket} from '../src/overview/market';
    import {defaults} from '../src/model';
    import {runFamilies} from '../src/overview/families-run';
    import {fingerprint} from '../src/decision/snapshot';
    import {dataStamp,saveRun} from '../src/overview/family-store';
    window.measure=async()=>{
      const {feeds}=await (await fetch('/sample.json')).json();
      const {benchmark:index,quotes,asOf,requested}=overviewMarket(feeds,Object.keys(feeds),{},false);
      if(!quotes.length)throw Error('Không có mã khớp lịch');
      const start=performance.now(),stamp=dataStamp(index,quotes,defaults,false);
      let prepared,last;
      const out=await new Promise((resolve,reject)=>{
        runFamilies({index,quotes,settings:defaults},{
          progress:(n,total)=>{if(n===total)last=performance.now();if(n%50===0)console.log(n+'/'+total)},
          done:resolve,error:()=>reject(Error('Lỗi worker'))
        });
        prepared=performance.now();
      });
      const end=performance.now(),saved=saveRun({stamp,asOf,...out}),finish=performance.now();
      return {asOf,requested,symbols:quotes.length,bars:index.length,failed:out.failed,saved,
        prepare:prepared-start,compute:last-prepared,aggregate:end-last,save:finish-end,
        total:finish-start,revision:fingerprint(out)};
    };
  `);
  const config={configFile:false,root:temp,build:{outDir},logLevel:'error'};
  await build(config);
  server=await preview({...config,preview:{host:'127.0.0.1',port:0}});
  const url=server.resolvedUrls.local[0];
  let revision;
  for(const workers of [1,2,4,6]){
    const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined});
    try{
      const cdp=await browser.newBrowserCDPSession();
      const page=await browser.newPage();
      page.on('console',msg=>console.error(msg.text()));
      await page.addInitScript(n=>Object.defineProperty(navigator,'hardwareConcurrency',{value:n+1}),workers);
      await page.route('**/sample.json',route=>route.fulfill({body:input,contentType:'application/json'}));
      await page.goto(url);
      let peak=0;
      // Tổng RSS của các tiến trình Chromium trên Linux, có thể đếm trùng vùng chia sẻ.
      const sample=async()=>{
        const {processInfo}=await cdp.send('SystemInfo.getProcessInfo');
        const rss=await Promise.all(processInfo.map(async({id})=>{
          const status=await readFile('/proc/'+id+'/status','utf8').catch(()=>'');
          return Number(status.match(/VmRSS:\s+(\d+)/)?.[1]??0);
        }));
        peak=Math.max(peak,rss.reduce((a,b)=>a+b,0));
      };
      const timer=setInterval(()=>sample().catch(()=>{}),500);
      let result;
      try{result=await page.evaluate(()=>window.measure());await sample();}
      finally{clearInterval(timer);}
      console.log(JSON.stringify({workers,peakRSSMiB:peak?Math.round(peak/1024):null,...result}));
      revision??=result.revision;
      if(result.revision!==revision||result.failed.length)throw Error('Kết quả khác hoặc có mã lỗi');
    }finally{await browser.close();}
  }
}finally{
  await server?.close();
  await rm(temp,{recursive:true,force:true});
}
