import assert from 'node:assert/strict';
import test from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {FormationDetail, FormationOverlay, formationPrices, formationStart} from '../src/structure/FormationOverlay';
import type {ChartFormation} from '../src/structure/FormationOverlay';

const plot = {x:(n:number)=>n*8,y:(n:number)=>200-n/100,first:0,last:30,left:0,right:245,top:0,bottom:200,clipPath:'url(#plot)'};
const left={i:3,price:10_000},bowl={i:11,price:7_000},right={i:19,price:9_800},handle={i:25,price:9_100};
const cup: ChartFormation = {
  name:'Cốc tay cầm · tiếp tăng',state:'Đang tạo',phase:'FORMING',family:'CUP_HANDLE',
  points:[3,11,19,25],anchors:[{...left,label:'Miệng trái'},{...bowl,label:'Đáy cốc',kind:'L'},{...right,label:'Miệng phải'},{...handle,label:'Đáy tay cầm',kind:'L'}],
  level:10_000,target:12_800,stop:9_100,
  geometry:{lines:[{role:'cup',points:[left,bowl,right]},{role:'handle',points:[right,handle]}]},
  evidence:{cupDepthPct:28,handleRetracePct:25},
};

test('cup interpolates through real rim and bottom anchors while its handle draws separately', () => {
  const html=renderToStaticMarkup(<svg><FormationOverlay shape={cup} {...plot}/></svg>);
  assert.match(html,/<path data-role="cup" d="M 24 100 C .* 88 130 C .* 152 102"/);
  assert.match(html,/<polyline data-role="handle" points="152,102 200,109"/);
  assert.match(html,/Đáy cốc/);
  assert.doesNotMatch(html,/Vai trái/);
  assert.ok(formationPrices(cup,true,0,30).includes(12_800));
  assert.ok(!formationPrices(cup,false,0,30).includes(12_800));
});

test('the cup overlay distinguishes a lower handle level from the two-rim confirmation', () => {
  const shape: ChartFormation = {...cup,
    evidence:{...cup.evidence,handleResistance:right.price},
    geometry:{lines:[...cup.geometry!.lines,
      {role:'handle-resistance',points:[right,{i:30,price:right.price}]},
      {role:'trigger',points:[{i:19,price:cup.level},{i:30,price:cup.level}]},
    ]},
  };
  const html=renderToStaticMarkup(<><svg><FormationOverlay shape={shape} {...plot}/></svg><FormationDetail shape={shape}/></>);
  assert.match(html,/<polyline data-role="handle-resistance" points="152,102 240,102"/);
  assert.match(html,/<polyline data-role="trigger" points="152,100 240,100"/);
  assert.match(html,/<dt>Mốc vượt hai vành<\/dt><dd>10<\/dd>/);
  assert.match(html,/<dt>Cản tay cầm<\/dt><dd>9,8<\/dd>/);
});

test('pole, boundaries and dynamic breakout stay separate and retain engine direction', () => {
  const flag: ChartFormation={...cup,name:'Cờ tăng · tiếp diễn',family:'FLAG',phase:'BREAKOUT_UNCONFIRMED',
    level:10_000,breakoutIndex:30,breakoutTime:1796342400,knownTime:1796256000,rvol:1.02,volumeThreshold:1.1,
    geometry:{lines:[{role:'pole',points:[{i:0,price:7_000},right]},
      {role:'upper',points:[{i:20,price:10_500},{i:30,price:10_000}]},
      {role:'lower',points:[{i:20,price:9_000},{i:30,price:8_500}]}]},
  };
  const html=renderToStaticMarkup(<><svg><FormationOverlay shape={flag} {...plot}/></svg><FormationDetail shape={flag}/></>);
  assert.match(html,/<polyline data-role="pole"/);
  assert.match(html,/<polyline data-role="upper" points="160,95 240,100"/);
  assert.match(html,/<polyline data-role="lower" points="160,110 240,115"/);
  assert.match(html,/<circle data-role="breakout" cx="240" cy="100"/);
  assert.doesNotMatch(html,/data-role="trigger"/);
  assert.match(html,/Đã phá mốc · chờ xác nhận/);
  assert.match(html,/1,02× nền · ngưỡng 1,1×/);
  assert.equal(formationStart(flag),0);
});
