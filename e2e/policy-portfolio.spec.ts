import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import type {Feed} from '../src/model';
import type {PolicyArchive,PolicySeriesReport} from '../src/decision/policy-series';

const {feeds:history}=JSON.parse(readFileSync('docs/entry-audit/provider-sample.json','utf8')) as {feeds:Record<string,Feed>};
const session='2026-10-26',clock=Date.parse(session+'T17:00:00+07:00');
// Only the browser's market endpoint is intercepted. The replay uses the actual worker.
const feeds=Object.fromEntries(['ACB','VNINDEX'].map(s=>[s,{...history[s],candles:history[s].candles.slice(-400),
 fetchedAt:clock,frequency:'D1',priceBasis:s==='VNINDEX'?'INDEX_RAW':'ADJUSTED_OHLC',unit:s==='VNINDEX'?'INDEX_POINTS':'VND'}]));
const legacyArchive:PolicyArchive={feeds:{ACB:history.ACB,VNINDEX:history.VNINDEX}};

test('policy portfolio runs on request, can stop and restart, and exports missing price basis explicitly',async({page,baseURL})=>{
 const errors:string[]=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.clock.setFixedTime(clock);
 await page.addInitScript(()=>localStorage.setItem('tplus.settings',JSON.stringify({watchlist:'ACB',bars:400})));
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.origin!==baseURL)return route.abort();
  if(url.pathname==='/api/market')return route.fulfill({json:{series:feeds}});
  if(url.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{error:'offline'}});
  return route.continue();
 });
 const workers:string[]=[];
 page.on('worker',w=>workers.push(w.url()));
 await page.goto('/#recommend');
 await page.getByRole('button',{name:'Quét 1 mã',exact:true}).click();
 await page.getByText('Nghiên cứu và nhật ký quyết định',{exact:true}).click();
 await expect(page.getByRole('heading',{name:/Quyết định cuối T\+ ·/})).toBeVisible();
 const panel=page.locator('.rc-research details').filter({has:page.getByText('Kiểm định chính sách T+ · không phát vé',{exact:true})})
  .filter({has:page.getByRole('button',{name:'Chạy đối chứng',exact:true})});
 // The summary is visible when its own details is closed.
 await page.getByText('Kiểm định chính sách T+ · không phát vé',{exact:true}).click();
 await expect(panel.getByRole('button',{name:'Chạy đối chứng',exact:true})).toBeVisible();
 await panel.getByText('Replay danh mục nhiều phiên',{exact:true}).click();
 expect(workers.filter(url=>url.includes('policy-series.worker'))).toHaveLength(0);
 await panel.getByLabel('Tệp lịch sử JSON').setInputFiles({name:'legacy-export.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(legacyArchive))});
 await panel.getByLabel('Từ phiên').fill('2026-08-03');
 await panel.getByLabel('Đến phiên').fill('2026-10-23');
 await panel.getByLabel('Vốn mô phỏng (VNĐ)').fill('100000000');
 await panel.getByLabel('Mô phỏng NAV hồi cứu bằng giá điều chỉnh').check();
 await panel.getByRole('button',{name:'Chạy replay danh mục'}).click();
 await panel.getByRole('button',{name:'Dừng replay',exact:true}).click();
 await expect(panel.getByText('Đã dừng replay.',{exact:true})).toBeVisible();
 await panel.getByLabel('Từ phiên').fill('2026-10-22');
 await panel.getByRole('button',{name:'Chạy replay danh mục'}).click();
 const result=panel.getByRole('region',{name:'Kết quả replay danh mục'});
 await expect(result).toContainText('2 phiên VNINDEX · 1 mã');
 await expect(result).toContainText('Thiếu xác minh cơ sở giá');
 await expect(result.getByRole('row')).toHaveCount(7);
 const pending=page.waitForEvent('download');
 await result.getByRole('button',{name:'Xuất replay JSON'}).click();
 const download=await pending;
 const report=JSON.parse(readFileSync((await download.path())!,'utf8')) as PolicySeriesReport;
 expect(report.kind).toBe('RECONSTRUCTED_POLICY_PORTFOLIO');
 expect(report.manifest.calendar).toEqual(['2026-10-22','2026-10-23']);
 expect(report.manifest.range.capital).toBe(100e6);
 expect(report.variants.every(v=>v.accounts.length===0)).toBe(true);
 expect(errors).toEqual([]);
});
