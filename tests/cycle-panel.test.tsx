import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import CyclePanel from '../src/cycle/CyclePanel.jsx';
import {today} from '../src/hold/catalog.mjs';
test('Hold cycle workspace renders valuation and missing coverage together',()=>{
 const date=today(),record={symbol:'MBB',val:{pb:.9,stats:{pb:{3:{median:1.5,percentile:18}}}},fund:{roe:.16,roa:.015},bundle:{fiscalDate:date,fiscalDetails:{date,publicationDate:date,values:{nim:.04,npl:.015,llr:.9,profitGrowth:.10,revenueGrowth:.08}}}};
 const html=renderToStaticMarkup(<CyclePanel records={[record]} feeds={{}} membership={{}} symbols={['MBB']} onSymbol={()=>{}} onList={()=>{}} onFiscal={()=>{}} busy={false} work={()=>{}}/>);
 for(const s of ['Accumulation candidate','MBB','40%','66,7%','Backtest tích sản','Thiếu độ phủ'])assert.ok(html.includes(s),s);
});
test('Hold cycle market cutoff keeps each saved intraday candle unconfirmed',()=>{
 const last=Date.parse('2024-04-05T07:00:00+07:00')/1000;
 const candles=Array.from({length:62},(_,i)=>({time:last-(61-i)*86400,open:100,high:104,low:99,close:102,volume:100}));
 const during=Date.parse('2024-04-05T14:00:00+07:00'),closed=Date.parse('2024-04-05T16:30:00+07:00');
 const render=(benchmarkAt:number)=>renderToStaticMarkup(<CyclePanel records={[]} feeds={{
  VNINDEX:{candles,fetchedAt:benchmarkAt},FPT:{candles,fetchedAt:during},
 }} membership={{FPT:{id:'test',name:'Ngành thử với nến tạm'}}} symbols={['FPT']} onSymbol={()=>{}} onList={()=>{}} onFiscal={()=>{}} busy={false} work={()=>{}}/>);
 const bothProvisional=render(during);
 assert.ok(bothProvisional.includes('Phiên 2024-04-04'));
 assert.ok(bothProvisional.includes('Ngành thử với nến tạm'));
 const stockProvisional=render(closed);
 assert.ok(stockProvisional.includes('Phiên 2024-04-05'));
 assert.match(bothProvisional,/Ngành thử với nến tạm<\/button><\/th><td><strong>1\/1/);
 assert.match(stockProvisional,/Ngành thử với nến tạm<\/button><\/th><td><strong>0\/1/);
});

test('Hold cycle table retains missing members and withholds a phase below 70% joint coverage',()=>{
 const last=Date.parse('2024-10-22T07:00:00+07:00')/1000;
 const candles=Array.from({length:62},(_,i)=>({time:last-(61-i)*86400,open:100,high:104,low:99,close:102,volume:100}));
 const f={candles,fetchedAt:Date.parse('2024-10-22T16:30:00+07:00')};
 const symbols=['AAA','BBB','CCC','DDD','EEE'];
 const membership=Object.fromEntries(symbols.map(symbol=>[symbol,{id:'scope',name:'Nhóm đối chiếu'}]));
 const html=renderToStaticMarkup(<CyclePanel records={[]} feeds={{VNINDEX:f,AAA:f,BBB:f,CCC:f,OTHER:f}} membership={membership} symbols={symbols} onSymbol={()=>{}} onList={()=>{}} onFiscal={()=>{}} busy={false} work={()=>{}}/>);
 assert.match(html,/Nhóm đối chiếu<\/button><\/th><td><strong>3\/5<\/strong>.*?<td class="cycle-tape-muted">Thiếu độ phủ<\/td><td>—<\/td>/);
 assert.doesNotMatch(html,/4\/5/);
});
