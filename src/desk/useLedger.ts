import {settingsKey} from './settings-key';
import {useEffect,useState} from 'react';
import type {Analysis,Feed,Settings} from '../model';
import {captureRun,validateLedgerBackup} from './engine';
import type {LedgerRun} from './engine';
import {appendLedger,loadLedger,mergeLedger} from './storage';
const EMPTY_FOCUS:string[]=[];
export function useLedger(analyses:Analysis[],feeds:Record<string,Feed>,settings:Settings,scope:string[],mode:'live'|'demo',working:boolean,focusSymbols:string[]=EMPTY_FOCUS){
 const [runs,setRuns]=useState<LedgerRun[]>([]),[ready,setReady]=useState(false),[status,setStatus]=useState('Đang nạp nhật ký…');
 useEffect(()=>{let alive=true;loadLedger().then(r=>{if(alive){setRuns(r);setReady(true);setStatus(`Đã nạp ${r.length} lượt quan sát.`);}}).catch(e=>{if(alive)setStatus('CHƯA LƯU NHẬT KÝ: '+String(e));});return()=>{alive=false;};},[]);
 useEffect(()=>{
  if(!ready||working||!analyses.length)return;
  // Pipeline may publish previous results for one render when input changes.
  const key=settingsKey(settings);
  if(analyses.some(a=>a.analysisSettingsKey!==key||!feeds[a.row.symbol]||a.feed.fetchedAt!==feeds[a.row.symbol].fetchedAt||a.feed.sessionDate!==feeds[a.row.symbol].sessionDate||(a.strategyProfile??'all')!==(settings.strategyLeads??'all')))return;
  let active=true;const run=captureRun(analyses,feeds,settings,scope,mode,Date.now(),focusSymbols);if(!run)return;appendLedger(run).then(added=>{if(added)setRuns(r=>r.some(x=>x.id===run.id)?r:[...r,run]);if(!active)return;setStatus(`${added?'Đã lưu':'Đã có, giữ nguyên'} lượt ${run.observedDate} · ${run.phase==='EARLY'?'quan sát sớm, có nến chưa chốt':'nến đã chốt'} · ${run.rows.length}/${scope.length} mã · ${mode==='demo'?'DEMO':'giá thật'}. Lưu tại trình duyệt này; xuất JSON để sao lưu.`);}).catch(e=>{if(active)setStatus('CHƯA LƯU NHẬT KÝ: '+String(e));});
  return()=>{active=false;};
 },[analyses,feeds,settings,scope,mode,working,ready,focusSymbols]);
 const restore=async(file:File)=>{try{if(file.size>80*1024*1024)throw Error('Bản sao quá lớn (>80MB).');const incoming=validateLedgerBackup(JSON.parse(await file.text()));const added=await mergeLedger(incoming);setRuns(await loadLedger());setStatus(`Đã phục hồi ${added} lượt mới; bản đã tồn tại giữ nguyên.`);}catch(e){setStatus('Không phục hồi nhật ký: '+String(e));}};
 return {runs,status,restore};
}
