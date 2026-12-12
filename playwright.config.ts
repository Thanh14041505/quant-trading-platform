import {defineConfig} from '@playwright/test';

const baseURL='http://127.0.0.1:4175';
export default defineConfig({
  testDir:'./e2e',
  workers:1,
  timeout:60_000,
  expect:{timeout:20_000},
  forbidOnly:!!process.env.CI,
  reporter:[['list'],['html',{open:'never'}]],
  use:{
    baseURL,
    browserName:'chromium',
    launchOptions:{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined},
    timezoneId:'Asia/Ho_Chi_Minh',
    locale:'vi-VN',
    reducedMotion:'reduce',
    trace:'retain-on-failure',
    screenshot:'only-on-failure',
  },
  webServer:{
    command:'node_modules/.bin/vite preview --host 127.0.0.1 --port 4175 --strictPort',
    url:baseURL,
    reuseExistingServer:false,
  },
  projects:[
    {name:'desktop',use:{viewport:{width:1440,height:960}}},
    {name:'mobile',use:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}},
  ],
});
