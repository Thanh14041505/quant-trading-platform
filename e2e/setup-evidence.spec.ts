import {test,expect} from '@playwright/test';

test('recommendation and stock detail preserve the exact setup context in Strategy Lab across reload',async({page,baseURL})=>{
 const errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.origin!==baseURL)return route.abort();
  return url.pathname.startsWith('/api/')?route.fulfill({status:503,json:{error:'offline'}}):route.continue();
 });
 await page.clock.setFixedTime(new Date('2026-12-11T16:30:00+07:00'));
 await page.addInitScript(()=>localStorage.setItem('tplus.settings',JSON.stringify({
  watchlist:'FPT, SSI, VCB, TCB, VNM, HPG, GAS, VIC',bars:400,
 })));
 await page.goto('/');
 await page.getByRole('button',{name:'Thử Demo'}).click();
 await expect(page.locator('.ov-storage summary')).toContainText('8/8');
 await page.getByRole('button',{name:'Khuyến nghị tổng hợp',exact:true}).click();
 await page.getByText('Nghiên cứu và nhật ký quyết định',{exact:true}).click();
 const panel=page.getByRole('heading',{name:/Quyết định cuối T\+ ·/}).locator('xpath=ancestor::section[1]');
 const row=panel.locator('details.buy-audit-result').filter({has:page.locator('a[href*="setup="]')}).first();
 await expect(row).toBeVisible();
 await row.locator('summary').first().click();
 const link=row.getByRole('link',{name:/Bằng chứng setup/});
 const href=await link.getAttribute('href');
 expect(href).toBeTruthy();
 const params=new URLSearchParams(href!.split('?')[1]);
 const symbol=params.get('symbol')!;
 const setup=params.get('setup')!;
 const revision=params.get('revision')!;
 expect(setup.length).toBeGreaterThan(0);
 expect(revision).toMatch(/^[a-f0-9]{16}$/);
 await row.getByRole('button',{name:'Mở mã '+symbol,exact:true}).click();
 const chart=page.getByRole('link',{name:'Bằng chứng setup '+symbol,exact:true});
 await expect(chart).toHaveAttribute('href',href!);
 await chart.click();
 const context=page.locator('[data-evidence-context]');
 await expect(page).toHaveURL(new URL(href!,baseURL).toString());
 await expect(context).toContainText(symbol+' · '+setup);
 await expect(context).toContainText('revision '+revision);
 await page.reload();
 await expect(context).toContainText(symbol+' · '+setup);
 await expect(context).toContainText('revision '+revision);
 expect(errors).toEqual([]);
});
