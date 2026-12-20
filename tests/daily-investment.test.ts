import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,type Feed} from '../src/model';
import {scanSnapshot} from '../src/decision/snapshot';
import {buildDecisionRun} from '../src/decision/record';
import {horizonResearch,horizonRevision} from '../src/decision/horizons';
import {dailyCoverage,dailyReport,dailyCsv} from '../src/overview/daily-report';

const day='2026-12-11',clock=Date.parse(day+'T16:30:00+07:00');
const feed:Feed={candles:[],source:'VNDirect',sessionDate:day,fetchedAt:clock,cached:false,priceBasis:'ADJUSTED_OHLC',unit:'VND'};
const feeds={VNINDEX:{...feed,priceBasis:'INDEX_RAW' as const,unit:'INDEX_POINTS' as const},VNM:feed,SSI:{...feed,sessionDate:'2026-12-10'}};

test('daily coverage preserves unknown boards, mismatched sessions and incomplete analyses',()=>{
 const summary=dailyCoverage(['VNM','SSI','HPG','VNM','VNINDEX'],feeds,day,new Set(['VNM','SSI']),{VNM:'HOSE'});
 assert.deepEqual(summary.boards,[
  {board:'Chưa rõ sàn',requested:2,received:1,sameDay:0,analyzed:0},
  {board:'HOSE',requested:1,received:1,sameDay:1,analyzed:1},
 ]);
 assert.deepEqual(summary.basis,[['ADJUSTED_OHLC',1]]);
});

test('exports link only a matching research revision and preserve all five horizon identities',()=>{
 const snap=scanSnapshot(feeds,['VNM'],defaults,'live',clock);
 const run=buildDecisionRun(snap,[],new Map(),defaults,new Map(),{VNM:'=missing'});
 const profiles=horizonResearch({analyses:[],scope:['VNM'],feeds,day,clock,mode:'live',
  technical:[],combined:[],nearValue:[],bases:[],financials:{}});
 const horizon=horizonRevision(snap,profiles,clock+1);
 assert.equal(dailyReport(run,{...horizon,parentRevision:'another'}).horizons,null);
 const exportFile=dailyReport(run,horizon);
 assert.equal(exportFile.decision,run);
 assert.equal(exportFile.horizons,horizon);
 const csv=dailyCsv(exportFile);
 assert.equal(csv.split('\r\n').length,6);
 for(const r of [...run.records,...horizon.records])assert.ok(csv.includes('"'+r.id+'"'));
 assert.ok(csv.includes('"HYPOTHETICAL"')&&csv.includes('"RESEARCH"'));
 assert.ok(csv.includes('"\'=missing"'));
 assert.ok(!csv.includes('"READY"'));
});
