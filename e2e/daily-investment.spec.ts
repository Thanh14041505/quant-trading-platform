import {expect,test,type Page} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {demoSeries} from '../src/quant/demo-data';

const day='2026-12-11',close=Date.parse(day+'T15:00:00+07:00');
const codes=['FPT','SSI','VCB','TCB','VNM'];

async function prepare(page:Page){
 const errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.clock.setFixedTime(new Date(close));
 await page.addInitScript(watchlist=>localStorage.setItem('tplus.settings',JSON.stringify({watchlist,bars:400})),codes.join(','));
 await page.route('**/api/**',route=>route.fulfill({status:503,json:{error:'offline source'}}));
 return errors;
}

function pricePacket(symbols:string[]){
 return {series:Object.fromEntries(symbols.map(symbol=>[symbol,{
  source:'VNDirect',sessionDate:day,fetchedAt:close,cached:false,candles:demoSeries(symbol,400,close),
  priceBasis:symbol==='VNINDEX'?'INDEX_RAW':'ADJUSTED_OHLC',unit:symbol==='VNINDEX'?'INDEX_POINTS':'VND',
 }]))};
}

test('daily preparation resumes an incomplete market scan and exports the same revision after reload',async({page})=>{
 const errors=await prepare(page),calls:string[][]=[];
 let limited=false;
 await page.route('**/api/market?*',route=>{
  const symbols=new URL(route.request().url()).searchParams.get('symbols')!.split(',');
  calls.push(symbols);
  if(calls.length===2&&!limited){
   limited=true;return route.fulfill({status:429,headers:{'Retry-After':'2'},json:{error:'Market rate limit'}});
  }
  return route.fulfill({json:pricePacket(symbols)});
 });
 await page.setViewportSize({width:390,height:840});
 await page.goto('/#overview');
 const control=page.getByRole('region',{name:'Chuẩn bị phiên đầu tư'});
 await expect(control).toBeVisible();
 expect(calls).toEqual([]);
 await control.getByRole('button',{name:'Chuẩn bị cuối phiên'}).click();
 await expect(control).toContainText('Market rate limit');
 const retry=control.getByRole('button',{name:'Tiếp tục mã còn thiếu'});
 await expect(retry).toBeDisabled();
 await retry.click();
 expect(calls).toEqual([['VNINDEX','FPT','SSI','VCB'],['TCB','VNM'],['TCB','VNM']]);
 const plan=page.getByRole('region',{name:'Kế hoạch đầu tư phiên'});
 await expect(control).toContainText('Đã tải giá 5/5 mã');
 await expect(plan).toBeVisible();
 await expect(plan).not.toContainText('Bản đã lưu');
 await expect(plan.getByText(/Hồ sơ nghiên cứu revision/)).toBeVisible();
 const id=await plan.locator('code').textContent();
 await plan.getByRole('button',{name:'Gom · Hold · Cổ tức'}).click();
 await plan.getByRole('button',{name:'Thu nhập cổ tức'}).click();
 await expect(plan.getByText('Thiếu cổ tức hoặc giá gốc cùng phiên.').first()).toBeVisible();
 const file=page.waitForEvent('download');
 await plan.getByRole('button',{name:'Xuất phiên JSON'}).click();
 const download=await file;
 const exported=JSON.parse(await readFile((await download.path())!,'utf8'));
 expect(exported.decision.id).toBe(id);
 expect(exported.decision.snapshot.cutoffICT).toBe(day+'T15:00:00+07:00');
 expect(exported.horizons.parentRevision).toBe(id);
 expect(new Set(exported.horizons.records.map((r:{horizon:string})=>r.horizon)).size).toBe(4);
 await page.reload();
 await expect(plan.locator('code')).toHaveText(id!);
 await expect(plan).not.toContainText('Bản đã lưu');
 await expect(plan.getByRole('button',{name:'Thu nhập cổ tức'})).toHaveAttribute('aria-pressed','true');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(errors).toEqual([]);
});

test('daily optional sources stop on auth failure and retry dividends without rerunning the scan',async({page})=>{
 const errors=await prepare(page);
 let market=0,financial=0,dividends=0;
 await page.route('**/api/market?*',route=>{
  market++;
  return route.fulfill({json:pricePacket(new URL(route.request().url()).searchParams.get('symbols')!.split(','))});
 });
 await page.route('**/api/finfo?*',route=>{
  const action=new URL(route.request().url()).searchParams.get('action');
  if(action==='fundamentals'){
   financial++;return route.fulfill({status:401,json:{error:'Unauthenticated'}});
  }
  if(action==='dividends'){
   dividends++;
   if(dividends===1)return route.fulfill({status:429,headers:{'Retry-After':'0'},json:{error:'Cooldown'}});
  }
  return route.fulfill({json:{schema:1,currentPage:1,totalElements:0,complete:true,data:[],fetchedAt:close,expiresAt:close+60000}});
 });
 await page.goto('/#overview');
 await page.getByRole('button',{name:'Chuẩn bị cuối phiên'}).click();
 const plan=page.getByRole('region',{name:'Kế hoạch đầu tư phiên'});
 await expect(plan.getByText(/Hồ sơ nghiên cứu revision/)).toBeVisible();
 const id=await plan.locator('code').textContent();
 // Sau khi phân tích, Tổng quan tự tải cơ bản một lần. Lịch quyền vẫn chỉ tải khi yêu cầu.
 await expect(page.getByText(/Giữ dữ liệu đã lưu · Nguồn từ chối xác thực/)).toBeVisible();
 expect([financial,dividends]).toEqual([1,0]);
 await page.getByText('Bổ sung cơ bản, cổ tức và giao dịch',{exact:true}).click();
 await page.getByLabel('Mã cần bổ sung').fill('FPT');
 await page.getByRole('button',{name:'Tải dữ liệu cơ bản',exact:true}).click();
 await expect(page.getByRole('region',{name:'Dữ liệu cơ bản'})).toContainText('Nguồn từ chối xác thực');
 expect(financial).toBe(2);
 await page.getByRole('button',{name:'Tải lịch cổ tức',exact:true}).click();
 await expect(page.getByRole('region',{name:'Lịch cổ tức'})).toContainText('Đã tải · 1/1');
 expect(dividends).toBe(2);
 expect(market).toBe(2);
 await expect(plan.locator('code')).toHaveText(id!);
 expect(errors).toEqual([]);
});

