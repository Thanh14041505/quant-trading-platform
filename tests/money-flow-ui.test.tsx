import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {MoneyFlow,FlowDetail} from '../src/money-flow/MoneyFlow';
import {Chart} from '../src/Chart';
import {analyze,demoFeeds,defaults} from '../src/model';
const feeds=demoFeeds(['TCB'],400),a=analyze('TCB',feeds.TCB,feeds.VNINDEX,defaults,true,true);
const storage={getItem:()=>null,setItem:()=>{}};
Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true});
test('flow screen takes the shared sector membership and renders separate observation details',()=>{
  const membership={TCB:{id:'demo-bank',name:'Ngân hàng · DEMO',taxonomy:'DEMO',level:'2'}};
  const html=renderToStaticMarkup(<MoneyFlow analyses={[a]} feeds={feeds} settings={defaults} onOpen={()=>{}}
    working={false} pending={0} demo={true} paused={false} onPause={()=>{}} onResume={()=>{}}
    sectorContext={{membership,industryError:''}}/>);
  assert.match(html,/Money Flow Intelligence/);
  assert.match(html,/<option value="demo-bank">Ngân hàng · DEMO<\/option>/);
  assert.match(html,/Tạm dừng phân tích/);
  assert.match(html,/Không có|không có|không định danh/);
  assert.match(html,/Tổ chức\/cá nhân: không có phân loại/);
  assert.match(html,/Kiểm chứng 5\/10\/20\/40/);
});
test('chart exposes structural scale without forcing a range',()=>{const html=renderToStaticMarkup(<Chart a={a}/>);assert.match(html,/Quy mô Wyckoff/);assert.match(html,/Cấu trúc lớn/);assert.match(html,/price-chart/);});
test('direct activity missing stays unknown, observed zeros remain zeros',()=>{const x={...a,feed:{...a.feed,activity:{source:'VNDirect stock_prices',fetchedAt:1,rows:[{date:'2026-10-23',matchedVolume:0,matchedValue:0,putThroughVolume:null,putThroughValue:null}]}}};const html=renderToStaticMarkup(<FlowDetail a={x}/>);assert.match(html,/Khớp lệnh: 0 CP \/ 0 VNĐ/);assert.match(html,/Thỏa thuận: — CP \/ — VNĐ/);});
