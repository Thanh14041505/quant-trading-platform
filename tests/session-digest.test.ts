import test from 'node:test';
import assert from 'node:assert/strict';
import {digestChanges,type CloseDigest} from '../src/overview/session-digest';

test('bản tin đối chiếu hỗ trợ cũ và phân biệt dữ liệu thiếu với đảo chiều thật',()=>{
 const prior:CloseDigest={id:'old',day:'2026-12-24',observedAt:1,cohort:'FPT,SSI',market:'BEAR',
  ranks:{'Ngân hàng':3},symbols:{FPT:{eligible:false,close:12,support:11,foreign:-10},
   SSI:{eligible:null,close:7,support:6,foreign:null}}};
 const now:CloseDigest={...prior,id:'new',day:'2026-12-25',market:'NEUTRAL',ranks:{'Ngân hàng':1},
  symbols:{FPT:{eligible:true,close:10,support:9,foreign:50},SSI:{eligible:true,close:7,support:6,foreign:-1}}};
 assert.deepEqual(digestChanges(prior,now),{newlyEligible:['FPT'],breaks:[{symbol:'FPT',support:11}],
  foreign:[{symbol:'FPT',positive:true}],ranks:[{name:'Ngân hàng',from:3,to:1}],market:{from:'BEAR',to:'NEUTRAL'}});
});
