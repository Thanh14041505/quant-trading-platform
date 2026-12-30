// Hồ sơ Chromium riêng để tác vụ nền không giành khóa hay thao tác trên cửa sổ đang dùng.
import {chromium} from '@playwright/test';
import {spawn} from 'node:child_process';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {mkdir,writeFile,readFile,access} from 'node:fs/promises';
import {setTimeout as sleep} from 'node:timers/promises';
import {due} from '../src/routine/schedule.mjs';

const mode=process.argv[2];
if(!['--setup','--once','--watch','--check'].includes(mode))throw Error('Chọn --setup, --once, --watch hoặc --check.');
const dir=join(homedir(),'.quantlens-desktop'),port=4179,flag=join(dir,'last.txt');
process.umask(0o077);
await access(new URL('../dist/index.html',import.meta.url));
if(mode!=='--check')await mkdir(dir,{recursive:true,mode:0o700});
async function start(){
 const server=spawn(process.execPath,['server/local.mjs','--production','--port',String(port)],{
  cwd:new URL('../',import.meta.url),env:{...process.env,QUANTLENS_LOOPBACK:'1'},stdio:['ignore','pipe','inherit']});
 try{
  await new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(Error('Không khởi động được máy chủ')),30000);
   server.once('error',reject);
   server.once('exit',()=>{clearTimeout(timeout);reject(Error('Cổng bận hoặc máy chủ dừng'));});
   server.stdout.on('data',data=>{if(String(data).includes('QuantLens:')){clearTimeout(timeout);resolve();}});
  });
  return server;
 }catch(e){server.kill();throw e;}
}
async function run(day){
 const server=await start();
 let ctx;
 try{
  ctx=await chromium.launchPersistentContext(mode==='--check'?'':join(dir,'profile'),{
   executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined,headless:mode!=='--setup',
   viewport:{width:1440,height:960},timezoneId:'Asia/Ho_Chi_Minh',locale:'vi-VN'});
  const page=ctx.pages()[0]??await ctx.newPage();
  await page.goto('http://127.0.0.1:'+port+'/#overview');
  const button=name=>page.getByRole('button',{name,exact:true});
  await button('Chốt và kiểm định').waitFor();
  if(mode==='--setup'){
   console.log('Thiết lập rổ, sổ và quy tắc của hồ sơ riêng. Đóng trình duyệt khi xong.');
   await new Promise(resolve=>ctx.once('close',resolve));return;
  }
  if(mode!=='--check'){
   await button('Chốt và kiểm định').click();
   const status=page.getByTestId('close-progress');
   await status.waitFor();
   await button('Chốt và kiểm định').waitFor({timeout:5400000});
   const message=await status.innerText();
   if(!/Đã lưu phiên|Đã có ảnh gốc/.test(message))throw Error('Chưa có dữ liệu chốt hợp lệ. '+message);
   console.log(message);
  }
  await page.getByText('Cảnh báo và chuyển máy',{exact:true}).click();
  await button('Kiểm tra cảnh báo').click();
  const inbox=page.getByTestId('routine-inbox');
  await inbox.waitFor({state:'attached'});
  if(mode==='--check'){console.log('Đã kiểm tra giao diện chạy nền.');return;}
  await page.getByRole('status').filter({hasText:day+' · '}).filter({hasText:'quy tắc ngoài rổ'}).waitFor();
  const notes=await inbox.innerText();
  const [download]=await Promise.all([page.waitForEvent('download',{timeout:120000}),button('Xuất gói desktop').click()]);
  await download.saveAs(join(dir,download.suggestedFilename()));
  await writeFile(join(dir,day+'-canh-bao.txt'),notes||'Không có cảnh báo được ghi nhận.');
  await writeFile(flag,day);
  console.log(day+' · Đã lưu gói và cảnh báo trong '+dir);
 }finally{await ctx?.close().catch(()=>{});server.kill();}
}
if(['--check','--setup'].includes(mode))await run();
else{
 let tried=null;
 do{
  const done=await readFile(flag,'utf8').catch(e=>{if(e.code!=='ENOENT')throw e;return null;});
  const day=due(Date.now(),done);
  if(day&&tried!==day){
   tried=day;
   try{await run(day);}catch(e){if(mode==='--once')throw e;console.error(String(e));}
  }else if(mode==='--once')console.log('Chưa đến phiên hoặc đã chạy hôm nay.');
  if(mode==='--watch')await sleep(60000);
 }while(mode==='--watch');
}
