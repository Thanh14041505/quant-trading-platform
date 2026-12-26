import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defaults,type Analysis,type Feed} from '../src/model';
import {developmentPick,profileIds,profileKey,profileMatch,profileTrials,studyCutoff,studySymbol,type RuleProfile} from '../src/strategy-lab/profiles';
const {feeds}=JSON.parse(readFileSync('docs/entry-audit/provider-sample.json','utf8')) as {feeds:Record<string,Feed>};
const stock=feeds.ACB,bench=feeds.VNINDEX,cut=studyCutoff(bench);
test('unique supported rule and timeframe combinations',()=>{
  for(const frame of ['D','W'] as const)assert.equal(new Set(profileIds(frame)).size,profileIds(frame).length);
  assert.ok(profileIds('D').includes('DG_W'));assert.ok(!profileIds('W').includes('DG_W'));
});
test('holdout results cannot change winner and tiny development samples do not qualify',()=>{
  const r={id:'MA_FLOW',frame:'D',trainMean:1,trainTrades:20,trainReturn:1,net:-10} as RuleProfile;
  assert.equal(developmentPick([r,{...r,trainMean:0.5,net:900},{...r,trainTrades:19,trainMean:10}],20),r);
});
test('profile needs an exact fresh trigger and unchanged historical feeds',()=>{
  const trim=(f:Feed)=>({...f,candles:f.candles.slice(-240)});
  const f=trim(stock),bm=trim(bench),p=studySymbol('ACB',f,bm,defaults,'live',cut);
  assert.equal(p.rows.length,profileTrials);
  assert.equal(studySymbol('ACB',f,bm,defaults,'live',cut,p),p);
  const base=p.rows.find(r=>r.id==='MA_FLOW'&&r.frame==='D')!;
  const profile={...p,pick:{id:base.id,frame:base.frame},rows:[{...base,evidenceCode:undefined,evidence:'ỨNG VIÊN KIỂM TRA THÊM'}]};
  const read=(date:string)=>({ready:true,trigger:true,timing:{signalDate:date}});
  const analysis=(date:string)=>({row:{symbol:'ACB'},feed:f,smartSnapshot:{reads:{D:{MA_FLOW:read(date)},W:{}}}} as unknown as Analysis);
  assert.ok(profileMatch(analysis(f.sessionDate),profile,bm,p.key).alert);
  assert.ok(profileMatch(analysis(f.sessionDate),{...profile,rows:[{...base,evidence:'DƯƠNG TRÊN TEST',evidenceCode:'POSITIVE'}]},bm,p.key).alert);
  assert.ok(!profileMatch(analysis(f.sessionDate),{...profile,rows:[{...base,evidence:'DƯƠNG TRÊN TEST',evidenceCode:'SMALL'}]},bm,p.key).alert);
  assert.ok(!profileMatch(analysis(cut),profile,bm,p.key).alert);
  assert.ok(!profileMatch(analysis(f.sessionDate),profile,{...bm,source:'revised'},p.key).alert);
  assert.ok(!profileMatch(analysis(f.sessionDate),profile,bm,profileKey(defaults,'demo')).alert);
  const revised={...f,candles:f.candles.map((b,i)=>i===10?{...b,volume:b.volume+1}:b)};
  assert.ok(!profileMatch({...analysis(f.sessionDate),feed:revised},profile,bm,p.key).alert);
  assert.ok(!profileMatch(analysis(f.sessionDate),{...profile,rows:[{...base,evidenceCode:undefined,evidence:'MẪU NHỎ'}]},bm,p.key).alert);
});

test('Đo đường vốn train không thay lựa chọn hoặc sửa kết quả test',()=>{
 const trim=(f:Feed)=>({...f,candles:f.candles.slice(-240)});
 const f=trim(stock),bm=trim(bench),ends:number[]=[];
 const base=studySymbol('ACB',f,bm,defaults,'live',cut);
 const audit=studySymbol('ACB',f,bm,defaults,'live',cut,undefined,undefined,c=>ends.push(c.at(-1)!.time));
 assert.equal(ends.length,profileTrials);
 assert.deepEqual(audit.rows,base.rows);
 assert.deepEqual(audit.pick,base.pick);
 assert.ok(ends.every(t=>t<f.candles.at(-1)!.time));
});