test('Chạy cuối ngày thêm mã đang giữ vào đúng phiên, giữ nguyên danh sách đã lưu',async({page})=>{
 const errors=await prepare(page);
 await page.addInitScript(()=>localStorage.setItem('tplus-ledger-v1-live','2026-12-01,ACB,MUA,100,22000'));
 const loaded:string[]=[];
 await page.route('**/api/market?*',route=>{
  const request=new URL(route.request().url()).searchParams.get('symbols')!.split(',');
  loaded.push(...request);
  return route.fulfill({json:pricePacket(request)});
 });
 await page.goto('/#overview');
 const control=page.getByRole('region',{name:'Chuẩn bị phiên đầu tư'});
 await control.getByRole('button',{name:'Chốt phiên',exact:true}).click();
 await expect(control).toContainText('Đã tải giá 6/6 mã');
 await expect(control).toContainText(/Đã cập nhật backtest theo trạng thái/,{timeout:35000});
 await expect(control.getByLabel('Độ mới theo nguồn')).toContainText('Giá');
 await expect(control.getByRole('button',{name:'Tải phần thiếu · Giá'})).toBeDisabled();
 expect(loaded.sort()).toEqual([...codes,'VNINDEX','ACB'].sort());
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('tplus.settings')!).watchlist)).not.toContain('ACB');
 expect(errors).toEqual([]);
});

test('Mở sáng hôm sau dùng lịch mới, giá phiên trước và cùng hồ sơ tích sản trên hai màn hình',async({page})=>{
 const errors=await prepare(page);
 const stamp=Date.parse('2026-12-12T09:00:00+07:00');
 await page.clock.setFixedTime(new Date(stamp));
 await page.route('**/api/market?*',route=>route.fulfill({json:pricePacket(new URL(route.request().url()).searchParams.get('symbols')!.split(','))}));
 await page.goto('/#overview');
 const price=pricePacket(['VCB']).series.VCB.candles.at(-1)!.close;
 await page.evaluate(async({price,day,stamp})=>{
   const symbol='VCB',quote={date:day,unit:'VND',basis:'UNADJUSTED_CLOSE',price};
   const fiscalDate='2026-09-30';
   const bundle={symbol,schema:1,statementForm:'BANK',fiscalDate,quote,fetchedAt:stamp,
     ratios:{pb:{date:day,value:1},bvps:{date:day,value:price},roe:{date:fiscalDate,value:.18},roa:{date:fiscalDate,value:.015}},
     fiscalDetails:{date:fiscalDate,values:{profitGrowth:.2,nim:.04,llr:1,npl:.01}},
     referenceStats:{pb:{asOf:day,current:1,ready:true,years:3,median:1.4,percentile:30,n:750}}};
   const packet={asOf:'2026-12-12',stamp,quote,rows:[{code:symbol,type:'DIVIDEND',group:'investorRight',locale:'VN',
     dividend:price*.117,disclosureDate:'2026-08-05',effectiveDate:'2026-08-15'}]};
   await new Promise<void>((resolve,reject)=>{
     const req=indexedDB.open('tplus-fundamental-v1',1);
     req.onupgradeneeded=()=>req.result.createObjectStore('records');
     req.onerror=()=>reject(req.error);
     req.onsuccess=()=>{
       const tx=req.result.transaction('records','readwrite');
       tx.objectStore('records').put(bundle,'company:'+symbol);
       tx.objectStore('records').put(packet,'income:'+symbol);
       tx.oncomplete=()=>{req.result.close();resolve();};
       tx.onerror=()=>reject(tx.error);
     };
   });
 },{price,day,stamp});
 await page.getByRole('button',{name:'Chuẩn bị cuối phiên'}).click();
 await expect(page.getByLabel('Độ mới theo nguồn')).toContainText('1/5 mã đã kiểm tra lịch');
 const brief=page.getByRole('region',{name:'Tóm tắt cuối phiên'});
 await brief.getByRole('searchbox').fill('VCB');
 await expect(brief).toContainText('kiểm tra cổ tức đặc biệt');
 await expect(brief).toContainText('11.7%');
 await brief.screenshot({path:test.info().outputPath("tom-tat-1440.png")});
 await expect(page.getByText(/Giữ dữ liệu đã lưu · .*offline source/)).toBeVisible();
 await expect(page.getByRole('region',{name:'kế hoạch dài hạn'})).toContainText('Rà soát cổ tức');
 await page.setViewportSize({width:390,height:844});
 await brief.screenshot({path:test.info().outputPath("tom-tat-390.png")});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await brief.getByRole('button',{name:'Mở VCB'}).click();
 await expect(page.getByRole('region',{name:'Hồ sơ mã'})).toContainText('kiểm tra cổ tức đặc biệt');
 await page.goto("/#hold");
 await page.getByRole("tab",{name:"Cổ tức",exact:true}).click();
 await expect(page.locator(".income-panel .yield-board")).toContainText("Đã quét quyền 1/5 mã");
 await expect(page.locator(".income-panel")).toContainText("11.70%");
 expect(errors).toEqual([]);
});
