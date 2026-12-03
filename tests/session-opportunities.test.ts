import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze,demoFeeds,defaults} from '../src/model';
import type {Analysis,Ticket} from '../src/model';
import type {TplusExecution} from '../src/recommend/engine';
import {shortRadar,type ShortRadarRead} from '../src/recommend/short-radar';
import {buildSessionOpportunities,sessionEntry} from '../src/recommend/session-opportunities';
import {scanRelative} from '../src/workspace/scan-relative';
import {sortAnalyses} from '../src/scanner-sort';
import {screenFromHash} from '../src/workspace/ui-state';

const feeds = demoFeeds(['ACB','FPT','HPG','MWG','SSI','TCB','VCB','VNM'],400);
const symbols=Object.keys(feeds).filter(s=>s!=='VNINDEX');
const relative=scanRelative(feeds,symbols);
const base=analyze('ACB',feeds.ACB,feeds.VNINDEX,defaults,true);
const radar = shortRadar(undefined,undefined);
const execution = (status:TplusExecution['status']):TplusExecution=>({status,gates:[]});
const make = (symbol:string, decision:Analysis['decision']='WAIT_SETUP'):Analysis=>({...base,row:{...base.row,symbol},decision,ticket:null});
const state = (value:ShortRadarRead['state']):ShortRadarRead => ({...radar,state:value});

test('focus is capped at five and starts with existing buy and probe records',()=>{
 const rows = symbols.map(s=>make(s));
 const exec = new Map([['MWG',execution('READY')],['FPT',execution('PROBE')]]);
 const radar = new Map<string,ShortRadarRead>(symbols.map(s=>[s,state('PREPARING')]));
 const result=buildSessionOpportunities(rows,radar,relative.rows,exec);
 assert.equal(result.focus.length,5);
 assert.deepEqual(result.focus.slice(0,2).map(row=>row.analysis.row.symbol),['MWG','FPT']);
 assert.equal(result.buy,1);
 assert.equal(result.probe,1);
 assert.equal(result.watch,symbols.length-2);
});

test('radar and scanner buy cannot upgrade an execution wait or fill the list with extended names',()=>{
 const rows = [make('ACB','BUY_NOW'),make('FPT','WAIT_PRICE'),make('HPG','BLOCKED')];
 const exec = new Map(rows.map(a=>[a.row.symbol,execution('WAIT')]));
 const radars = new Map([['ACB',state('HEATING')],['FPT',state('EXTENDED')],['HPG',state('THIN')]]);
 const queue=buildSessionOpportunities(rows,radars,relative.rows,exec);
 assert.equal(queue.buy,0);
 assert.equal(queue.probe,0);
 assert.equal(queue.extended,1);
 assert.deepEqual(queue.focus.map(row=>[row.analysis.row.symbol,row.priority]),[['ACB','WATCH']]);
 assert.equal(queue.bySymbol.get('FPT')?.priority,'REVIEW');
});

test('the original ranks are stable when only one eligible ticket lacks a radar',()=>{
 const names=['ACB','FPT','HPG'];
 const subset=Object.fromEntries(names.map((symbol,i)=>[symbol,{...relative.rows[symbol],horizons:{
   ...relative.rows[symbol].horizons,5:{...relative.rows[symbol].horizons[5],excessPp:i},
 }}]));
 const exec=new Map<string,TplusExecution>(names.map(symbol=>[symbol,execution('READY')]));
 const radars=new Map([['ACB',state('HEATING')],['HPG',state('PREPARING')]]);
 for (const order of [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]) {
   const queue=buildSessionOpportunities(order.map(i=>make(names[i])),radars,subset,exec);
   assert.deepEqual(queue.ranked.map(row=>row.analysis.row.symbol),['ACB','HPG','FPT']);
 }
});

test('session entry keeps the tighter cap and omits expired or economically invalid tickets',()=>{
 const ticket = {low:20_000,high:21_000,sl:19_000,tp1:24_000,tp2:null,maxBuyPrice:20_800,state:'IN_ZONE'} as Ticket;
 assert.deepEqual(sessionEntry(ticket),{low:20_000,high:20_800});
 assert.equal(sessionEntry({...ticket,maxBuyPrice:19_999}),null);
 assert.equal(sessionEntry({...ticket,state:'INVALIDATED'}),null);
 assert.equal(sessionEntry({...ticket,state:'TARGET_PASSED'}),null);
});

test('Scanner uses the identical scan strength and the saved focus route opens Desk',()=>{
 const names = symbols.map(s=>make(s));
 const sorted = names.sort((a,b)=>sortAnalyses(a,b,'scan10','all',new Map(),undefined,relative.rows));
 const excess = sorted.map(a=>relative.rows[a.row.symbol]?.horizons[10].excessPp);
 assert.ok(excess.every((value,i)=>i===0||value==null||(excess[i-1]??-Infinity)>=value));
 assert.equal(screenFromHash('#desk-watch'),'desk');
});
