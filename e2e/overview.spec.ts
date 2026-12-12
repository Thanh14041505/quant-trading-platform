import {test as base,expect,type Page} from '@playwright/test';

const test=base.extend<{guard:void}>({
  guard:[async ({page,baseURL},use)=>{
    const errors:string[]=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.origin!==baseURL)return route.abort();
      if(url.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{error:'offline'}});
      return route.continue();
    });
    await page.clock.setFixedTime(new Date('2026-12-11T16:30:00+07:00'));
    await page.addInitScript(()=>localStorage.setItem('tplus.settings',JSON.stringify({
      watchlist:'FPT, SSI, VCB, TCB, VNM, HPG, GAS, VIC',bars:400,
    })));
    await use();
    expect(errors).toEqual([]);
  },{auto:true}],
});

async function noOverflow(page:Page){
  const sizes=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
  expect(sizes[0]).toBeLessThanOrEqual(sizes[1]);
}

async function demo(page:Page) {
  await page.goto('/');
  await page.getByRole('button',{name:'Thử Demo'}).click();
  await expect(page.locator('.ov-storage summary')).toContainText('8/8');
  await expect(page.locator('.notice.demo')).toBeVisible();
}

test('fresh overview defers workers and unopened routes, settings and links still work',async({page})=>{
  const requests:string[]=[];
  page.on('request',req=>requests.push(req.url()));
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Bắt đầu phiên phân tích'})).toBeVisible();
  await expect(page.locator('.ov-quote')).toHaveCount(0);
  await noOverflow(page);
  expect(requests.filter(url=>/\/(analysis\.worker|StockStudy|StudyPanel|ScanWorkspace|Desk|Recommend|StrategyLab|HoldWorkspace)-/.test(url))).toEqual([]);
  await page.getByRole('button',{name:'Chỉnh danh sách'}).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goto('/#strategy-lab');
  await expect(page.locator('.validation')).toBeVisible();
  await page.reload();
  await expect(page.locator('.validation')).toBeVisible();
  await page.goto('/#overview');
  await expect(page.locator('.ov-start')).toBeVisible();
});

test('VNINDEX range, keyboard reading, industry filter and scanner navigation',async({page})=>{
  await demo(page);
  const slider=page.getByRole('slider',{name:'Phiên VNINDEX'});
  await page.getByRole('button',{name:'120 phiên'}).click();
  await expect(slider).toHaveAttribute('aria-valuemax','120');
  await slider.press('Home');
  await expect(slider).toHaveAttribute('aria-valuenow','1');
  await slider.press('ArrowRight');
  await expect(slider).toHaveAttribute('aria-valuenow','2');
  await slider.press('End');
  await expect(page.locator('.ov-quote time')).toHaveText('11/12/2026');
  await page.getByRole('button',{name:'20 phiên',exact:true}).click();
  await expect(slider).toHaveAttribute('aria-valuemax','20');
  await page.locator('.ov-sectors button').filter({hasText:'Ngân hàng'}).click();
  await expect(page.locator('button.ov-row')).toHaveCount(2);
  await page.getByRole('button',{name:/Bỏ lọc/}).click();
  await page.getByLabel('Xếp bảng giá').selectOption('cold');
  const moves=await page.locator('button.ov-row b').allTextContents();
  const values=moves.map(parseFloat);
  expect(values).toEqual([...values].sort((a,b)=>a-b));
  await noOverflow(page);
  await page.getByRole('link',{name:'Tới Scanner'}).click();
  await expect(page.locator('.scan-workspace')).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel('Xếp bảng giá')).toHaveValue('cold');
  await page.getByRole('link',{name:'Dòng tiền',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Độ bền dòng tiền',exact:true})).toBeVisible();
});

test('open a stock, measure, change frame, expand and return to filtered list',async({page},info)=>{
  await demo(page);
  const search=page.getByRole('textbox',{name:'Tìm mã trong rổ'});
  await search.fill('fpt');
  const row=page.locator('button.ov-row');
  await expect(row).toHaveCount(1);
  await row.click();
  await expect(page).toHaveURL(/#stock-FPT$/);
  const chart=page.locator('.price-chart-panel:visible').first();
  const svg=chart.locator('svg.price-chart');
  await expect(svg).toBeInViewport();
  await noOverflow(page);
  await expect(chart.locator('.price-chart-vsa-guide')).toBeVisible();
  await chart.getByRole('button',{name:'Chỉ giá và khối lượng'}).click();
  await expect(chart.locator('.price-chart-vsa-guide')).toHaveCount(0);
  if(info.project.name==='mobile'){
    await chart.getByRole('button',{name:'Đo biến động'}).tap();
    await svg.tap({position:{x:50,y:90}});
    await svg.tap({position:{x:165,y:90}});
    await expect(chart.locator('.move-read')).toContainText(/· [1-9]\d* khoảng nến/);
  }else{
    await svg.press('ArrowDown');
    await svg.press('Enter');
    await svg.press('ArrowDown');
    await expect(chart.locator('.move-read')).toContainText('1 khoảng nến');
  }
  await chart.getByRole('button',{name:'Khôi phục các lớp'}).click();
  await expect(chart.locator('.price-chart-vsa-guide')).toBeVisible();
  await expect(chart.locator('.move-read')).toBeVisible();
  await chart.getByRole('button',{name:'Tuần (W)'}).click();
  await expect(chart.locator('.move-read')).toHaveCount(0);
  await expect(svg).toHaveAttribute('aria-label',/FPT W/);
  await chart.getByRole('button',{name:'Mở rộng biểu đồ'}).click();
  await expect(page.getByRole('dialog',{name:'Biểu đồ FPT'})).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button',{name:'Về Tổng quan'}).click();
  await expect(search).toHaveValue('fpt');
  await expect(row).toBeInViewport();
});

test('one missing strategy chunk leaves overview usable',async({page})=>{
  await page.route('**/assets/StudyPanel-*.js',route=>route.abort());
  await page.goto('/#strategy-lab');
  await expect(page.getByRole('alert').filter({hasText:'Không mở được màn hình'})).toBeVisible();
  await page.getByRole('button',{name:'Tổng quan',exact:true}).click();
  await expect(page.locator('.ov-start')).toBeVisible();
});

test('direct routes render independent workspaces and remember the last selection',async({page})=>{
  await page.goto('/#recommend');
  await expect(page.locator('.rc-screen')).toBeVisible();
  for(const [hash,name] of [['desk','desk'],['market-map','map'],['hold','hold'],['institutional','institutional'],['structure','structure'],['backtest','backtest']]){
    await page.goto('/#'+hash);
    const view=page.locator('[data-workspace="'+name+'"]');
    await expect(view).toBeVisible();
    await expect(view).not.toContainText('Đang tải màn hình');
    await expect(view).not.toContainText('Không mở được màn hình');
  }
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem('tplus.ui.screen'))).toBe('"backtest"');
  await page.goto('/?restored');
  await expect(page.locator('[data-workspace="backtest"]')).toBeVisible();
});

