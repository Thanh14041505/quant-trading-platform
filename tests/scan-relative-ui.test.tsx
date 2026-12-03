import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {sortAnalyses} from '../src/scanner-sort';
import type {Analysis} from '../src/model';
import {ScanRelativeCell,ScanRelativeEvidence} from '../src/workspace/ScanRelativeEvidence';
import type {ScanRelativeHorizon,ScanRelativeRow} from '../src/workspace/scan-relative';

const metric:ScanRelativeHorizon={from:'2026-11-03',to:'2026-12-03',stockReturnPct:20,universeReturnPct:4,
  excessPp:16,beatingDays:4,downDays:{count:1,nonNegative:1,beating:1,stockReturnPct:1,universeReturnPct:-3,excessPp:4}};
const legacy:ScanRelativeRow={symbol:'AAA',peers:4,horizons:{5:metric,10:metric}};

test('legacy saved relative rows keep original 5/10 evidence and show 20 as unavailable',()=>{
  const html=renderToStaticMarkup(<><ScanRelativeCell row={legacy}/><ScanRelativeEvidence row={legacy}/></>);
  assert.match(html,/5 phiên/);
  assert.match(html,/10 phiên/);
  assert.match(html,/20 phiên · —/);
  assert.match(html,/Bản lưu cũ có thể chỉ có 5 và 10 phiên/);
});

test('Scanner sorts 20-session excess before shorter results or technical strength',()=>{
  const analysis=(symbol:string,score:number)=>({row:{symbol},score,feed:{candles:[]}} as unknown as Analysis);
  const abc=analysis('AAA',100),bcd=analysis('BBB',1),cde=analysis('CCC',4);
  const relative={AAA:legacy,BBB:{...legacy,symbol:'BBB',horizons:{...legacy.horizons,20:{...metric,excessPp:-1,peers:3}}},
    CCC:{...legacy,symbol:'CCC',horizons:{...legacy.horizons,20:{...metric,excessPp:16,peers:3}}}};
  const sorted=[abc,bcd,cde].sort((a,b)=>sortAnalyses(a,b,'scan20','all',new Map(),undefined,relative));
  assert.deepEqual(sorted.map(row=>row.row.symbol),['CCC','BBB','AAA']);
});
