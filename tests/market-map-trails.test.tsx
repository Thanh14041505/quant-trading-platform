import assert from 'node:assert/strict';
import test from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {alignTrail, TrailLayer} from '../src/market-map/TrailLayer.jsx';
import {buildMarketMap} from '../src/market-map/engine.mjs';

const sessions=['2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-07','2026-12-08','2026-12-09'];
const trace=sessions.map((date,i)=>({date,rs:i,momentum:2*i}));
type Trace=typeof trace[number];
const project=(point:Trace)=>({x:point.rs,y:point.momentum});
const samples=alignTrail(trace,sessions,project);
const identity=(value:number)=>value;

test('all drawable traces render without hover and turning the overlay off removes them',()=>{
 const trails=[
  {id:'BANK',color:'#4dd6a6',samples},
  {id:'STEEL',color:'#74bfff',samples},
  {id:'NO_HISTORY',color:'#a4adc3',samples:[null,null,null,null,null,samples.at(-1)]},
 ];
 const render=(enabled:boolean,highlight:string|null=null)=>renderToStaticMarkup(<svg>
  <TrailLayer trails={trails} x={identity} y={identity} highlight={highlight} clipId="market" enabled={enabled}/>
 </svg>);
 const noHover=render(true);
 assert.match(noHover,/pointer-events="none" aria-hidden="true"/);
 assert.match(noHover,/data-map-trail="BANK"/);
 assert.match(noHover,/data-map-trail="STEEL"/);
 assert.doesNotMatch(noHover,/data-map-trail="NO_HISTORY"/);
 assert.equal([...noHover.matchAll(/<circle /g)].length,10);
 assert.equal(render(false),'<svg></svg>');
 const emphasized=render(true,'BANK');
 assert.ok(emphasized.indexOf('data-map-trail="BANK"')>emphasized.indexOf('data-map-trail="STEEL"'));
 assert.match(emphasized,/data-map-trail="BANK"><path[^>]+stroke-opacity="0.93"/);
});

test('an unavailable session breaks the path while Friday and Monday are adjacent trading sessions',()=>{
 const available=trace.filter(point=>point.date!=='2026-12-03')
  .map(point=>point.date==='2026-12-08'?{...point,momentum:NaN}:point);
 const aligned=alignTrail(available,sessions,project);
 assert.deepEqual(aligned.map((point:{date:string}|null)=>point?.date??null),
  ['2026-12-02',null,'2026-12-04','2026-12-07',null,'2026-12-09']);
 const html=renderToStaticMarkup(<svg>
  <TrailLayer trails={[{id:'BANK',color:'#4dd6a6',samples:aligned}]} x={identity} y={identity}
   highlight={null} clipId="market" enabled/>
 </svg>);
 assert.match(html,/d="M1\.00,2\.00 M3\.00,6\.00 L4\.00,8\.00 M6\.00,12\.00"/);
});

test('the worker model supplies the exact current six benchmark sessions to stock and sector plots',()=>{
 const marketDays=Array.from({length:60},(_,i)=>new Date(Date.UTC(2026,9,1+i)))
  .filter(day=>![0,6].includes(day.getUTCDay())).map(day=>day.toISOString().slice(0,10));
 const candles=marketDays.map((day,i)=>({time:Date.parse(day+'T07:00:00+07:00')/1000,
  open:10_000+i,high:10_010+i,low:9_990+i,close:10_002+i,volume:1000}));
 const feed={candles,source:'VNDirect'};
 const membership={AAA:{id:'BANK',name:'Ngân hàng'},BBB:{id:'BANK',name:'Ngân hàng'}};
 const map=buildMarketMap({VNINDEX:feed,AAA:feed,BBB:feed},['AAA','BBB'],membership,{minMembers:2,asOf:marketDays.at(-1)});
 assert.deepEqual(map.trailSessions,marketDays.slice(-6));
 assert.deepEqual(map.stocks[0].trail.map(point=>point.date),map.trailSessions);
 assert.deepEqual(map.sectors[0].trail.map((point:{date:string})=>point.date),map.trailSessions);
});
