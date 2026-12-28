import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {renderToStaticMarkup} from 'react-dom/server';
import {buildMarketMap} from '../src/market-map/engine.mjs';
import {classifyPreset,groupBreadth} from '../src/market-map/presets.mjs';
import {PresetRead} from '../src/market-map/PresetRead.jsx';
import {readGroupMember} from '../src/market-map/group-read.mjs';
import {mapResearchPair,matchesResearchFilter,readResearchMember,researchBreadth} from '../src/market-map/research-filters.mjs';
import {demoIndustryMembership,demoMapSymbols} from '../src/market-map/demo-industry.mjs';
import {DEFAULT_WATCHLIST} from '../src/quant/config';
import {defaults,demoFeeds,type Feed} from '../src/model';

const leader={rs:1,momentum:1,flow:.1,demand:.1,stretch:.6,rvol:.8};
test('separates leadership, earlier leadership with quiet retest, rotation and selling pressure',()=>{
 assert.equal(classifyPreset(leader,[]),'LEADER');
 const rest={...leader,momentum:0,stretch:-.5};
 assert.equal(classifyPreset(rest,[leader]),'REST');
 assert.equal(classifyPreset({...rest,rvol:1.01},[leader]),'MIXED');
 assert.equal(classifyPreset(rest,[rest,rest,rest]),'MIXED');
 assert.equal(classifyPreset({...leader,rs:0},[]),'EARLY');
 assert.equal(classifyPreset({...leader,momentum:-1,flow:-.1,demand:-.2,stretch:-.2},[]),'EXIT');
 assert.equal(classifyPreset({...leader,flow:null},[]),'UNKNOWN');
 assert.equal(classifyPreset(rest,[]),'UNKNOWN');
});
test('prior label and inputs are identical to re-running on prior-day prefix; exact market-map coordinates',()=>{
 const feeds=JSON.parse(fs.readFileSync('docs/entry-audit/provider-sample.json','utf8')).feeds as Record<string,Feed>;
 const symbols=Object.keys(feeds).filter(s=>s!=='VNINDEX');
 const truncated=Object.fromEntries(Object.entries(feeds).map(([s,f])=>[s,{...f,candles:f.candles.slice(0,-1)}]));
 for(const horizon of [20,60,120]){
   const latest=buildMarketMap(feeds,symbols,{},{horizon,asOf:feeds.VNINDEX.sessionDate});
   const earlier=buildMarketMap(truncated,symbols,{},{horizon,asOf:latest.stocks[0].preset.previous.date});
   assert.equal(latest.stocks.length,symbols.length);
   for(const stock of latest.stocks){
     const old=earlier.stocks.find(x=>x.id===stock.id)!;
     assert.deepEqual(stock.preset.previous,old.preset.current);
     assert.deepEqual(stock.research.previous,old.research.current);
     for(const key of ['rs','momentum','flow','demand','stretch','rvol'] as const) assert.equal(stock.preset.current[key],stock[key]);
   }
   if(horizon===20){
     const acb=latest.stocks.find(x=>x.id==='ACB')!;
     assert.equal(acb.preset.current.group,'LEADER');
     assert.equal(acb.preset.changed,true);
     const html=renderToStaticMarkup(<PresetRead stock={acb} horizon={20}/>);
     assert.match(html,/Điều kiện vừa thay đổi/);
     assert.match(html,/Leader đồng thuận/);
   }
 }
});
test('breadth uses comparable current members, tracking arrivals and departures separately',()=>{
 const stock=(a:string,b:string)=>({preset:{current:{group:b},previous:{group:a},changed:a!==b},provisional:false});
 const r=groupBreadth([stock('LEADER','REST'),stock('EARLY','LEADER'),stock('MIXED','EXIT'),stock('UNKNOWN','LEADER')]);
 assert.equal(r.counts.LEADER,2);
 assert.equal(r.incoming,1);assert.equal(r.outgoing,1);assert.equal(r.newExit,1);assert.equal(r.comparable,3);
});

test('a group read shows the actual change and the conditions that turned across the previous market session',()=>{
 const previous={...leader,date:'2026-11-20',rs:-4,momentum:-1,stretch:-.2,group:'MIXED',priorLeaderDates:[]};
 const current={...leader,date:'2026-11-23',rs:-2,group:'EARLY',priorLeaderDates:[]};
 const evidence=readGroupMember({preset:{current,previous}},60);
 assert.equal(evidence.previousAsOf,'2026-11-20');
 assert.match(evidence.reason!,/RS60 -2%.*CMF20.*Giá trên MA20/);
 assert.match(evidence.change,/Chưa đồng thuận → Luân chuyển sớm.*ΔRS5.*Giá vừa lấy lại MA20/);
 const missing=readGroupMember({preset:{current:{...current,flow:null,group:'UNKNOWN'},previous}},60);
 assert.match(missing.missing!,/Thiếu CMF20/);
 assert.match(missing.change,/thiếu đầu vào để xác định chuyển nhóm/);
});

test('default demo has three naturally classified early rotation bank members and a missing denominator member',()=>{
 const feeds=demoFeeds(DEFAULT_WATCHLIST,defaults.bars);
 const result=buildMarketMap(feeds,demoMapSymbols(DEFAULT_WATCHLIST),demoIndustryMembership('3'),{horizon:120,allowDemo:true,asOf:feeds.VNINDEX.sessionDate});
 const bank=result.sectors.find(sector=>sector.id==='demo-bank')!;
 assert.equal(bank.presetN,8);
 assert.equal(bank.members.length,9);
 assert.equal(bank.presetBreadth.counts.EARLY,3);
 assert.equal(bank.presetBreadth.counts.UNKNOWN,1);
 assert.deepEqual(result.stocks.filter(stock=>stock.industry?.id===bank.id&&stock.preset.current.group==='EARLY').map(stock=>stock.symbol),['MBB','VCB','CTG']);
 assert.match(result.missing.BID,/Mẫu DEMO chưa có nến ngày/);
});

test('research filters may overlap without changing MAP-1 membership and exclude insufficient volume from coverage',()=>{
 const days=Array.from({length:56},(_,i)=>({time:i,open:100+i,high:102+i,low:99+i,close:101+i,volume:10000}));
 const start={date:'2026-11-01',rs:1,momentum:1,flow:.1,demand:.1,stretch:.25};
 const trail=Array.from({length:7},(_,i)=>({...start,date:`2026-11-0${i+1}`,stretch:i===5?-.1:.25}));
 const band={squeeze:true,width:.038,percentile:10,ratio:.63};
 const stock={research:mapResearchPair(trail,days,band),preset:{current:{group:'MIXED'}}};
 assert.deepEqual(stock.research.current.evidence,{leader:true,recovery:true,base:true,momentum:true});
 assert.equal(stock.preset.current.group,'MIXED');
 assert.equal(matchesResearchFilter(stock,'recovery'),true);
 assert.match(readResearchMember(stock,'recovery',20).reason,/2026-11-06.*RS20.*CMF20.*Giá\/MA20.*RVOL20/);
 const halted={research:mapResearchPair(trail,[...days.slice(0,-1),{...days.at(-1)!,volume:0}],band)};
 assert.deepEqual(halted.research.current.evidence,{leader:null,recovery:null,base:null,momentum:null});
 assert.deepEqual(researchBreadth([stock,halted]).recovery,{eligible:1,matched:1,comparable:1,incoming:1,outgoing:0});
});
