import assert from 'node:assert/strict';
import test from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import type {Candle} from '../src/quant/types';
import {VsaVolumeGuide} from '../src/strategy-lab/VsaVolumeGuide';
import {readVsaCandle} from '../src/strategy-lab/vsa-context';

const bars:Candle[]=Array.from({length:21},(_,i)=>({
  time:Date.UTC(2026,0,i+1)/1000,open:10_000,high:10_300,low:9_900,close:10_200,volume:100_000,
}));

test('chart explains all VSA colors and marks an unreadable session separately',()=>{
  const {time}=bars.at(-1)!;
  const html=renderToStaticMarkup(<VsaVolumeGuide time={time} read={null}/>);
  for(const label of ['Xanh lam','Xám sáng','Vàng','Hồng','Xám mờ'])assert.match(html,new RegExp(label));
  assert.match(html,/data-vsa-tier="UNRATED"/);
  assert.match(html,/chưa có nến D đã chốt/);
});

test('chart keeps the historical tier accurate when relative volume is close to a boundary',()=>{
  const past={...bars.at(-1)!,high:10_200,volume:179_995};
  const read=readVsaCandle([...bars.slice(0,-1),past],20);
  const html=renderToStaticMarkup(<VsaVolumeGuide time={past.time} read={read}/>);
  assert.match(html,/data-vsa-tier="HIGH"/);
  assert.match(html,/Cao · &lt; 1,800× KL nền/);
  assert.match(html,/Khớp nhiều, biên độ xấp xỉ nền hoặc hẹp hơn/);
});
