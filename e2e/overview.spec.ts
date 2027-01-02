import {test as base,expect,type Page} from '@playwright/test';

const test=base.extend<{guard:void;watchlist:string}>({
  watchlist:['FPT, SSI, VCB, TCB, VNM, HPG, GAS, VIC',{option:true}],
  guard:[async ({page,baseURL,watchlist},use)=>{
    const errors:string[]=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.origin!==baseURL)return route.abort();
      if(url.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{error:'offline'}});
      return route.continue();
    });
    await page.clock.setFixedTime(new Date('2026-12-11T16:30:00+07:00'));
    await page.addInitScript(list=>localStorage.setItem('tplus.settings',JSON.stringify({
      watchlist:list,bars:400,
    })),watchlist);
    await use();
    expect(errors).toEqual([]);
  },{auto:true}],
});

async function noOverflow(page:Page){
  const sizes=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
  expect(sizes[0]).toBeLessThanOrEqual(sizes[1]);
}

async function demo(page:Page,all=true) {
  await page.goto('/');
  await page.getByRole('button',{name:'Thử Demo'}).click();
  await expect(page.locator('.ov-storage summary')).toContainText('8/8');
  await expect(page.locator('.notice.demo')).toBeVisible();
  if(all)await page.getByRole('button',{name:'Xem toàn bộ'}).click();
}

test('fresh overview defers workers and unopened routes, settings and links still work',async({page})=>{
  const requests:string[]=[];
  page.on('request',req=>requests.push(req.url()));
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Bắt đầu phiên phân tích'})).toBeVisible();
  await expect(page.locator('.ov-quote')).toHaveCount(0);
  await noOverflow(page);
  expect(requests.filter(url=>/\/(analysis\.worker|StockStudy|StudyPanel|ScannerWidgets|ScanWorkspace|Desk|Recommend|StrategyLab|HoldWorkspace)-/.test(url))).toEqual([]);
  await page.getByRole('button',{name:'Chỉnh danh sách'}).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const dialog=page.getByRole('dialog');
  const watchlist=dialog.getByLabel('Danh sách mã',{exact:true});
  await dialog.getByRole('button',{name:'24 mã mặc định'}).click();
  const added=['L14','THD','HTN','VCP'];
  expect((await watchlist.inputValue()).split(', ')).toEqual(expect.arrayContaining(added));
  await watchlist.fill('ZZTEST, FPT, L14');
  await dialog.getByRole('button',{name:'Bổ sung danh sách rộng 358 mã'}).click();
  const merged=(await watchlist.inputValue()).split(', ');
  expect(merged).toEqual(expect.arrayContaining(['ZZTEST',...added]));
  expect(merged).toHaveLength(359);
  expect(new Set(merged).size).toBe(merged.length);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goto('/#strategy-lab');
  await expect(page.locator('.validation')).toBeVisible();
  await page.reload();
  await expect(page.locator('.validation')).toBeVisible();
  await page.goto('/#overview');
  await expect(page.locator('.ov-start')).toBeVisible();
});

