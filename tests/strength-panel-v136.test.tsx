import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {StrengthPanel,StrengthCell} from '../src/StrengthPanel';
import {strengthScore} from '../src/strength';
import type {Analysis} from '../src/model';
import type {Candle} from '../src/quant/types';
test('detail exposes actual metrics, weighted contributions and separate checklist without presenting score as buy permission',()=>{
 const candles:Candle[]=Array.from({length:220},(_,i)=>({time:Date.parse('2025-01-01')/1000+i*86400,open:20000+i*15,close:20010+i*15,high:20030+i*15,low:19990+i*15,volume:2e6}));
 const strength=strengthScore(candles,candles,{stockAt:Date.parse('2026-10-27T18:00:00+07:00'),benchmarkAt:Date.parse('2026-10-27T18:00:00+07:00')});
 const a={strength,row:{symbol:'AAA',status:'OK'},feed:{source:'TEST SYNTHETIC',fetchedAt:Date.parse('2026-10-27T18:00:00+07:00')},action:'CHỜ',reason:'Chờ vùng mua.',primaryId:'MA_RETEST',playbooks:[{id:'MA_RETEST',name:'MA retest',score:100}]} as Analysis;
 const html=renderToStaticMarkup(<StrengthPanel a={a} cohort={[a]} working={true}/>);
 for(const text of ['STRENGTH-1','RS20','RS60','Xu hướng giá','Hành vi giá–volume','Khả năng giữ giá','Thanh khoản','Khoản trừ','không đồng nghĩa mua ngay','100/100','hạng 1/1','tạm thời','định giá doanh nghiệp'])assert.ok(html.includes(text),text);
 assert.ok(html.includes('0 điểm, không phân bổ lại trọng số'));
 const missing={...a,strength:{...strength,score:null}};
 const empty=renderToStaticMarkup(<StrengthCell a={missing}/>);
 assert.ok(empty.includes('Chưa đủ dữ liệu'));assert.ok(empty.includes('—'));assert.ok(!empty.includes('>0<'));
});