test('a legacy snapshot and market response recover through live scan, worker and reload',async({page})=>{
  const {demoSeries}=await import('../src/quant/demo-data');
  const fetchedAt=Date.parse('2026-12-11T16:15:00+07:00');
  const packet=(symbol:string)=>({
    source:'VNDirect',sessionDate:'2026-12-11',fetchedAt,cached:false,
    priceBasis:symbol==='FPT'?undefined:symbol==='VNINDEX'?'INDEX_RAW':'ADJUSTED_OHLC',
    candles:demoSeries(symbol,400,fetchedAt),
  });
  const requested:string[]=[],recovered:string[]=[];
  await page.route(/\/api\/market\?/,route=>{
    const symbols=new URL(route.request().url()).searchParams.get('symbols')!.split(',');
    requested.push(...symbols);
    return route.fulfill({json:{series:Object.fromEntries(symbols.map(s=>[s,packet(s)]))}});
  });
  await page.route(/\/api\/finfo\?.*action=pricehistory/,route=>{
    const code=new URL(route.request().url()).searchParams.get('symbols')!;
    recovered.push(code);
    const data=packet(code).candles.reverse().map(c=>({
      date:new Date(c.time*1000).toISOString().slice(0,10),code,nmVolume:c.volume,
      adOpen:c.open/1000,adHigh:c.high/1000,adLow:c.low/1000,adClose:c.close/1000,
    }));
    return route.fulfill({json:{schema:1,source:'VNDirect Finfo',action:'pricehistory',fetchedAt,currentPage:1,complete:true,data}});
  });
  await page.goto('/#scanner-list');
  const snapshot=page.locator('.snapshot-bar');
  await expect(snapshot).toContainText('Chưa có snapshot');
  await page.evaluate(saved=>new Promise<void>((resolve,reject)=>{
    const db=indexedDB.open('tplus-fundamental-v1',1);
    db.onerror=()=>reject(db.error);
    db.onsuccess=()=>{
      const tx=db.result.transaction('records','readwrite');
      tx.objectStore('records').put(saved,'tplus-scan-snapshot-v2');
      tx.oncomplete=()=>{db.result.close();resolve();};
      tx.onerror=()=>reject(tx.error);
    };
  }),{savedAt:fetchedAt,feeds:{VNINDEX:packet('VNINDEX'),FPT:packet('FPT')}});
  await page.reload();
  await expect(snapshot).toContainText('Snapshot VNDirect cũ');
  await page.getByRole('button',{name:'Quét 8 mã',exact:true}).click();
  const status=page.locator('main .analysis-status').filter({hasText:'Giá đã tải'});
  await expect(status).toContainText('Phân tích xong: 8 · Lỗi phân tích: 0');
  await expect(snapshot).toContainText('Đã lưu trên trình duyệt · 8 mã');
  await expect(page.locator('.error-list')).toHaveCount(0);
  await page.reload();
  await expect(snapshot).toContainText('Đã khôi phục dữ liệu đã lưu');
  await expect(status).toContainText('Phân tích xong: 8 · Lỗi phân tích: 0');
  expect(requested).toHaveLength(9);
  expect(recovered).toEqual(['FPT']);
});
