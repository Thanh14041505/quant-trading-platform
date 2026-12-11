import assert from 'node:assert/strict';
import test from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import type {Analysis} from '../src/model';
import type {Candle} from '../src/quant/types';
import {WyckoffPhasePanel} from '../src/strategy-lab/WyckoffPhasePanel';
import {WyckoffPlot} from '../src/strategy-lab/WyckoffPlot';
import type {WyckoffPhaseRead} from '../src/strategy-lab/wyckoff-phase';
import {matchesView} from '../src/views';

const day=(d:string)=>Date.parse(d+'T12:00:00+07:00')/1000;
const current='2026-12-11';
const prior='2026-12-10';
const start='2026-12-09';
const read:WyckoffPhaseRead={
  asOf:day(current),phase:'C',phaseAt:day(current),bias:'ACCUMULATION',status:'ACTIVE',
  range:{low:10_000,high:11_000,from:day(start),knownAt:day(prior),tolerance:100},
  events:[{kind:'RANGE',phase:'B',time:day(prior),knownAt:day(prior),price:10_500,rvol:1},
    {kind:'SPRING',phase:'C',time:day(current),knownAt:day(current),price:9_950,rvol:.8}],
  summary:'Spring đang chờ test lại.',next:'Chờ test lại nền.',
  invalidation:{price:9_900,direction:'BELOW'},
};

test('Scanner uses active, same-session Wyckoff phase from the worker and suppresses stale or ended states',()=>{
  const basis={provisional:false,needsRefresh:false,lastClosedSession:current,benchmarkSession:current,benchmarkNeedsRefresh:false};
  const a={wyckoffPhase:read,feed:{sessionDate:current},priceBasis:basis} as Analysis;
  for(const id of ['wyckoff:C','wyckoff:acc-c'])assert.equal(matchesView(a,id),true);
  for(const id of ['wyckoff:D','wyckoff:acc-d','wyckoff:risk'])assert.equal(matchesView(a,id),false);
  assert.equal(matchesView({...a,wyckoffPhase:{...read,status:'INVALIDATED'}},'wyckoff:C'),false);
  assert.equal(matchesView({...a,priceBasis:{...basis,benchmarkSession:'2026-12-14'}},'wyckoff:C'),false);
  assert.equal(matchesView({...a,priceBasis:{...basis,provisional:true}},'wyckoff:C'),false);
  assert.equal(matchesView({...a,wyckoffPhase:{...read,bias:'DISTRIBUTION'}},'wyckoff:risk'),true);
});

test('Ticker phase panel shows confirmation dates, price to watch and unobserved steps',()=>{
  const html=renderToStaticMarkup(<WyckoffPhasePanel read={read} symbol="AAA" onChart={()=>{}}/>);
  assert.match(html,/Pha C · Đang theo dõi/);
  assert.match(html,/Chưa ghi nhận/);
  assert.match(html,/Spring đang chờ test lại/);
  assert.match(html,/Vô hiệu khi đóng dưới/);
  assert.match(html,/Hiện pha trên biểu đồ/);
  assert.match(html,/Ice \/ Creek/);
});

test('Chart does not paint phases before their known date or continue an ended phase',()=>{
  const bars=[start,prior,current,'2026-12-14','2026-12-15'].map(date=>({time:day(date),open:100,high:110,low:90,close:105,volume:1000} as Candle));
  const render=(data:WyckoffPhaseRead,shown:Candle[])=>renderToStaticMarkup(<svg><WyckoffPlot read={data}
    bars={shown} left={0} right={100} y={value=>120-value/100} top={0} clip="url(#test)"/></svg>);
  const past=render(read,bars.slice(0,2));
  assert.match(past,/data-wyckoff-phase="B"/);
  assert.doesNotMatch(past,/data-wyckoff-phase="C"/);
  const ended=render({...read,status:'INVALIDATED',asOf:bars[4].time,endedAt:bars[3].time},bars);
  assert.match(ended,/data-wyckoff-phase="C".*?x="40".*?width="40"/);
});
