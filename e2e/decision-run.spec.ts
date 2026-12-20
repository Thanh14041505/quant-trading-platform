import {test,expect} from '@playwright/test';
test('decision revision remains identical across Scanner, recommendation and Desk',async({page,baseURL})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.origin!==baseURL)return route.abort();
  if(url.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{error:'offline'}});
  return route.continue();
 });
 await page.clock.setFixedTime(new Date('2026-12-11T16:30:00+07:00'));
 await page.addInitScript(()=>localStorage.setItem('tplus.settings',JSON.stringify({watchlist:'FPT, SSI, VCB, TCB, VNM, HPG, GAS, VIC',bars:400})));
 await page.goto('/');
 await page.getByRole('button',{name:'Thử Demo'}).click();
 await expect(page.locator('.ov-storage summary')).toContainText('8/8');
 await page.getByRole('button',{name:/T\+ Scanner/}).click();
 const scanner=page.locator('[data-workspace="scanner"] .buy-audit');
 await expect(scanner).toBeVisible();
 if(!await scanner.evaluate(el=>(el as HTMLDetailsElement).open))await scanner.locator('summary').first().click();
 await expect(scanner.getByRole('button',{name:/8\/8 Đã phân tích/})).toBeVisible();
 const scannerRevision=await scanner.getByText(/^revision [a-f0-9]+$/).innerText();
 const scannerBuy=await scanner.getByRole('button',{name:/^\d+ Có thể mua$/}).innerText();
 const scannerProbe=await scanner.getByRole('button',{name:/^\d+ Thăm dò$/}).innerText();
 await page.getByRole('button',{name:'Khuyến nghị tổng hợp'}).click();
 const heading=page.getByRole('heading',{name:/Quyết định cuối T\+ ·/});
 await expect(heading).toBeVisible();
 const panel=heading.locator('xpath=ancestor::section[1]');
 const line=await panel.getByText(/revision [a-f0-9]+/).innerText();
 expect(line).toContain(scannerRevision);
 await expect(panel.getByText(/8 mã · .*ứng viên/)).toBeVisible();
 await expect(panel.getByText(/8 mã · .*ứng viên/)).toContainText(new RegExp(scannerBuy.match(/\d+/)![0]+' mua · '+scannerProbe.match(/\d+/)![0]+' thăm dò'));
 // Check the persisted record instead of relying on labels alone.
 await page.getByRole('button',{name:'Bàn giao dịch'}).click();
 await page.getByText('Công cụ nghiên cứu / bổ sung').click();
 await page.getByRole('button',{name:'Cơ hội & điều kiện'}).click();
 const desk=page.getByRole('heading',{name:/Quyết định cuối T\+ ·/}).locator('xpath=ancestor::section[1]');
 await expect(desk.getByText(/revision [a-f0-9]+/)).toHaveText(line);
 await expect(page.getByRole('heading',{name:'Nhật ký quyết định cuối (revision)'})).toBeVisible();
 await expect(page.getByText(/Đã lưu quyết định cuối|Đã có revision này/)).toBeVisible();
 const stored=await page.evaluate(async()=>new Promise<number>((resolve,reject)=>{
  const request=indexedDB.open('tplus-decision-runs-v1',1);
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{const db=request.result;const r=db.transaction('runs').objectStore('runs').count();r.onsuccess=()=>{db.close();resolve(r.result);};r.onerror=()=>reject(r.error);};
 }));
 expect(stored).toBe(1);
 expect(errors).toEqual([]);
});
