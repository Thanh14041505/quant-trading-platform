import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {wantsTrend} from '../src/alpha/trend-matrix';
import {defaults} from '../src/model';
import type {Analysis} from '../src/model';
import {settingsKey} from '../src/desk/settings-key';
import TrendMatrix from '../src/recommend/TrendMatrix';
import type {RecommendReport} from '../src/recommend/engine';

test('TREND-1 · chỉ tính ma trận xu hướng khi có nơi dùng',()=>{
 assert.equal(defaults.alphaTrend,false);
 assert.equal(wantsTrend(defaults),false);
 assert.equal(wantsTrend({alphaTrend:true}),true);
 // Thang tỷ trọng cần trạng thái D và W để chọn mã dẫn dắt.
 assert.equal(wantsTrend({alphaExposure:true}),true);
 assert.equal(wantsTrend({alphaTrend:false,alphaExposure:false}),false);
});

test('TREND-1 · bật cờ làm đổi khóa cài đặt nên pipeline tính lại toàn bộ kết quả',()=>{
 assert.notEqual(settingsKey({...defaults,alphaTrend:true}),settingsKey(defaults));
});

const read={state:'BASE',since:null,ageBars:0,capped:false,changedRecently:false,evidence:[]};
const row=(symbol:string,trendMatrix?:unknown)=>({row:{symbol},trendMatrix}) as unknown as Analysis;
const report={alpha:new Map()} as unknown as RecommendReport;

test('TREND-1 · panel báo chưa tính thay vì hiện bảng toàn chữ «Thiếu»',()=>{
 const html=renderToStaticMarkup(<TrendMatrix analyses={[row('AAA'),row('BBB')]} report={report}/>);
 assert.match(html,/Chưa tính ma trận xu hướng/);
 assert.doesNotMatch(html,/<table/);
});

test('TREND-1 · có dữ liệu thì hiện bảng; mã nào thiếu thì ghi Thiếu',()=>{
 const html=renderToStaticMarkup(<TrendMatrix analyses={[row('AAA',{D:read,W:read,M:read}),row('BBB')]} report={report}/>);
 assert.match(html,/<table/);
 assert.doesNotMatch(html,/Chưa tính ma trận xu hướng/);
 assert.match(html,/Thiếu/);
});
