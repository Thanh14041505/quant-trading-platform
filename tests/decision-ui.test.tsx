import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {DecisionRunPanel} from '../src/decision/DecisionRunPanel';
import {scanSnapshot} from '../src/decision/snapshot';
import {buildDecisionRun} from '../src/decision/record';
import {defaults} from '../src/model';
test('decision UI makes unfinished analysis explicit rather than displaying a raw buy',()=>{
 const html=renderToStaticMarkup(<DecisionRunPanel/>);
 assert.match(html,/Chờ hoàn thành phân tích/);
 assert.doesNotMatch(html,/Có thể mua T\+.*0/);
});
test('decision UI renders coverage, unknown data and a separate revision journal context',()=>{
 const snapshot=scanSnapshot({},['ACB'],defaults,'demo',Date.parse('2026-10-23T17:00:00+07:00'));
 const run=buildDecisionRun(snapshot,[],new Map(),defaults,new Map(),{ACB:'Không có giá'});
 const html=renderToStaticMarkup(<DecisionRunPanel run={run}/>);
 assert.match(html,/DEMO/);
 assert.match(html,/1 mã · 0 ứng viên/);
 assert.match(html,/Không có giá/);
 assert.match(html,/Thiếu dữ liệu/);
 assert.match(html,/Xuất quyết định JSON/);
});
