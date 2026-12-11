import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {MoneyFlow,FlowDetail} from '../src/money-flow/MoneyFlow';
import {Chart} from '../src/Chart';
import {analyze,demoFeeds,defaults} from '../src/model';
import {scanRelative} from '../src/workspace/scan-relative';
import {createScanPeerGroups} from '../src/workspace/scan-peer-groups';
import {sectorWave} from '../src/workspace/sector-wave';
const feeds=demoFeeds(['TCB'],400),a=analyze('TCB',feeds.TCB,feeds.VNINDEX,defaults,true,true);
const storage={getItem:()=>null,setItem:()=>{}};
Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true});
test('flow screen takes the shared sector membership and renders separate observation details',()=>{
  const membership={TCB:{id:'demo-bank',name:'Ngân hàng · DEMO',taxonomy:'DEMO',level:'2'}};
  const scope=['TCB'];
  const scanStrength=scanRelative(feeds,scope);
  const peerGroups=createScanPeerGroups(feeds,scope,scanStrength,membership);
  const html=renderToStaticMarkup(<MoneyFlow analyses={[a]} feeds={feeds} settings={defaults} onOpen={()=>{}}
    working={false} pending={0} demo={true} paused={false} onPause={()=>{}} onResume={()=>{}}
    scope={scope} scanStrength={scanStrength} peerGroups={peerGroups}
    sectorContext={{membership,industryError:'',bySymbol:{TCB:{industry:membership.TCB}},wave:sectorWave(feeds,scope,[],{mode:'demo'})}}/>);
  assert.match(html,/Độ bền dòng tiền/);
  assert.match(html,/<option value="demo-bank">Ngân hàng · DEMO<\/option>/);
  assert.match(html,/Tạm dừng phân tích/);
  assert.match(html,/Khối ngoại/);
  assert.match(html,/GTGD khớp lệnh/);
  assert.match(html,/Bằng chứng dòng tiền TCB/);
  assert.match(html,/Tổ chức\/cá nhân: không có phân loại/);
  assert.match(html,/Kiểm chứng 5\/10\/20\/40/);
  assert.doesNotMatch(html,/type="file"|Thử mẫu order flow|CVD · VWAP/);
});
test('chart exposes structural scale and explains its default volume colors',()=>{
  const html=renderToStaticMarkup(<Chart a={a}/>);
  assert.match(html,/Quy mô Wyckoff/);
  assert.match(html,/Cấu trúc lớn/);
  assert.match(html,/aria-label="Đọc màu khối lượng VSA"/);
  assert.match(html,/data-vsa-volume="(?:LOW|NORMAL|HIGH|ULTRA)"/);
});
test('direct activity missing stays unknown, observed zeros remain zeros',()=>{const x={...a,feed:{...a.feed,activity:{source:'VNDirect stock_prices',fetchedAt:1,rows:[{date:'2026-10-23',matchedVolume:0,matchedValue:0,putThroughVolume:null,putThroughValue:null}]}}};const html=renderToStaticMarkup(<FlowDetail a={x}/>);assert.match(html,/Khớp lệnh: 0 CP \/ 0 VNĐ/);assert.match(html,/Thỏa thuận: — CP \/ — VNĐ/);});
test('flow detail shows the directly sourced session average only for an aligned match',()=>{
  const row={date:a.feed.sessionDate,matchedVolume:1000,matchedValue:42_500_000,putThroughVolume:2000,putThroughValue:120_000_000};
  const feed={...a.feed,activity:{source:'VNDirect stock_prices',fetchedAt:a.feed.fetchedAt,rows:[row]}};
  const aligned=renderToStaticMarkup(<FlowDetail a={{...a,feed}}/>);
  assert.match(aligned,/Giá bình quân khớp lệnh phiên .* là <b>42[.,]50 nghìn VNĐ\/cp<\/b> tại lúc tải · VNDirect stock_prices/);
  const stale={...feed,activity:{...feed.activity,rows:[{...row,date:'2020-01-02'}]}};
  assert.doesNotMatch(renderToStaticMarkup(<FlowDetail a={{...a,feed:stale}}/>),/Giá bình quân khớp lệnh phiên/);
});
