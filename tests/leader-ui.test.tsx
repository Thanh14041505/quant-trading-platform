import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {UnlockSection} from '../src/decision/UnlockSection';
import type {Feed,Analysis} from '../src/model';

test('RS hiện 15 mã đầu, đếm đủ kết quả và không bù mã thiếu dữ liệu',()=>{
  const feed=(slope:number):Feed=>({
    source:'demo',cached:false,fetchedAt:Date.UTC(2026,11,1),sessionDate:'2026-11-30',
    candles:Array.from({length:260},(_,i)=>{
      const close=50000+i*slope;
      return {time:1700000000+i*86400,open:close,high:close+100,low:close-100,close,volume:1000000};
    }),
  });
  const feeds:Record<string,Feed>={VNINDEX:feed(-100)};
  const analyses=Array.from({length:17},(_,i)=>{
    const symbol='A'+(10+i);
    if(i<16)feeds[symbol]=feed(100);
    return {row:{symbol}} as Analysis;
  });
  const render=(rows:Analysis[])=>renderToStaticMarkup(
    <UnlockSection analyses={rows} feeds={feeds} minValue={0} onOpen={()=>{}}/>
  );
  const html=render(analyses);
  assert.match(html,/Xem cả 16 mã/);
  assert.equal(html.match(/class="ov-link"/g)?.length,15);
  assert.equal(render(analyses.slice(14)).match(/class="ov-link"/g)?.length,2);
});