test('Tổng quan mở tóm tắt phiên và cho xem bảng đầy đủ theo tab',async({page})=>{
  await demo(page,false);
  await expect(page.getByRole('region',{name:'Tóm tắt cuối phiên'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Hôm nay làm gì'})).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.ov-watch')).toHaveCount(0);
  await page.getByRole('button',{name:'Thị trường',exact:true}).click();
  await expect(page.locator('.ov-watch')).toBeVisible();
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
  const profile=page.getByRole('region',{name:'Hồ sơ mã'});
  await profile.getByRole('button',{name:'Tổ chức',exact:true}).click();
  await expect(profile).toContainText('Chưa có lịch VNINDEX đã chốt');
  await expect(profile.getByRole('link',{name:'Mở Ngoại & tự doanh'})).toHaveAttribute('href','#institutional');
  await expect(chart).toHaveCount(0);
  await profile.getByRole('button',{name:'Giá và vùng mua',exact:true}).click();
  await expect(svg).toHaveAttribute('aria-label',/FPT W/);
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
  await page.route('https://api-finfo.vndirect.com.vn/v4/stock_prices?*',route=>{
    const code=new URL(route.request().url()).searchParams.get('q')!.slice(5);
    recovered.push(code);
    const data=packet(code).candles.reverse().map(c=>({
      date:new Date(c.time*1000).toISOString().slice(0,10),code,nmVolume:c.volume,
      adOpen:c.open/1000,adHigh:c.high/1000,adLow:c.low/1000,adClose:c.close/1000,
    }));
    return route.fulfill({headers:{'access-control-allow-origin':'*'},json:{currentPage:1,totalPages:1,data}});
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

test('combined Hold explains a steel margin peak despite low multiples and missing returns',async({page})=>{
  const {demoSeries}=await import('../src/quant/demo-data');
  const day='2026-12-11',fetchedAt=Date.parse(day+'T16:15:00+07:00');
  const series=(s:string)=>demoSeries(s,400,fetchedAt);
  const price=series('HPG').at(-1)!.close;
  await page.route(/\/api\/market\?/,route=>{
    const ids=new URL(route.request().url()).searchParams.get('symbols')!.split(',');
    return route.fulfill({json:{series:Object.fromEntries(ids.map(s=>[s,{
      source:'VNDirect',sessionDate:day,fetchedAt,cached:false,
      priceBasis:s==='VNINDEX'?'INDEX_RAW':'ADJUSTED_OHLC',candles:series(s)
    }]))}});
  });
  const calls:string[]=[];
  await page.route(/\/api\/finfo\?/,route=>{
    const q=new URL(route.request().url()).searchParams;
    const group=q.get('group')??q.get('action')!;
    const packet=(data:object[])=>route.fulfill({json:{schema:1,complete:true,currentPage:1,data,fetchedAt,expiresAt:fetchedAt+3600000}});
    const ratio=(ratioCode:string,value:number,offset=0)=>({code:'HPG',ratioCode,value,reportDate:new Date(Date.parse(day)-offset*864e5).toISOString().slice(0,10)});
    if(group==='industries')return packet([
      {industryLevel:2,industryCode:'1700',vietnameseName:'Tài nguyên',codeList:'HPG'},
      {industryLevel:4,industryCode:'1757',vietnameseName:'Thép',codeList:'HPG'}
    ]);
    if(q.get('action')==='fundamentals')calls.push(group);
    if(group==='daily')return packet([ratio('PRICE_TO_EARNINGS',5),ratio('PRICE_TO_BOOK',1),ratio('BVPS_CR',price)]);
    if(group==='quarter')return packet([ratio('DEBT_TO_EQUITY_AQ',.5,72),ratio('NET_PROFIT_TR_GRYOY',.2,72),
      ratio('OPERATING_EBITDA_TR_GRYOY',.3,72),...[.12,.05,.07,.06,.08].flatMap((v,i)=>[
        ratio('NET_MARGIN_TR',v,72+i*91),ratio('EPS_TR',price/5,72+i*91)])]);
    if(group==='quote')return packet([{date:day,code:'HPG',close:price/1000}]);
    if(group==='pb')return packet(Array.from({length:1095},(_,i)=>ratio('PRICE_TO_BOOK',i%5===0?.9:1.4,i+1)));
    return packet([]);
  });
  // Đi thẳng tới workspace cần kiểm tra, không tải thêm bảng Scanner trước khi đổi tab.
  await page.goto('/#recommend');
  await page.getByRole('button',{name:'Quét 8 mã',exact:true}).click();
  await expect(page.locator('main .analysis-status').filter({hasText:'Giá đã tải'})).toContainText('Phân tích xong: 8');
  await page.getByRole('button',{name:/^Hold dài hạn/}).click();
  await page.getByRole('button',{name:/^PTKT \+ cơ bản/}).click();
  await page.getByRole('button',{name:'Đồng bộ cơ bản danh sách đang quét'}).click();
  const board=page.locator('.position-board').filter({visible:true});
  await expect(board).toContainText('Biên gần đỉnh');
  await board.getByRole('textbox').fill('HPG');
  await expect(board.locator('tbody tr')).toHaveCount(1);
  await expect(board).toContainText('Thép');
  await expect(board).toContainText('ROE N/A');
  await expect(board).toContainText('P25 3 năm');
  await expect(board.locator('.position-price')).toHaveCount(0);
  expect(calls).toEqual(['daily','quarter','pb']);
  await noOverflow(page);
});

test('Hold resumes old PE/PB snapshots, displays history and reloads the completed list without a network request',async({page})=>{
  const symbols=['FPT','GEX','FTS','HCM','TCB','SSI','ACB','MBB','MWG','VCB','VNM','HPG'];
  const day='2026-12-11',calls:string[][]=[];
  await page.route(/\/api\/finfo\?/,route=>{
    const q=new URL(route.request().url()).searchParams,action=q.get('action');
    if(action==='ratios')calls.push(['legacy']);
    if(action!=='valuation')return route.fulfill({status:503,json:{error:'offline'}});
    const batch=q.get('symbols')!.split(',');
    calls.push(batch);
    const dates=Array.from({length:1095},(_,i)=>new Date(Date.parse(day)-i*864e5).toISOString().slice(0,10));
    const data=batch.flatMap(code=>['PRICE_TO_EARNINGS','PRICE_TO_BOOK'].map(ratioCode=>({
      code,ratioCode,dates,values:dates.map(()=>ratioCode==='PRICE_TO_BOOK'?1.6:14)
    })));
    return route.fulfill({json:{schema:1,data,complete:true,currentPage:1,totalPages:1,
      totalElements:dates.length*data.length,fetchedAt:Date.parse(day+'T15:00:00+07:00')}});
  });
  await page.goto('/');
  await page.evaluate(async({symbols,day})=>{
    localStorage.setItem('hold.watchlist',symbols.join(', '));
    const db=await new Promise<IDBDatabase>((resolve,reject)=>{
      const request=indexedDB.open('tplus-fundamental-v1',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('records');
      request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
    });
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction('records','readwrite');
      tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);
      for(const symbol of symbols){
        const history=symbol==='HPG'?Object.fromEntries(['pe','pb'].map(k=>[k,{
          from:'2016-12-11',asOf:day,truncated:false,completion:'source-end',
          rows:[{code:symbol,reportDate:day,ratioCode:k==='pe'?'PRICE_TO_EARNINGS':'PRICE_TO_BOOK',value:1}]
        }])):undefined;
        tx.objectStore('records').put({symbol,history,asOf:day,fetchedAt:Date.now(),warnings:[],
          ratios:{pe:{date:day,value:10},pb:{date:day,value:1}}},'company:'+symbol);
      }
    });
    db.close();
  },{symbols,day});
  await page.goto('/#hold');
  const button=page.getByRole('button',{name:'Tải lịch sử P/E, P/B cả danh sách'});
  const progress=page.locator('.hl-history-progress');
  await button.click();
  await expect(progress).toContainText('Đã kiểm tra · 12/12 mã');
  await expect(progress).toContainText('Dùng lại 1 · Tải mới 11');
  await expect(page.locator('.hl-history-overview')).toContainText('14,00× median');
  expect(calls.flat().sort()).toEqual(symbols.filter(s=>s!=='HPG').sort());
  expect(calls).toHaveLength(2);
  await noOverflow(page);
  await page.reload();
  await button.click();
  await expect(progress).toContainText('Dùng lại 12 · Tải mới 0');
  await expect(progress).toContainText('0 lượt gọi');
  await expect(page.locator('.hl-history-overview')).toContainText('14,00× median');
  expect(calls).toHaveLength(2);
});

test('pattern advice shows signed returns from confirmation and shares effort context with Scanner',async({page})=>{
  const requests:string[]=[];
  page.on('request',r=>{if(/api\/(market|corporate-disclosures)/.test(r.url()))requests.push(r.url());});
  const {demoSeries}=await import('../src/quant/demo-data');
  const day='2026-12-11',fetchedAt=Date.parse(day+'T16:15:00+07:00');
  await page.route(/\/api\/market\?/,route=>{
    const ids=new URL(route.request().url()).searchParams.get('symbols')!.split(',');
    return route.fulfill({json:{series:Object.fromEntries(ids.map(s=>{
      const candles=demoSeries(s,400,fetchedAt);
      if(s==='FPT'||s==='HPG'){
        const base=candles.at(-32)!.close,sign=s==='FPT'?1:-1;
        candles.slice(-31).forEach((c,i)=>{
          const price=Math.round(base*(1+sign*(i===29?.04:i===30?.05:0)));
          Object.assign(c,{open:price,close:price,high:price+100,low:price-100,volume:i===29?12000000:5000000});
        });
      }
      return [s,{source:'VNDirect',sessionDate:day,fetchedAt,cached:false,
        priceBasis:s==='VNINDEX'?'INDEX_RAW':'ADJUSTED_OHLC',candles}];
    }))}});
  });
  await page.goto('/#scanner-list');
  await page.getByRole('button',{name:'Quét 8 mã',exact:true}).click();
  await expect(page.locator('main .analysis-status').filter({hasText:'Giá đã tải'})).toContainText('Phân tích xong: 8');
  await page.goto('/#recommend');
  const board=page.locator('.pattern-board');
  await expect(board).toBeVisible();
  await expect(page.getByText('Ít tin và cầu mới',{exact:true})).toHaveCount(0);
  const row=board.locator('.pattern-row').filter({hasText:'FPT'});
  await expect(row).toContainText('1 phiên trước');
  await expect(row).toContainText('Nền giá phá lên');
  await expect(row.locator('.pattern-event').first().locator('span')).toContainText('+0.96%');
  await expect(board.locator('.pattern-row').filter({hasText:'HPG'})).toContainText('-1.04%');
  await row.locator('.pattern-event .technical-evidence summary').first().click();
  await expect(row).toContainText('Ichimoku');
  await expect(row).toContainText('BB20');
  await expect(row).toContainText('MA20');
  await expect(page.getByText('Sự kiện doanh nghiệp và phản ứng giá',{exact:true})).toHaveCount(0);
  await row.locator('.effort-read summary').click();
  await expect(row).toContainText('20P');
  await noOverflow(page);
  await page.goto('/#scanner-confluence');
  const count=requests.length;
  await expect(page.getByRole('button',{name:'Giá–volume theo bối cảnh'})).toHaveCount(0);
  const link=page.getByRole('button',{name:'Xem giá và khối lượng FPT'});
  await link.click();
  const panel=page.locator('.pv-board');
  await expect(panel.getByLabel('Tìm mã')).toHaveValue('FPT');
  await expect(panel.locator('.pv-row')).toHaveCount(1);
  await expect(panel.locator('.pv-matrix>div')).toHaveCount(4);
  await expect(panel).toContainText('252P');
  await panel.getByLabel('Phiên đã chốt').selectOption('5');
  await expect(panel.locator('.pv-row')).toHaveCount(5);
  await panel.locator('.pv-tools summary').first().click();
  await expect(panel.getByLabel('Hợp lưu phiên mới nhất')).toBeDisabled();
  await panel.getByLabel('Giá × volume').selectOption('UP_HIGH');
  await expect(panel.locator('.pv-row')).toHaveCount(1);
  await expect(panel.locator('.pv-row')).toContainText('2026-12-10');
  await panel.locator('.pv-row summary').click();
  await expect(panel.locator('.pv-notes')).toContainText('Tiến triển');
  await panel.getByLabel('Theo dõi FPT').check();
  await expect(panel.getByRole('button',{name:'Theo dõi 1/20 mã'})).toBeEnabled();
  await noOverflow(page);
  await panel.getByRole('button',{name:'Xóa bộ lọc'}).click();
  await expect(panel.locator('.pv-row')).toHaveCount(8);
  await page.goto('/#structure');
  const structure=page.locator('.structure-screen:visible');
  await expect(structure.locator('.st-context')).toBeVisible();
  await expect(structure.locator('.st-context')).toContainText('63 phiên');
  await structure.getByLabel('Thẻ tín hiệu').selectOption({label:await structure.getByLabel('Thẻ tín hiệu').locator('option').filter({hasText:'Nỗ lực ·'}).first().innerText()});
  await expect(structure.locator('.st-count')).toContainText('mã khớp');
  await noOverflow(page);
  expect(requests).toHaveLength(count);
  expect(requests.some(url=>url.includes('corporate-disclosures'))).toBe(false);
});

test('dividend calendar batches a watchlist on demand, separates rights and filters without refetching',async({page})=>{
  const fetchedAt=Date.parse('2026-12-11T16:15:00+07:00');
  const calls:string[]=[];
  await page.route(/\/api\/finfo\?/,route=>{
    const action=new URL(route.request().url()).searchParams.get('action')!;
    const cash=(year:number)=>({code:'FPT',group:'investorRight',type:'DIVIDEND',locale:'VN',
      effectiveDate:year+'-06-03',disclosureDate:year+'-05-22',dividend:3000});
    const data=action==='dividends'?[...[2023,2024,2025,2026].map(cash),
      {...cash(2026),effectiveDate:'2026-12-17',actualDate:'2027-01-12',dividend:1000},
      {...cash(2026),code:'HPG',type:'STOCKDIV',ratio:10}]:
      action==='quote'?[{code:'FPT',date:'2026-12-11',close:50}]:[];
    if(action==='dividends'||action==='quote')calls.push(action);
    return route.fulfill({json:{schema:1,data,currentPage:1,totalElements:data.length,
      complete:true,fetchedAt,expiresAt:fetchedAt+3600000}});
  });
  await page.goto('/#hold');
  await page.getByRole('tab',{name:'Cổ tức',exact:true}).click();
  const panel=page.locator('.income-panel');
  expect(calls).toEqual([]);
  await expect(panel.locator('.yield-board')).toContainText('Cấu trúc giá + cổ tức');
  await panel.getByRole('button',{name:'Quét cổ tức'}).click();
  await expect(panel).toContainText('6.00%');
  await expect(panel).toContainText('còn 6 ngày');
  await expect(panel).toContainText('trả 12/01/2027');
  await panel.getByLabel('Đều 3 năm',{exact:true}).check();
  await panel.getByLabel('Tỷ suất tối thiểu (%)').fill('5');
  await expect(panel.locator('article')).toHaveCount(1);
  await panel.locator('article summary').filter({hasText:'Kế hoạch thu nhập'}).click();
  await expect(panel.locator('article')).toContainText('Cắt 50%');
  await expect(panel.locator('article')).toContainText('5,7');
  await panel.getByLabel('Thuế cổ tức %').fill('0');
  await expect(panel.locator('article')).toContainText('6%');
  await panel.locator('article summary').filter({hasText:'sự kiện'}).click();
  await expect(panel.locator('article')).toContainText('03/06/2023');
  await noOverflow(page);
  await panel.getByLabel('Đều 3 năm',{exact:true}).uncheck();
  await panel.getByLabel('Tỷ suất tối thiểu (%)').fill('');
  await panel.getByRole('combobox',{name:'Lịch quyền',exact:true}).selectOption('stock');
  await expect(panel.locator('article')).toHaveCount(1);
  await expect(panel.locator('article')).toContainText('HPG');
  expect(calls).toEqual(['dividends','quote']);
});

test('two tabs append one immutable forward observation for a symbol and session',async({page,context})=>{
  // Compile the actual storage adapter against Chromium IndexedDB on the preview origin.
  const {build}=await import('esbuild');
  const script=await build({entryPoints:['src/desk/storage.ts'],format:'iife',globalName:'storageAdapter',bundle:true,write:false});
  const second=await context.newPage();
  for(const tab of [page,second]){
    await tab.goto('/robots.txt');
    await tab.addScriptTag({content:script.outputFiles[0].text});
  }
  const insert=(tab:Page,score:number)=>tab.evaluate(score=>{
    const adapter=(window as any).storageAdapter;
    return adapter.appendRecords('forward-concurrency-test',[{id:'session/AAA',observedAt:1,score}]);
  },score);
  const counts=await Promise.all([insert(page,55),insert(second,83)]);
  expect(counts[0]+counts[1]).toBe(1);
  expect(await insert(page,99)).toBe(0);
  const rows=await second.evaluate(()=>(window as any).storageAdapter.loadRecords('forward-concurrency-test'));
  expect(rows).toEqual([{id:'session/AAA',observedAt:1,score:counts[0]===1?55:83}]);
  await second.close();
});

test('recommendation cards label price, score and scenarios with no demo forward entries',async({page})=>{
  await demo(page);
  await page.goto('/#recommend');
  await page.getByRole('button',{name:/^Đảo chiều từ đáy/}).click();
  const card=page.locator('.rc-card:visible').first();
  await expect(card.locator('[data-kind="price"]')).toContainText('Quan sát');
  await expect(card.locator('[data-kind="score"]').first()).toContainText('Suy ra');
  await expect(card.locator('[data-kind="levels"]').first()).toContainText('Giả thuyết');
  await expect(card).toContainText('Mức đạt tiêu chí');
  await expect(card).not.toContainText(/tin cậy/i);
  const toggle=card.locator('.qr-expand');
  await toggle.press('Enter');
  await expect(card.locator('.rc-detail')).toBeVisible();
  await toggle.press('Enter');
  await expect(card.locator('.rc-detail')).toHaveCount(0);
  const nav=page.getByRole('group',{name:'Chuyên mục khuyến nghị'});
  await nav.getByText('Hold dài hạn').click();
  const hold=page.locator('[aria-label="Cơ sở đánh giá Hold"]');
  await expect(hold).toHaveCSS('position','static');
  await expect(nav).toHaveCSS('position','sticky');
  await nav.getByText('Phân kỳ').click();
  await page.getByLabel('Tìm mã phân kỳ').fill('XYZ');
  await expect(page.locator('.early-div-coverage').first()).toContainText('0 mã có tín hiệu');
  await nav.getByText('Dẫn đầu 5/10/20').click();
  const leaders=page.locator('.relative-leaders');
  await expect(leaders.locator('.relative-leaders-table tbody tr')).toHaveCount(5);
  await leaders.getByRole('button',{name:'Sau ›'}).click();
  await expect(leaders.locator('.ql-page')).toContainText('6–8');
  await nav.getByText('Wyckoff').click();
  const allPhases=page.locator('[aria-label="Nhóm theo dõi Wyckoff"]').getByRole('button',{name:/^Mọi pha/});
  await allPhases.click();
  await expect(allPhases).toHaveAttribute('aria-pressed','true');
  await nav.getByText('Dòng tiền ngành').click();
  await expect(page.locator('.sw-board')).toBeVisible();
  await expect(page.getByText(/Sổ forward ·/)).toHaveCount(0);
  await noOverflow(page);
});

test('RVOL20 filters, heatmap and all seven workspace links retain overview state',async({page})=>{
  await demo(page);
  const sort=page.getByLabel('Xếp bảng giá');
  await expect(page.locator('.ov-label')).toContainText('KL (triệu)');
  await sort.selectOption('volume');
  await expect(page.locator('.ov-label')).toContainText('RVOL20');
  await expect(page.locator('.ov-ratio')).toHaveCount(8);
  await page.getByRole('button',{name:/Bùng nổ ≥/}).click();
  await expect(page.locator('.ov-watch')).toContainText('Không có mã phù hợp');
  await page.getByRole('group',{name:'Lọc RVOL20'}).getByText('Tất cả').click();
  await page.getByLabel('Tìm mã trong rổ').fill('vc');
  await expect(page.locator('button.ov-row')).toHaveCount(1);
  await expect(page.locator('.ov-tiles button')).toHaveCount(8);
  const tile=page.locator('.ov-tiles button').first();
  const earlier=await tile.locator('b').textContent();
  await page.getByRole('group',{name:'Biến động trên bản đồ'}).getByText('20 phiên').click();
  await expect(tile.locator('b')).not.toHaveText(earlier!);
  await noOverflow(page);
  await tile.click();
  await expect(page).toHaveURL(/#stock-/);
  await page.goBack();
  await expect(page.locator('.ov-strip')).toContainText('Sức mạnh · 8 mã');
  await expect(page.locator('.ov-insights')).toContainText('Demo không dùng báo cáo');
  for(const [hash,name] of [['scanner-list','scanner'],['recommend','recommend'],['structure','structure'],
      ['money-flow','flow'],['market-map','map'],['institutional','institutional'],['hold','hold']]){
    await page.locator('.overview a[href="#'+hash+'"]').last().click();
    const slot=page.locator('[data-workspace="'+name+'"]');
    await expect(slot).toBeVisible();
    await expect(slot).not.toContainText('Đang tải màn hình');
    await expect(slot).not.toContainText('Không mở được màn hình');
    await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBe(0);
    await page.goBack();
    await expect(sort).toHaveValue('volume');
    await expect(page.locator('button.ov-row strong')).toHaveText('VCB');
  }
  await sort.selectOption('cold');
  await expect(page.locator('.ov-label')).toContainText('KL (triệu)');
});

test('overview combines local Hold and partial participant records with a closed scan',async({page})=>{
  const {demoSeries}=await import('../src/quant/demo-data');
  const fetchedAt=Date.parse('2026-12-11T16:15:00+07:00');
  const date='2026-12-11';
  await page.route(/\/api\/market\?/,route=>{
    const symbols=new URL(route.request().url()).searchParams.get('symbols')!.split(',');
    const series=Object.fromEntries(symbols.map(symbol=>{
      const candles=demoSeries(symbol,400,fetchedAt);
      if(symbol==='VCB')candles.at(-1)!.volume*=3;
      if(symbol==='TCB')candles.at(-1)!.volume/=2;
      return [symbol,{source:'VNDirect',sessionDate:date,fetchedAt,cached:false,
        priceBasis:symbol==='VNINDEX'?'INDEX_RAW':'ADJUSTED_OHLC',candles}];
    }));
    return route.fulfill({json:{series}});
  });
  await page.goto('/');
  await page.evaluate(({date,fetchedAt})=>new Promise<void>((resolve,reject)=>{
    const db=indexedDB.open('tplus-fundamental-v1',1);
    db.onupgradeneeded=()=>db.result.createObjectStore('records');
    db.onerror=()=>reject(db.error);
    db.onsuccess=()=>{
      const tx=db.result.transaction('records','readwrite');
      const store=tx.objectStore('records');
      store.put({symbol:'VCB',fetchedAt,ratios:{pe:{date,value:12.5}}},'company:VCB');
      store.put({rows:[{symbol:'VCB',date,f:2e9,p:-1e9}]},'institutional-participants-v2');
      tx.oncomplete=()=>{db.result.close();resolve();};
      tx.onerror=()=>reject(tx.error);
    };
  }),{date,fetchedAt});
  await page.reload();
  await page.getByRole('button',{name:'Quét 8 mã',exact:true}).click();
  await expect(page.locator('.ov-storage summary')).toContainText('8/8');
  await page.getByRole('button',{name:'Xem toàn bộ'}).click();
  await page.getByLabel('Xếp bảng giá').selectOption('volume');
  await page.getByRole('button',{name:/Bùng nổ ≥/}).click();
  await expect(page.locator('button.ov-row strong')).toHaveText('VCB');
  await page.getByRole('button',{name:/KL thấp ≤/}).click();
  await expect(page.locator('button.ov-row strong')).toHaveText('TCB');
  await page.locator('.ov-actors').scrollIntoViewIfNeeded();
  await page.getByRole('group',{name:'Kỳ giao dịch ròng'}).getByText('1 phiên',{exact:true}).click();
  await expect(page.locator('.ov-metrics')).toContainText('12.50×');
  await expect(page.locator('.ov-actors')).toContainText('Phần có số +2 tỷ');
  await expect(page.locator('.ov-actors')).toContainText('Phần có số -1 tỷ');
  await page.getByRole('group',{name:'Kỳ giao dịch ròng'}).getByText('5 phiên').click();
  await expect(page.locator('.ov-actors')).toContainText('0 mã đủ 5 phiên');
  await expect(page.locator('.ov-actors .ov-ranks strong')).toHaveCount(0);
  const overview=page.locator('.daily-conclusion');
  const matrix=overview.getByRole('region',{name:'giao dịch tổ chức'});
  await overview.getByRole('button',{name:'1 phiên',exact:true}).click();
  await expect(overview).toContainText('1/8 mã đủ hai bên');
  await matrix.getByRole('button',{name:/Ngoại mua · tự doanh bán/}).click();
  await expect(matrix.locator('tbody tr')).toHaveCount(1);
  await expect(matrix.locator('tbody tr')).toContainText('VCB');
  await expect(matrix.locator('tbody td').nth(1)).toContainText('+2');
  await expect(matrix.locator('tbody td').nth(2)).toContainText('-1');
  await page.getByRole('button',{name:'Ngoại & tự doanh',exact:true}).click();
  const controls=page.getByRole('group',{name:'Cửa sổ giao dịch'});
  await expect(controls.getByText('1 phiên',{exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.participant-dashboard [data-group="FOREIGN_BUY_PROPRIETARY_SELL"] strong').first()).toContainText('1');
  const filter=page.getByLabel('Lọc mã trong nhóm giao dịch');
  await filter.fill('vcb');
  await expect(page.locator('.participant-table tbody tr')).toHaveCount(1);
  await expect(page.locator('.participant-table tbody tr')).toContainText('VCB');
  await expect(page.locator('.participant-scope')).toContainText('8 mã');
  await filter.clear();
  await expect(page.locator('.participant-table tbody tr')).toHaveCount(8);
  await controls.getByText('5 phiên',{exact:true}).click();
  await page.getByRole('button',{name:'Tổng quan',exact:true}).click();
  await expect(overview.getByRole('button',{name:'5 phiên',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(overview).toContainText('0/8 mã đủ hai bên');
  await noOverflow(page);
});

test('sectors follow expanded board and the grouped treemap opens other studies',async({page},info)=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Chỉnh danh sách'}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByLabel('Danh sách mã',{exact:true}).fill('FPT, SSI, VCB, TCB, VNM, HPG, GAS, VIC, MBB, BID, STB, VPB, MWG, PNJ, HDB, ACB, VRE, VHM, CTG, MSN, HSG, NKG, GDA, DGC, VGS, KDH');
  await dialog.getByRole('button',{name:'Lưu cài đặt'}).click();
  await page.getByRole('button',{name:'Thử Demo'}).click();
  await expect(page.locator('.ov-storage summary')).toContainText('26/26');
  await page.getByRole('button',{name:'Xem toàn bộ'}).click();
  const heights=()=>page.locator('.ov-watch,.ov-sectors').evaluateAll(es=>es.map(e=>e.clientHeight));
  const initial=await heights();
  await page.locator('.ov-watch').getByText(/Xem thêm/).click();
  const expanded=await heights();
  expect(expanded[0]).toBeGreaterThan(initial[0]);
  if(info.project.name==='desktop'){
    expect(initial[1]).toBe(initial[0]);
    expect(expanded[1]).toBe(expanded[0]);
  }
  await expect(page.locator('.ov-tiles button')).toHaveCount(26);
  await expect(page.locator('.ov-heat-group')).toHaveCount(9);
  const areas=await page.locator('.ov-tiles button').evaluateAll(es=>es.map(e=>e.clientWidth*e.clientHeight));
  expect(Math.max(...areas)).toBeGreaterThan(Math.min(...areas));
  await page.locator('.ov-heat').getByText('RVOL20',{exact:true}).click();
  await expect(page.locator('.ov-tiles button')).toHaveCount(26);
  const heatFilter=page.getByRole('group',{name:'Thanh khoản bản đồ'});
  await expect(heatFilter.getByRole('checkbox')).toBeChecked();
  await expect(heatFilter.getByRole('spinbutton')).toHaveValue('5');
  await heatFilter.getByRole('spinbutton').fill('999999');
  await expect(page.locator('.ov-tiles button')).toHaveCount(0);
  await page.getByLabel('Xếp bảng giá').selectOption('volume');
  await expect(page.locator('button.ov-row')).toHaveCount(0);
  await heatFilter.getByRole('checkbox').uncheck();
  await expect(page.locator('.ov-tiles button')).toHaveCount(26);
  await expect(page.locator('button.ov-row')).toHaveCount(26);
  const highlights=page.locator('.ov-highlights');
  for(const label of ['Chuỗi tăng / giảm','Co khối lượng','Top giá','Bùng nổ / KL thấp','Tác động VN-Index']){
    const button=highlights.getByRole('button',{name:label});
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed','true');
    await noOverflow(page);
  }
  await expect(highlights).toContainText('Chỉ tính cho phiên thực');
});

test('overview requests missing dated multiples and calculates HOSE impact only on demand',async({page})=>{
  const {demoSeries}=await import('../src/quant/demo-data');
  const date='2026-12-11',prev='2026-12-10',fetchedAt=Date.parse(date+'T16:15:00+07:00');
  let daily=0,caps=0;
  await page.route(/\/api\/market\?/,route=>{
    const codes=new URL(route.request().url()).searchParams.get('symbols')!.split(',');
    return route.fulfill({json:{series:Object.fromEntries(codes.map(code=>[code,{
      source:'VNDirect',sessionDate:date,fetchedAt,cached:false,priceBasis:code==='VNINDEX'?'INDEX_RAW':'ADJUSTED_OHLC',
      candles:demoSeries(code,400,fetchedAt),
    }]))}});
  });
  await page.route(/\/api\/finfo\?/,route=>{
    const q=new URL(route.request().url()).searchParams;
    const packet=(data:unknown[])=>route.fulfill({json:{schema:1,source:'VNDirect Finfo',fetchedAt,expiresAt:fetchedAt+36e5,data,complete:true,rejected:0}});
    if(q.get('group')==='daily'){
      daily++;
      return packet([
        {code:'VCB',reportDate:prev,ratioCode:'PRICE_TO_BOOK',value:1.7},
        {code:'TCB',reportDate:date,ratioCode:'PRICE_TO_EARNINGS',value:10.2},
        {code:'TCB',reportDate:'2026-12-12',ratioCode:'PRICE_TO_BOOK',value:100},
      ]);
    }
    if(q.get('action')==='universe')return packet(['VCB','TCB'].map(code=>({code,floor:'HOSE',type:'STOCK',status:'listed'})));
    if(q.get('metric')==='marketcap'){
      caps++;
      return packet(['VCB','TCB'].map(code=>({code,reportDate:prev,ratioCode:'MARKETCAP',value:1e12})));
    }
    return packet([]);
  });
  await page.goto('/');
  await page.getByRole('button',{name:'Quét 8 mã',exact:true}).click();
  await page.getByRole('button',{name:'Xem toàn bộ'}).click();
  await page.locator('.ov-hold').scrollIntoViewIfNeeded();
  const metrics=page.locator('.ov-metrics');
  await expect(metrics).toContainText('1.70×');
  await expect(metrics).toContainText('10/12/2026');
  await expect(metrics).toContainText('10.20×');
  expect(daily).toBe(1);
  await page.getByRole('button',{name:'Đúng phiên'}).click();
  await expect(metrics).not.toContainText('1.70×');
  await expect(metrics).toContainText('10.20×');
  const card=page.locator('.ov-highlights');
  await card.getByRole('button',{name:'Tác động VN-Index'}).click();
  expect(caps).toBe(0);
  await card.getByRole('button',{name:/Tính theo vốn hóa/}).click();
  await expect(card).toContainText('Vốn hóa 2/2');
  await expect(card).toContainText('Đơn vị điểm ước tính');
  expect(caps).toBe(1);
  await noOverflow(page);
});

test('dashboard and scanner agree on market phase, history and sensitivity are interactive',async({page})=>{
  await demo(page);
  const overview=page.locator('.overview');
  const panel=overview.locator('.mh-read');
  await expect(overview.locator('.ov-ideas')).toContainText('T+ · vài phiên');
  await expect(overview.locator('.ov-ideas')).toContainText('Hold · từ vài tháng');
  await expect(panel).toContainText('Trên MA200');
  const phase=await panel.locator('.mh-cycle em').innerText();
  await panel.getByRole('button',{name:/Phục hồi/}).click();
  await expect(panel.locator('.mh-guide')).toContainText('Chứng khoán');
  await expect(panel.locator('.mh-cycle em')).toHaveText(phase);
  const mood=page.locator('.ov-mood');
  await expect(mood.locator('.mood-factors>div')).toHaveCount(7);
  await mood.getByRole('button',{name:'3 tháng'}).click();
  const slider=mood.getByRole('slider');
  await expect(slider).toHaveAttribute('aria-valuemax','63');
  await slider.press('Home');
  await expect(slider).toHaveAttribute('aria-valuenow','1');
  await slider.press('End');
  await expect(slider).toHaveAttribute('aria-valuenow','63');
  await page.getByLabel('So sánh mã Amihud').fill('SSI, VCB');
  await expect(page.locator('button.impact-row')).toHaveCount(2);
  const threshold=page.getByRole('group',{name:'Thanh khoản Amihud'});
  await expect(threshold.getByRole('checkbox')).toBeChecked();
  await expect(threshold.getByRole('spinbutton')).toHaveValue('5');
  await threshold.getByRole('spinbutton').fill('999999');
  await expect(page.locator('button.impact-row')).toHaveCount(0);
  await expect(page.getByRole('group',{name:'Thanh khoản bản đồ'}).getByRole('spinbutton')).toHaveValue('999999');
  await threshold.getByRole('checkbox').uncheck();
  await expect(page.locator('button.impact-row')).toHaveCount(2);
  await expect(page.locator('button.impact-row').first()).toContainText('Thoát ≈');
  await page.getByRole('button',{name:'Ít nhạy giảm'}).click();
  await panel.locator('.phase-history summary').click();
  await expect(panel.locator('.phase-strip button')).toHaveCount(60);
  await panel.getByLabel('Khoảng xem').selectOption('20');
  await expect(panel.locator('.phase-strip button')).toHaveCount(20);
  await panel.locator('.phase-strip button').first().click();
  await panel.locator('.mh-sectors summary').click();
  await overview.locator('.order-settings summary').click();
  await overview.getByLabel(/Vị thế hiện có/).fill('SSI,1000\nSSI,100');
  await expect(overview.locator('.order-settings [role=alert]')).toBeVisible();
  await overview.getByLabel(/Vị thế hiện có/).fill('SSI,1000');
  await expect(overview.locator('.order-settings summary')).toContainText('1 vị thế');
  await noOverflow(page);
  await page.locator('.ov-pulse a').click();
  await expect(page.locator('.scan-workspace .mh-cycle em')).toHaveText(phase);
  await noOverflow(page);
});

test('research filters and a manual portfolio remain separate from live holdings',async({page})=>{
  await demo(page);
  const flow=page.locator('.overview .flow-panel');
  await expect(flow).toContainText('Ưu tiên nghiên cứu');
  await flow.locator('summary').click();
  await expect(flow).toContainText('20 phiên');
  const cap=page.locator('.overview .cap-panel');
  await cap.locator(':scope > summary').click();
  await cap.getByRole('group',{name:'Kỳ so sánh vốn hóa'}).getByText('10 phiên').click();
  await expect(cap).toContainText('So 10 phiên');
  await cap.getByText('Danh sách VN30 tham chiếu').click();
  await expect(cap).toContainText('TCX');
  await expect(cap).toContainText('BSR');
  await noOverflow(page);
  await page.locator('summary').filter({hasText:'Danh mục · Sổ giao dịch'}).click();
  const ledger=page.getByLabel('Sổ giao dịch danh mục');
  await ledger.fill('2026-01-02,FPT,BAN,1,50000');
  await expect(page.locator('.ov-ideas')).toContainText('Bán vượt');
  await ledger.fill('2026-01-02,FPT,MUA,100,50000\n2026-01-02,SSI,MUA,200,25000');
  await expect(page.locator('.ov-ideas')).toContainText('VaR 95%');
  await page.getByRole('button',{name:'Lưu sổ trên máy'}).click();
  await page.getByRole('button',{name:'Dùng thay vị thế nhập tay'}).click();
  await expect.poll(()=>page.evaluate(()=>sessionStorage.getItem('tplus-positions-demo'))).toBe('FPT,100\nSSI,200');
  expect(await page.evaluate(()=>localStorage.getItem('tplus-ledger-v1-live'))).toBeNull();
  await page.locator('summary').filter({hasText:'Radar đỉnh'}).click();
  await page.locator('summary').filter({hasText:'Amihud đa kỳ'}).click();
  await page.locator('.research label').filter({hasText:'Cửa sổ'}).locator('select').selectOption('2');
  await noOverflow(page);
});

test('low long-term structure and recurring cash reach overview without a fundamentals sync',async({page})=>{
  const {demoSeries}=await import('../src/quant/demo-data');
  const day='2026-12-11',fetchedAt=Date.parse(day+'T16:15:00+07:00');
  await page.route(/\/api\/market\?/,route=>{
    const ids=new URL(route.request().url()).searchParams.get('symbols')!.split(',');
    const series=Object.fromEntries(ids.map(s=>{
      const candles=demoSeries(s,400,fetchedAt).map((b,i)=>s==='FPT'?{
        ...b,open:50000,close:50000,high:i<360?80000:51000,low:i<360?46000:i<380?48000:49000
      }:b);
      return [s,{source:'VNDirect',sessionDate:day,fetchedAt,cached:false,candles,
        unit:s==='VNINDEX'?'INDEX_POINTS':'VND',priceBasis:s==='VNINDEX'?'INDEX_RAW':'ADJUSTED_OHLC'}];
    }));
    return route.fulfill({json:{series}});
  });
  await page.route(/\/api\/finfo\?/,route=>{
    const action=new URL(route.request().url()).searchParams.get('action');
    const data=action==='dividends'?[2023,2024,2025,2026].map(year=>({
      code:'FPT',group:'investorRight',type:'DIVIDEND',locale:'VN',effectiveDate:year+'-06-03',
      disclosureDate:year+'-05-22',dividend:3000
    })):action==='quote'?[{code:'FPT',date:day,close:50}]:[];
    return route.fulfill({json:{schema:1,data,currentPage:1,totalElements:data.length,
      complete:true,fetchedAt,expiresAt:fetchedAt+3600000}});
  });
  await page.goto('/#scanner-list');
  await page.getByRole('button',{name:'Quét 8 mã',exact:true}).click();
  await expect(page.locator('main .analysis-status').filter({hasText:'Giá đã tải'})).toContainText('Phân tích xong: 8');
  await page.goto('/#recommend');
  await page.getByRole('button',{name:/^Mua T\+/}).click();
  const panel=page.locator('.fast-panel:visible');
  await expect(panel.locator('.fast-audit')).toContainText('2/20 lần khớp đạt ≥2% ròng');
  await expect(panel).toContainText('VNINDEX chưa đủ chỉ báo');
  await panel.getByLabel('Tìm mã T+ nhanh').fill('FPT');
  await panel.getByRole('button',{name:'Xem lại 21 phiên'}).click();
  await expect(panel.locator('.fast-history')).toContainText('FPT · Tín hiệu trong 21 phiên');
  await panel.getByLabel('Nhóm T+ nhanh').selectOption('buy');
  await expect(panel.locator('.fast-row:not(.BUY)')).toHaveCount(0);
  await noOverflow(page);
  await page.getByRole('button',{name:/^Hold dài hạn/}).click();
  await page.getByRole('button',{name:/^Cấu trúc giá/}).click();
  await page.getByRole('button',{name:'Quét cổ tức'}).click();
  const board=page.locator('.yield-board:visible');
  await expect(board).toContainText('Cân nhắc gom từng phần');
  await expect(board).toContainText('6%');
  await board.getByLabel('Tìm mã Hold').fill('HPG');
  await expect(board).toContainText('HPG · Thiếu giá gốc');
  await board.getByLabel('Tìm mã Hold').clear();
  await noOverflow(page);
  await page.goto('/#overview');
  await expect(page.locator('.ov-ideas .yield-board')).toContainText('FPT');
  await noOverflow(page);
});

test('pricing policy and exchange overrides validate and persist in settings',async({page})=>{
  await page.goto('/');
  const open=page.getByRole('button',{name:'Chỉnh danh sách'});
  await open.click();
  const dialog=page.getByRole('dialog');
  await expect(dialog.getByLabel('Chế độ giá mua')).toHaveValue('BALANCED');
  await dialog.getByLabel('Chế độ giá mua').selectOption('STRICT');
  await dialog.getByLabel('Sàn mặc định').selectOption('HNX');
  const overrides=dialog.getByLabel('Ngoại lệ theo mã');
  await overrides.fill('MML,UPCOM\nMML,HOSE');
  const save=dialog.getByRole('button',{name:'Lưu cài đặt'});
  await save.click();
  await expect(dialog.getByRole('alert')).toContainText('mã duy nhất');
  await overrides.fill('MML,UPCOM');
  await save.click();
  await expect(dialog).toHaveCount(0);
  await open.click();
  await expect(dialog.getByLabel('Chế độ giá mua')).toHaveValue('STRICT');
  await expect(dialog.getByLabel('Sàn mặc định')).toHaveValue('HNX');
  await expect(overrides).toHaveValue('MML,UPCOM');
});

test('Tỷ trọng và ma trận dùng dữ liệu đã quét khi bật các tùy chọn thử nghiệm',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Chỉnh danh sách'}).click();
  const modal=page.getByRole('dialog');
  for(const name of [/Thử chấm điểm RS/,/Thử dùng dòng tiền/,/Thử cổng ngành/,/Thử R:R hỗn hợp/,
    /Giảm cỡ lệnh T\+/,/Thử Hold theo ATR/,/Thử điểm đảo chiều/,/Thử thang tỷ trọng/]){
    const toggle=modal.getByRole('checkbox',{name});
    await expect(toggle).not.toBeChecked();
    await toggle.check();
  }
  await modal.getByRole('button',{name:'Lưu cài đặt'}).click();
  await expect(modal).toHaveCount(0);
  await page.getByRole('button',{name:'Thử Demo'}).click();
  await expect(page.locator('.ov-storage summary')).toContainText('8/8');
  await page.goto('/#recommend');
  await expect(page.locator('.rc-summary')).toContainText('phủ 8 mã. Thiếu 100 mã đủ lịch sử, chỉ dùng VNINDEX');
  await page.getByText('Ma trận xu hướng ngày, tuần và tháng').click();
  const matrix=page.locator('.rc-screen details.panel').filter({hasText:'Ma trận xu hướng ngày'});
  await expect(matrix.locator('tbody tr')).toHaveCount(8);
  const first=matrix.locator('tbody td details').first();
  await first.locator('summary').click();
  await expect(first.locator('p').first()).toBeVisible();
  await matrix.getByRole('combobox').selectOption('4');
  await expect(matrix.getByRole('combobox')).toHaveValue('4');
  await noOverflow(page);
});

test('Co khối lượng giữ đủ mã qua nhiều phiên và hiển thị biên nến gốc',async({page})=>{
  const {demoSeries}=await import('../src/quant/demo-data');
  const fetchedAt=Date.parse('2026-12-11T16:15:00+07:00');
  const list=['FPT','SSI','VCB','TCB','VNM','HPG','GAS','VIC','MBB','BID','STB','VPB'];
  const packet=(symbol:string)=>{
    const candles=demoSeries(symbol,400,fetchedAt);
    if(symbol!=='VNINDEX'){
      for(const b of candles)Object.assign(b,{open:10000,low:9900,high:10100,close:10000,volume:1e6});
      Object.assign(candles.at(-81)!,{high:10800,low:9800,close:10600,volume:2e6});
      candles.slice(-80).forEach((b,i)=>Object.assign(b,{open:10400,close:10400,high:10500,low:10300,
        volume:i===0?1.6e6:i===1?1.2e6:1.9e6}));
    }
    return {source:'VNDirect',sessionDate:'2026-12-11',fetchedAt,cached:false,unit:symbol==='VNINDEX'?'INDEX_POINTS':'VND',
      priceBasis:symbol==='VNINDEX'?'INDEX_RAW':'ADJUSTED_OHLC',candles};
  };
  await page.route(/\/api\/market\?/,route=>{
    const symbols=new URL(route.request().url()).searchParams.get('symbols')!.split(',');
    return route.fulfill({json:{series:Object.fromEntries(symbols.map(s=>[s,packet(s)]))}});
  });
  await page.goto('/');
  await page.getByRole('button',{name:'Chỉnh danh sách'}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByLabel('Danh sách mã',{exact:true}).fill(list.join(', '));
  await dialog.getByRole('button',{name:'Lưu cài đặt'}).click();
  await page.getByRole('button',{name:'Quét 12 mã',exact:true}).click();
  await page.getByRole('button',{name:'Xem toàn bộ'}).click();
  await page.getByRole('button',{name:'Co khối lượng',exact:true}).click();
  const rows=page.locator('.ov-contractions button');
  await expect(rows).toHaveCount(12);
  await expect(rows.last()).toContainText('80 phiên');
  await expect(rows.last()).toContainText('−30.0%');
  await expect(rows.last()).toContainText('9.800 – 10.800');
  await noOverflow(page);
  await page.setViewportSize({width:390,height:844});
  await noOverflow(page);
});

base('SETUP-1 lưu tùy chọn, xem báo cáo và khôi phục khóa mặc định',async({page})=>{
  await page.goto('/');
  const open=page.getByRole('button',{name:'Chỉnh danh sách'});
  const option=page.getByRole('checkbox',{name:/Thử định giá theo tín hiệu/});
  const save=page.getByRole('button',{name:'Lưu cài đặt'});
  await open.click();
  await expect(option).not.toBeChecked();
  await option.check();
  await save.click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.reload();
  await open.click();
  await expect(option).toBeChecked();
  await option.uncheck();
  await save.click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await page.evaluate(()=>Object.hasOwn(JSON.parse(localStorage.getItem('tplus.settings')!), 'setupPricing'))).toBe(false);
  await page.goto('/#strategy-lab');
  await page.getByText('So sánh định giá theo setup',{exact:false}).click();
  const stage=page.getByLabel('Giai đoạn so sánh');
  await expect(stage).toHaveValue('test');
  await stage.selectOption('all');
  await expect(page.getByRole('cell',{name:'BASE_MA',exact:true})).toHaveCount(2);
  await page.getByText('Vì sao tín hiệu chưa thành lệnh?').click();
  await expect(page.getByRole('columnheader',{name:'Thiếu R:R',exact:true})).toBeVisible();
  await noOverflow(page);
});

test('Desktop · đọc lý do và chuyển trang cơ hội T+ bằng bàn phím',async({page})=>{
 await page.goto('/');
 // Fixture khởi tạo lại 8 mã khi tải trang. Đổi rổ qua giao diện để kiểm tra đúng nhóm trên 5 mã.
 await page.getByRole('button',{name:'Chỉnh danh sách'}).click();
 const dialog=page.getByRole('dialog');
 await dialog.getByLabel('Danh sách mã',{exact:true}).fill('FPT, SSI, VCB, TCB, VNM, HPG, GAS, VIC, MBB, BID, STB, VPB, DGC, HDB, MWG, PNJ');
 await dialog.getByRole('button',{name:'Lưu cài đặt'}).click();
 await expect(page.getByRole('button',{name:'Quét 16 mã',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Thử Demo'}).click();
 const group=page.getByRole('region',{name:'cơ hội T+',exact:true});
 const rows=group.locator('tbody tr');
 await expect(rows).toHaveCount(5);
 const top=rows.first().getByRole('button').first();
 const first=await top.innerText();
 await group.getByRole('button',{name:'Sau ›'}).press('Enter');
 await expect(group.locator('.ql-page')).toContainText('6–10');
 await expect(top).not.toHaveText(first);
 const reason=rows.first().locator('td').last();
 await expect(reason).toBeVisible();
 await expect(reason).not.toBeEmpty();
 const box=await reason.boundingBox();
 expect(box&&box.x+box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
 await group.getByRole('button',{name:'‹ Trước'}).press('Enter');
 await expect(top).toHaveText(first);
 await expect(rows).toHaveCount(5);
 await noOverflow(page);
});

test('Desktop chuyển góc nhìn và so tối đa bốn mã trong cùng mục tiêu',async({page})=>{
 await demo(page);
 const tabs=page.getByRole('group',{name:'Góc nhìn cuối phiên'});
 await tabs.getByText('Thị trường',{exact:true}).click();
 await expect(page.locator('.daily-conclusion')).toHaveCount(0);
 await tabs.getByText('Hôm nay làm gì').click();
 await expect(page.locator('.daily-conclusion')).toBeVisible();
 await page.getByRole('button',{name:'Khuyến nghị tổng hợp'}).click();
 const board=page.getByRole('region',{name:'Đối chiếu mục tiêu'});
 const inputs=board.getByRole('checkbox');
 await expect(inputs).toHaveCount(8);
 for(let i=0;i<4;i++)await inputs.nth(i).check();
 await expect(inputs.nth(4)).toBeDisabled();
 const comparison=board.getByRole('table',{name:'So sánh mã đã chọn'});
 await expect(comparison.getByRole('columnheader')).toHaveCount(5);
 await expect(comparison.getByRole('rowheader',{name:'R:R ròng'})).toBeVisible();
 await board.getByText('Hold · 3–12 tháng').click();
 await expect(inputs.first()).not.toBeChecked();
});

test('QuantLens giới hạn bảng Tổng quan, tìm mã và đổi nhóm không đổi rổ',async({page})=>{
 await demo(page);
 await expect(page).toHaveTitle(/QuantLens/);
 const audit=page.getByRole('region',{name:'giá và sàn',includeHidden:true});
 await page.getByText(/Đối chiếu giá và sàn/).first().click();
 await audit.getByRole('button',{name:/Tất cả/}).click();
 await expect(audit.locator('tbody tr')).toHaveCount(5);
 await audit.getByRole('button',{name:/Sau ›/}).click();
 await expect(audit.locator('tbody tr')).toHaveCount(3);
 await audit.getByRole('searchbox').fill('fpt');
 await expect(audit.locator('tbody tr')).toHaveCount(1);
 await expect(audit.locator('tbody tr')).toContainText('FPT');
 await expect(page.locator('.ov-storage summary')).toContainText('8/8');
 await noOverflow(page);
});

test('từ ô Family Lab mở đúng mã trong Backtest Lab và ẩn kết quả khi đổi rổ',async({page})=>{
  await demo(page,false);
  await page.getByRole('button',{name:'Nghiên cứu',exact:true}).click();
  const lab=page.getByRole('region',{name:'Họ chiến thuật theo trạng thái thị trường'});
  await lab.getByRole('button',{name:/Chạy 56 rule/}).click();
  await expect(lab).toContainText('8/8 mã đã xử lý',{timeout:45000});
  await lab.getByRole('button',{name:'Rổ đã lưu từng phiên'}).click();
  await expect(lab.locator('.family-matrix')).toHaveCount(0);
  await lab.getByRole('button',{name:'Rổ hiện tại'}).click();
  await lab.locator('.family-matrix td button').first().click();
  const panel=lab.getByRole('region',{name:'Bằng chứng theo họ'});
  await expect(panel).toBeVisible();
  await noOverflow(page);
  const launch=panel.getByRole('button',{name:/Backtest /}).first();
  const ticker=(await launch.innerText()).split(' ')[1];
  await launch.click();
  await expect(page).toHaveURL(/#backtest\?tab=single/);
  await expect(page.locator('.unified-lab').getByLabel('Mã cổ phiếu')).toHaveValue(ticker);
});

// Ba mã ngân hàng cùng ngành để bảng luôn có đủ tiêu đề cho thao tác sắp xếp.
const scannerTest=test.extend({watchlist:'FPT, BID, VCB, TCB, VNM, HPG, GAS, VIC'});
scannerTest('Đảo chiều từng cột ngành và mở đủ chín tab Scanner trên desktop',async({page})=>{
  await demo(page);
  const grid=page.locator('.sector-heat-grid');
  const headers=grid.locator('.heat-sort');
  await expect(headers).toHaveCount(5);
  for(const header of await headers.all()){
    await header.click();
    const direction=await header.innerText();
    await header.click();
    expect(await header.innerText()).not.toBe(direction);
  }
  await page.goto('/#scanner-summary');
  const tabs=page.getByRole('navigation',{name:'Công cụ T+ Scanner'}).getByRole('button');
  await expect(tabs).toHaveCount(9);
  for(const tab of await tabs.all()){
    await tab.click();
    await expect(tab).toHaveAttribute('aria-current','page');
    await expect(page.getByRole('alert').filter({hasText:'Không mở được màn hình'})).toHaveCount(0);
    await noOverflow(page);
  }
});

test('Desktop · tìm cấu trúc, đổi công cụ Desk và xóa bộ lọc dòng tiền',async({page})=>{
  await demo(page,false);
  await page.goto('/#structure');
  const query=page.getByLabel('Tìm mã trong cấu trúc');
  await query.fill('vcb');
  await expect(page.locator('.st-table-wrap tbody tr')).toHaveCount(1);
  await expect(page.locator('.st-table-wrap .ticker')).toHaveText('VCB');
  await query.fill('zzz');
  await expect(page.locator('.structure-screen .ws-empty')).toContainText('Không có mã khớp');
  await page.locator('.st-summary button').click();
  await expect(query).toHaveValue('');
  await noOverflow(page);

  await page.goto('/#desk');
  const alerts=page.locator('.desk-nav').getByRole('button',{name:'Cảnh báo',exact:true});
  await alerts.click();
  await expect(alerts).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.desk-help summary')).toHaveCount(2);
  await noOverflow(page);

  await page.goto('/#money-flow');
  const flow=page.locator('.mfd-overview');
  await flow.getByLabel('Tìm mã Money Flow').fill('VCB');
  await expect(page.locator('#flow-ranking tbody tr')).toHaveCount(1);
  await flow.getByRole('button',{name:'Xóa bộ lọc'}).click();
  await expect(flow.getByLabel('Tìm mã Money Flow')).toHaveValue('');
  await flow.getByRole('button',{name:/Bảng xếp hạng/}).click();
  await expect(page.locator('#flow-ranking h2')).toBeInViewport();
  await noOverflow(page);
});

test('Desktop · lối tắt Market Map, chế độ Backtest và chuyển mã Hold',async({page})=>{
  await demo(page,false);
  await page.goto('/#market-map');
  await page.getByRole('tab',{name:'Ma trận ngành',exact:true}).click();
  await page.getByRole('button',{name:/Bảng kết quả ↓/}).click();
  await expect(page.locator('#map-results')).toBeInViewport();
  await noOverflow(page);
  await page.goto('/#backtest');
  const lab=page.getByRole('navigation',{name:'Chế độ backtest'});
  await expect(lab.locator('small')).toHaveCount(4);
  await lab.getByRole('link',{name:'Ma trận'}).click();
  await expect(lab.getByRole('link',{name:'Ma trận'})).toHaveAttribute('aria-current','page');
  await noOverflow(page);
  await page.goto('/#hold');
  const hold=page.locator('.hl-step select');
  await expect(hold).toHaveValue('FPT');
  await page.getByLabel('Mã Hold tiếp theo').click();
  await expect(hold).toHaveValue('HPG');
  await page.getByLabel('Mã Hold trước').click();
  await expect(hold).toHaveValue('FPT');
  await expect(page.getByLabel('Mã Hold trước')).toBeDisabled();
  await noOverflow(page);
});

test('ma trận desktop chạy trong worker, xem chéo lệnh và tín hiệu',async({page},info)=>{
 await demo(page,false);
 await page.getByRole('button',{name:'Nghiên cứu',exact:true}).click();
 const region=page.getByRole('region',{name:'Ma trận chiến thuật'});
 await region.getByRole('button',{name:'Kiểm định chiến thuật'}).click();
 await expect(region.locator('tbody').first().locator('tr')).toHaveCount(80,{timeout:45000});
 await region.getByText(/Kiểm tra tín hiệu và rủi ro T/).first().click();
 await expect(region.getByText('Bất lợi 3 phiên · P95')).toBeVisible();
 await region.getByText(/Kiểm tra tín hiệu và rủi ro T/).first().click();
 await region.getByLabel('Lọc phương pháp hoặc vai trò').fill('CLOUD52');
 await region.locator('tbody').first().locator('summary').first().click();
 await expect(region.getByText(/Ba lượt cuốn chiếu/)).toBeVisible();
 await noOverflow(page);
 await region.screenshot({path:info.outputPath('chien-thuat-1440.png')});
 await region.getByText(/Chọn trước rồi kiểm tra/).click();
 await expect(region.getByRole('table',{name:'So sánh cách chọn chiến thuật'}).locator('tbody tr')).toHaveCount(12);
 await region.getByRole('button',{name:'Cả rổ theo mã'}).click();
 const basket=region.getByRole('table',{name:'Cả rổ theo mã'});
 await expect(basket.locator('tbody tr')).toHaveCount(8);
 await region.getByLabel('Rổ mã tùy chọn').fill('FPT, SSI');
 await expect(basket.locator('tbody tr')).toHaveCount(2);
 await region.getByText(/Chọn nhiều phương pháp/).click();
 await region.getByRole('checkbox',{name:/CLOUD52/}).check();
 await region.getByRole('checkbox',{name:/CLOUD26/}).check();
 await region.getByText(/Chọn nhiều phương pháp/).click();
 await region.getByRole('button',{name:'Mã theo phương pháp'}).click();
 await expect(region.getByRole('table',{name:'Mã theo phương pháp'}).locator('tbody tr')).toHaveCount(2);
 await region.getByRole('button',{name:'So nhiều phương pháp'}).click();
 const grid=region.getByRole('table',{name:'So nhiều phương pháp'});
 await expect(grid.locator('tbody td button.bm-cell')).toHaveCount(4);
 await noOverflow(page);
 await region.screenshot({path:info.outputPath('ro-ma-1440.png')});
 await grid.locator('tbody td button.bm-cell').first().click();
 await expect(region.getByRole('table',{name:'Kiểm định theo mã'}).locator('tbody tr')).toHaveCount(1);
});

test('luận điểm tích sản và so sánh dòng tiền trên desktop',async({page},info)=>{
 await demo(page,false);
 await page.getByRole('button',{name:'Nghiên cứu',exact:true}).click();
 const panel=page.getByRole('region',{name:'Luận điểm tích sản'});
 await panel.getByText(/Định giá nội tại và kiểm tra luận điểm/).click();
 await panel.getByLabel('FCFE / CP',{exact:true}).fill('2000');
 await expect(panel.locator('.ql-metrics span').filter({hasText:'FCFE'}).getByText('20.913 đ',{exact:true})).toBeVisible();
 await panel.getByText(/Định giá nội tại và kiểm tra luận điểm/).click();
 await panel.getByText(/So sánh giải ngân ·/).click();
 await panel.getByRole('button',{name:'Mô phỏng giải ngân'}).click();
 await expect(panel.getByRole('table',{name:'Kết quả giải ngân'})).toBeVisible();
 await expect(panel.getByText('0/12',{exact:true}).first()).toBeVisible();
 await noOverflow(page);
 await panel.screenshot({path:info.outputPath('tich-san-1440.png')});
});

test('ưu tiên cá nhân lưu nhật ký và tách vốn theo mã trên desktop',async({page},info)=>{
 await page.addInitScript(()=>localStorage.setItem('tplus-ledger-v1-demo','2026-12-01,FPT,MUA,500,20000,15000'));
 await demo(page,false);
 const panel=page.getByRole('region',{name:'Ưu tiên cá nhân'});
 await panel.getByText(/Hiệu quả thực hiện và hành vi/).click();
 await expect(panel.getByLabel('Nhóm kết quả thực hiện')).toBeVisible();
 await panel.getByText(/So vé T[+] theo tiền/).click();
 await panel.getByLabel(/Tiền khả dụng đã xác nhận/).fill('50000000');
 await panel.getByText(/Nhật ký và cảnh báo giá/).click();
 await panel.getByLabel('Mã theo dõi').selectOption('FPT');
 await panel.getByLabel('Báo khi ≤').fill('999999');
 await panel.getByLabel('Luận điểm và điều kiện sai').fill('Kiểm tra hỗ trợ tháng');
 await panel.getByRole('button',{name:'Lưu luận điểm'}).click();
 await expect(panel.getByText(/Chạm mốc dưới/)).toBeVisible();
 await panel.getByText(/Vốn T\+/).click();
 await panel.getByLabel('Số cổ phiếu T+ FPT').fill('200');
 await panel.getByRole('button',{name:'Ghi',exact:true}).click();
 await expect(panel.getByText(/Chưa chia 0 đ/)).toBeVisible();
 await panel.getByText(/Nhật ký và cảnh báo giá/).click();
 await panel.getByText(/Luân chuyển 1/).click();
 await noOverflow(page);
 await panel.screenshot({path:info.outputPath('uu-tien-1440.png')});
});

test('desktop lưu quy tắc và xem trước gói cục bộ',async({page},info)=>{
 await page.goto('/#overview');
 await page.getByText('Cảnh báo và chuyển máy',{exact:true}).click();
 await page.getByLabel('Mã cảnh báo',{exact:true}).fill('ACB');
 await page.getByLabel('Ngưỡng',{exact:true}).fill('20000');
 await page.getByRole('button',{name:'Thêm cảnh báo',exact:true}).click();
 await expect(page.getByText(/ACB · Giá ≤ 20000/)).toBeVisible();
 const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Xuất gói desktop'}).click()]);
 const path=info.outputPath('goi.json');
 await file.saveAs(path);
 await page.getByLabel('Xem trước gói desktop').setInputFiles(path);
 await page.getByRole('button',{name:'Xác nhận khôi phục'}).click();
 await expect(page.getByText(/Đã nhập. Tải lại trang/)).toBeVisible();
 await noOverflow(page);
});

test('tín hiệu desktop gộp theo mã, so ngành và năm trạng thái',async({page},info)=>{
 await demo(page,false);
 await page.getByRole('button',{name:'Tín hiệu theo thị trường',exact:true}).click();
 const region=page.getByRole('region',{name:'Tín hiệu theo thị trường',exact:true});
 const compare=region.getByRole('button',{name:'So mã, ngành và thị trường'});
 await expect(compare).toBeEnabled({timeout:40000});
 await expect(region.getByRole('region',{name:'Ưu tiên theo dõi'})).toBeVisible();
 await region.getByRole('button',{name:'Mã phù hợp hiện tại'}).click();
 await region.getByRole('button',{name:'Phù hợp và đang báo'}).click();
 await expect(region.getByText(/Chỉ giữ quy tắc phù hợp đang báo/)).toBeVisible();
 await region.getByRole('button',{name:'Cảnh báo vị thế'}).click();
 await region.getByRole('button',{name:'Lịch sử từng mã'}).click();
 await region.getByLabel('Mã cổ phiếu',{exact:true}).fill('FPT');
 await region.getByRole('button',{name:'Đối chiếu FPT'}).click();
 await expect(region.getByText('Riêng FPT',{exact:true})).toBeVisible();
 await region.getByRole('button',{name:'Về cả rổ'}).click();
 await region.getByRole('button',{name:'Xóa bộ lọc'}).click();
 await region.getByRole('combobox',{name:'Trạng thái',exact:true}).selectOption('BULL');
 await region.getByRole('button',{name:'Dẫn đầu từng ngành'}).click();
 await expect(region.getByRole('table',{name:'Dẫn đầu từng ngành'})).toBeVisible();
 await compare.click();
 const table=region.getByRole('table',{name:'Quy tắc theo năm trạng thái'});
 await expect(table.locator('tbody tr')).toHaveCount(88);
 await region.getByRole('combobox',{name:'Quy tắc vào'}).selectOption('KC_DI');
 await expect(table.locator('tbody tr')).toHaveCount(1);
 await table.locator('summary').click();
 await expect(table).toContainText('ADX14');
 await expect(table.locator('thead button')).toHaveCount(5);
 await region.getByLabel('Xếp theo').selectOption('twenty');
 await expect(region.getByText(/Chỉ các điểm mua đủ thời gian/)).toBeVisible();
 await noOverflow(page);
 await region.screenshot({path:info.outputPath('tin-hieu-1440.png')});
 await region.getByRole('button',{name:'Phương pháp từng mã'}).click();
 await region.getByLabel('Tra mã',{exact:true}).fill('FPT');
 await region.getByLabel('Pha VNINDEX').selectOption('BULL');
 await region.getByRole('table',{name:'Chọn phương pháp theo mã'}).getByRole('button',{name:'FPT'}).click();
 await expect(region.getByText(/Bull · quy tắc riêng kỳ tới/)).toBeVisible();
 await region.getByRole('button',{name:'Kiểm định Top 5'}).click();
 await expect(region.getByRole('table',{name:'Đối chứng theo trạng thái'}).locator('tbody tr')).toHaveCount(5);
 await region.getByRole('combobox',{name:'Cách chọn',exact:true}).selectOption('adaptive');
 await region.getByLabel('Kỳ kiểm tra').selectOption('1');
 await region.screenshot({path:info.outputPath('kiem-dinh-1440.png')});
 await region.getByRole('button',{name:'Bán theo họ'}).click();
 await expect(region.getByText(/so 6 cách bán trên cùng điểm mua/)).toBeVisible();
 await region.getByRole('button',{name:'Đặc tính giá'}).click();
 await region.getByLabel('Tra đặc tính mã').fill('FPT');
 await expect(region.getByText(/FPT · .* · ATR .* · ADX/)).toBeVisible();
 await region.getByRole('button',{name:'Tích sản × tín hiệu'}).click();
 await expect(region.getByText(/Chỉ xét hồ sơ thật cùng phiên/)).toBeVisible();
 await region.getByRole('button',{name:'Hiệu quả suy giảm'}).click();
 await expect(region.getByRole('table',{name:'Suy giảm theo mã'})).toBeVisible();
 await noOverflow(page);
});

test('desktop ngành và mã theo 5 pha, chuyển kỳ giữ và xem từng ngành',async({page},info)=>{
 await demo(page,false);
 await page.getByRole('button',{name:'Tín hiệu theo thị trường',exact:true}).click();
 await page.getByRole('button',{name:'Ngành và mã theo pha',exact:true}).click();
 const panel=page.getByRole('region',{name:'Ngành và mã theo pha',exact:true});
 await expect(panel.locator('.ph-map button')).toHaveCount(5);
 await panel.getByRole('button',{name:'Giữ 20 phiên'}).click();
 await panel.locator('[data-phase="BULL"]').click();
 await panel.getByLabel('Tiêu chí xếp').selectOption('prob');
 const groups=panel.getByRole('table',{name:'Sức mạnh ngành'});
 await expect(groups).toBeVisible();
 await panel.screenshot({path:info.outputPath('nganh-theo-pha-1440.png')});
 await groups.getByRole('button').first().click();
 await expect(panel.getByRole('table',{name:'Sức mạnh từng mã'})).toBeVisible();
 await panel.getByRole('button',{name:'Xếp mã'}).click();
 await panel.getByLabel('Tìm mã trong pha').fill('FPT');
 await expect(panel.locator('tbody tr')).toHaveCount(1);
 await panel.getByRole('button',{name:'So đồng thời 5 pha'}).click();
 const matrix=panel.getByRole('table',{name:'Đối chiếu 5 pha'});
 await expect(matrix.locator('tbody tr td')).toHaveCount(6);
 await matrix.getByRole('button',{name:'Bear mạnh'}).click();
 await expect(matrix.locator('tbody tr')).toHaveCount(1);
 await panel.locator('.ph-audit summary').click();
 await expect(panel.getByText(/Đầu mỗi đoạn, khóa tối đa/)).toBeVisible();
 await noOverflow(page);
});

test('Tổng quan tự đọc chỉ tiêu, ngành và báo cáo của mã đang xem',async({page})=>{
 const {demoSeries}=await import('../src/quant/demo-data');
 const day='2026-12-11',fetchedAt=Date.parse(day+'T16:15:00+07:00');
 const seen=new Set<string>();
 await page.route(/\/api\/market\?/,route=>{
  const ids=new URL(route.request().url()).searchParams.get('symbols')!.split(',');
  return route.fulfill({json:{series:Object.fromEntries(ids.map(s=>[s,{
   source:'VNDirect',sessionDate:day,fetchedAt,cached:false,
   priceBasis:s==='VNINDEX'?'INDEX_RAW':'ADJUSTED_OHLC',candles:demoSeries(s,400,fetchedAt)
  }]))}});
 });
 await page.route(/\/api\/finfo\?/,route=>{
  const q=new URL(route.request().url()).searchParams,kind=q.get('group')??q.get('action')!;
  seen.add(kind);
  const packet=(data:object[])=>route.fulfill({json:{schema:1,complete:true,currentPage:1,data,fetchedAt,expiresAt:fetchedAt+3600000}});
  const symbols=(q.get('symbols')??'').split(',');
  if(kind==='industries')return packet([{industryLevel:2,industryCode:'1700',vietnameseName:'Tài nguyên',codeList:'HPG'},
   {industryLevel:4,industryCode:'1757',vietnameseName:'Thép',codeList:'HPG'}]);
  if(kind==='quote')return packet(symbols.map(code=>({code,date:day,close:demoSeries(code,400,fetchedAt).at(-1)!.close/1000})));
  if(kind==='daily')return packet(symbols.map(code=>({code,reportDate:day,ratioCode:'PRICE_TO_BOOK',value:1.2})));
  if(['quarter','longquarter'].includes(kind))return packet(symbols.flatMap(code=>Object.entries({
   EPS_TR:4000,ROAE_TR_AVG5Q:.15,OWNERS_EQUITY_AQ:50000000,OUTSTANDING_SHARES:1000,NET_CASH_TO_EQUITY_AQ:.1,OPERATING_EBITDA_TR:1500000,
  }).map(([ratioCode,value])=>({code,reportDate:'2026-09-30',ratioCode,value}))));
  return packet([]);
 });
 await page.goto('/');
 await page.getByRole('button',{name:'Quét 8 mã',exact:true}).click();
 await expect(page.getByText(/mã có ngành ·/).filter({hasText:/cơ bản/i}).first()).toBeVisible({timeout:30000});
 await page.getByRole('button',{name:'Nghiên cứu',exact:true}).click();
 const panel=page.getByRole('region',{name:'Luận điểm tích sản'});
 await panel.getByLabel('Mã tích sản').selectOption('HPG');
 await panel.getByText(/Định giá nội tại và kiểm tra luận điểm/).click();
 await expect(panel.getByLabel('EBITDA / CP',{exact:true})).toHaveValue('1500');
 await expect(panel.getByLabel('Nợ ròng / CP',{exact:true})).toHaveValue('-5000');
 await expect(panel.locator('p').filter({hasText:'Đã kiểm tra báo cáo đến kỳ'}).first()).toBeVisible();
 await panel.getByLabel('Nợ ròng / CP',{exact:true}).fill('125');
 await panel.getByRole('button',{name:'Khôi phục số tự tính'}).click();
 await expect(panel.getByLabel('Nợ ròng / CP',{exact:true})).toHaveValue('-5000');
 expect([...seen]).toEqual(expect.arrayContaining(['industries','quarter','longquarter','statements']));
 await noOverflow(page);
});

test('Khung desktop giữ tùy chọn, đi nhanh tới mục, trang và biểu đồ theo mã',async({page})=>{
  await page.setViewportSize({width:1366,height:768});
  await demo(page,false);
  const sidebar=page.locator('.sidebar');
  await expect(page.getByRole('region',{name:'Tóm tắt phiên'})).toContainText('VNINDEX');
  for(const size of [{width:1280,height:720},{width:1366,height:768}]){
    await page.setViewportSize(size);
    await noOverflow(page);
    expect(await sidebar.evaluate(e=>e.scrollHeight<=e.clientHeight)).toBeTruthy();
  }
  for(const name of ['Thu gọn thanh bên','Bảng gọn']){
    await page.getByRole('button',{name}).click();
  }
  await noOverflow(page);
  const search=page.getByRole('combobox',{name:'Tìm nhanh'});
  await page.keyboard.press('Control+k');
  await expect(search).toBeFocused();
  await search.fill('fpt');
  await search.press('Enter');
  await expect(page).toHaveURL(/#stock-FPT$/);
  await page.getByRole('button',{name:'Về Tổng quan'}).click();
  await page.getByRole('button',{name:'Tìm mã, trang, mục'}).click();
  await search.fill('chuan bi phien dau tu');
  await search.press('Enter');
  await expect(page.getByRole('heading',{name:'Chuẩn bị phiên đầu tư'})).toBeFocused();
  await page.keyboard.press('Control+k');
  await search.press('ArrowDown');
  await expect(search).toHaveAttribute('aria-activedescendant','jump-1');
  await search.fill('ban giao dich');
  await search.press('Enter');
  await expect(page).toHaveURL(/#desk$/);
  await page.getByRole('button',{name:'Mục lục trang'}).click();
  await expect(page.getByRole('button',{name:'Mục trên trang'})).toHaveAttribute('aria-pressed','true');
  await search.press('Escape');
  for (const code of ['FPT','VCB']) {
    await page.keyboard.press('Control+k');
    await search.fill(code);
    await search.press('Enter');
    await expect(page).toHaveURL(new RegExp('#stock-'+code+'$'));
  }
  await page.getByRole('button',{name:'Về Bàn giao dịch'}).click();
  await expect(page).toHaveURL(/#desk$/);
  await page.reload();
  for(const name of ['Thu gọn thanh bên','Bảng gọn']){
    await expect(page.getByRole('button',{name})).toHaveAttribute('aria-pressed','true');
  }
  await expect(sidebar.getByRole('button',{name:'Bàn giao dịch'})).toHaveAttribute('aria-current','page');
  await page.keyboard.press('Control+k');
  await search.press('Escape');
  await expect(search).not.toBeVisible();
  await page.getByRole('button',{name:'Mở cài đặt'}).click();
  await page.getByRole('navigation',{name:'Nhóm cài đặt'}).getByRole('button',{name:'Rủi ro'}).click();
  await expect(page.getByRole('heading',{name:/Rủi ro & chi phí/})).toBeFocused();
  await noOverflow(page);
});

test('desktop nối bảng giữ dài với lịch đổi pha và đối chiếu Scanner',async({page},info)=>{
 await demo(page,false);
 const desk=page.getByRole('region',{name:'Chu kỳ và kế hoạch giữ'});
 await expect(desk).toContainText('Demo · không lưu');
 await desk.getByRole('button',{name:'Đối chiếu tín hiệu'}).click();
 await expect(desk.getByText(/Chỉ Scanner cấp vé/)).toBeVisible();
 await page.getByRole('button',{name:'Tín hiệu theo thị trường',exact:true}).click();
 await page.getByRole('button',{name:'Ngành và mã theo pha',exact:true}).click();
 const panel=page.getByRole('region',{name:'Ngành và mã theo pha',exact:true});
 await panel.getByRole('button',{name:/Giữ 756 phiên/}).click();
 await expect(panel).toContainText('Chưa đủ mẫu');
 await panel.getByRole('button',{name:/Giữ 126 phiên/}).click();
 await panel.locator('[data-phase="BULL"]').click();
 await panel.getByRole('button',{name:/So cách thoát/}).click();
 await expect(desk.getByLabel('Thời gian giữ')).toHaveValue('126');
 await expect(desk.getByLabel('Đến pha')).toHaveValue('BULL');
 await desk.getByRole('button',{name:'Bear mạnh → Bull',exact:true}).click();
 await expect(desk.getByLabel('Qua pha trung gian')).toBeChecked();
 await desk.getByLabel('Thời gian giữ').selectOption('60');
 await desk.getByLabel('Từ pha').selectOption('');
 await expect(desk.getByRole('table',{name:'Thoát sau khi đổi pha'})).toBeVisible();
 await desk.getByRole('button',{name:'Mọi mã'}).click();
 await desk.getByLabel('Lọc bảng đổi pha').fill('FPT');
 await expect(desk.locator('tbody tr')).toHaveCount(2);
 await desk.screenshot({path:info.outputPath('doi-pha-1440.png')});
 await noOverflow(page);
});

test('cơ hội mọi pha tách tín hiệu Demo khỏi cấp vé và tra mọi mã trong rổ',async({page},info)=>{
 await demo(page,false);
 await page.getByRole('button',{name:'Cơ hội mọi pha',exact:true}).click();
 const panel=page.getByRole('region',{name:'Cơ hội mọi pha'});
 await expect(panel.locator('.op-label')).toContainText('8 mã');
 await expect(panel.getByRole('button',{name:'So 4 cách xét vé'})).toBeDisabled();
 await panel.getByRole('button',{name:'Tất cả mã',exact:true}).click();
 await expect(panel.locator('tbody tr')).toHaveCount(8);
 const first=panel.locator('tbody button').first(),symbol=await first.innerText();
 await first.click();
 await expect(panel.locator('.op-details')).toContainText(symbol);
 await panel.getByLabel('Tìm trong kết quả').fill('ZZZZ');
 await expect(panel.getByText(/Không có dòng khớp/)).toBeVisible();
 await panel.getByRole('button',{name:'Xóa bộ lọc'}).click();
 await panel.getByRole('button',{name:'20 phiên',exact:true}).click();
 await panel.getByLabel('Rổ phát lại').fill(symbol);
 await panel.getByRole('button',{name:'Đo tín hiệu'}).click();
 await expect(panel.locator('.op-label')).toContainText('1 mã');
 await panel.getByRole("button",{name:"Tất cả mã",exact:true}).click();
 await expect(panel.locator('tbody tr')).toHaveCount(20);
 await noOverflow(page);
 await panel.scrollIntoViewIfNeeded();
 await page.screenshot({path:info.outputPath('co-hoi.png')});
});

test('kế hoạch đảo chiều so cách khớp, tra tín hiệu và đọc lại kiểm định Demo',async({page})=>{
 await demo(page,false);
 await page.getByRole('button',{name:'Cơ hội mọi pha',exact:true}).click();
 const open=page.getByRole('button',{name:'Kế hoạch đảo chiều',exact:true});
 await open.click();
 const panel=page.getByRole('region',{name:'Kế hoạch đảo chiều'});
 await panel.getByRole('button',{name:'Kiểm định cả rổ'}).click();
 const tab=panel.getByRole('button',{name:'Hiệu quả ngoài mẫu'});
 await tab.click();
 await panel.getByRole('button',{name:/Mở cao thì chờ về vùng/}).click();
 const table=panel.getByRole('table',{name:'Đảo chiều ngoài mẫu'});
 await expect(table).toBeVisible();
 await panel.getByRole('button',{name:'Theo mã',exact:true}).click();
 await table.locator('tbody button').first().click();
 await expect(panel.getByRole('button',{name:'Lịch tín hiệu'})).toHaveAttribute('aria-pressed','true');
 await expect(panel.getByRole('table',{name:'Kế hoạch hồi theo mã'})).toBeVisible();
 await expect(panel.getByText('Đã lưu trên máy.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Tín hiệu và cổng mua'}).click();
 await open.click();
 await expect(panel.getByText('Đã đọc bản lưu trên máy.',{exact:true})).toBeVisible();
 await noOverflow(page);
});

test('điểm vào cuối phiên dùng chung Tổng quan, Khuyến nghị và Scanner, không phát vé từ Demo',async({page})=>{
 await demo(page,false);
 const board=page.getByRole('region',{name:'Điểm vào cuối phiên'});
 await expect(board).toContainText('8 mã');
 await expect(board).toContainText('Chỉ xem lại');
 await board.getByText(/Kiểm định cả rổ · 7 họ T/).click();
 await board.getByRole('button',{name:'2 năm',exact:true}).click();
 await expect(board.getByRole('columnheader',{name:'Bỏ lệnh tốt nhất'})).toBeVisible();
 await board.getByText(/Kiểm định cả rổ · 7 họ T/).click();
 await board.getByRole('button',{name:'Tra cả rổ',exact:true}).click();
 const table=board.getByRole('table',{name:'Đối chiếu T+ và tích sản'});
 await expect(table.locator('tbody tr')).toHaveCount(8);
 await board.getByLabel('Mã cần xem').fill('FPT, SSI');
 await expect(table.locator('tbody tr')).toHaveCount(2);
 await board.getByRole('button',{name:'Xem điểm vào FPT'}).click();
 await expect(board.getByRole('region',{name:'Luận điểm FPT'})).toContainText('Demo không dùng báo cáo thật');
 await page.goto('/#recommend');
 await expect(board.getByRole('region',{name:'Luận điểm FPT'})).toBeVisible();
 await board.getByRole('button',{name:/Chất lượng gần đáy ·/}).click();
 await expect(board).toContainText('Chưa có mã thỏa bộ lọc');
 await page.goto('/#scanner-list');
 await expect(board).toContainText('Vé Scanner trong vùng 0');
 await noOverflow(page);
});

test('so kỳ thoát, xem pha yếu, kiểm tra cơ bản và tách quan sát khỏi Demo',async({page})=>{
 await demo(page,false);
 const board=page.getByRole('region',{name:'Điểm vào cuối phiên'});
 const routes=board.getByRole('region',{name:'Kiểm tra cách thoát'});
 await routes.getByRole('button',{name:'Kỳ thoát theo mã'}).click();
 const list=routes.getByRole('table',{name:'Kỳ thoát theo mã và ngành'});
 await expect(list.locator('tbody tr')).toHaveCount(8);
 await routes.getByLabel('Mã so cách thoát').fill('FPT, SSI');
 await expect(list.locator('tbody tr')).toHaveCount(2);
 await list.getByRole('button',{name:/FPT/}).click();
 const detail=board.getByRole('region',{name:'Luận điểm FPT'});
 await detail.getByText(/So 5 cách thoát/).click();
 await expect(detail.getByRole('button',{name:'Riêng FPT'})).toBeVisible();
 await routes.getByRole('button',{name:'T+ sang Hold và pha yếu'}).click();
 await routes.getByRole('button',{name:'Bear mạnh',exact:true}).click();
 await expect(routes).toContainText('So chính sách mở cơ hội trong Bear mạnh');
 await routes.getByRole('button',{name:'Chất lượng lúc mua'}).click();
 await routes.getByLabel('Chỉ ngày công bố rõ ràng').check();
 await routes.getByLabel('Kỳ tích sản').selectOption('252');
 await routes.getByRole('button',{name:'Theo dõi sau phiên'}).click();
 await expect(routes).toContainText('Demo không ghi nhận');
 await noOverflow(page);
});

test('xem tín hiệu sau bán tháo và chạy riêng 88 quy tắc trên desktop',async({page})=>{
 await demo(page,false);
 const board=page.getByRole('region',{name:'Điểm vào cuối phiên'});
 const box=board.getByRole('region',{name:'Kiểm tra cách thoát'});
 await box.getByRole('button',{name:/Hồi sau bán tháo/}).click();
 await expect(box.getByRole('table',{name:'So cách khớp khi hồi'}).locator('tbody tr')).toHaveCount(9);
 await box.getByLabel('Pha hồi').selectOption('STRONG_BEAR');
 await box.getByLabel('Cách khớp khi hồi',{exact:true}).selectOption('support');
 await box.getByLabel('Mã hồi').fill('MSB, ABB');
 await expect(box).toContainText('Đợi sát hỗ trợ');
 await box.getByRole('button',{name:'Kỳ thoát 88 quy tắc'}).click();
 await box.getByRole('button',{name:'Kiểm định 88 quy tắc'}).click();
 const list=box.getByRole('table',{name:'Toàn bộ phương pháp và kỳ thoát'});
 await expect(list.locator('tbody tr')).toHaveCount(88,{timeout:60000});
 await box.getByLabel('Mã so quy tắc').fill('FPT');
 await list.getByRole('button',{name:'EMA21',exact:true}).click();
 const detail=box.getByRole('region',{name:'Chi tiết kỳ thoát theo quy tắc'});
 await expect(detail.getByRole('table',{name:'Tám cách bán cùng điểm vào'}).locator('tbody tr')).toHaveCount(8);
 await detail.getByText(/Giữ từ 6 tháng tới 3 năm/).click();
 await detail.getByRole('button',{name:'Theo ngành'}).click();
 await box.getByRole('button',{name:'Chất lượng lúc mua'}).click();
 await box.getByLabel('Định giá trước ngày báo').selectOption('discount');
 await noOverflow(page);
});
