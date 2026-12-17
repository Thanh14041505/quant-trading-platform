import {expect,test} from '@playwright/test';
import {createServer} from 'vite';

// Vite dev chuyển import React theo thứ tự trong file. Bản build có thể che lỗi khởi tạo sớm.
test('Vite dev mở được Tổng quan khi truy cập trực tiếp và tải lại',async({page})=>{
  const dev=await createServer({server:{host:'127.0.0.1',port:0,open:false},logLevel:'error'});
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  try {
    await dev.listen();
    const url=dev.resolvedUrls!.local[0];
    await page.route('**/api/**',route=>route.fulfill({status:503,json:{error:'offline'}}));
    await page.goto(url);
    for(const reload of [false,true]){
      if(reload)await page.reload();
      await expect.poll(()=>errors[0]??page.locator('.ov-start').isVisible()).toBe(true);
    }
  } finally {
    await dev.close();
  }
});
