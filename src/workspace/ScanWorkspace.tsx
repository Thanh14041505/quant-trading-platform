import {SavedPlanWorkspace} from './SavedPlanWorkspace';
import {ConfluenceBoard} from './ConfluenceBoard';
import {profileLabel} from '../strategy-profile';
import {WorkspaceSlot} from './WorkspaceSlot';
import {scannerTabFromHash,savedScannerTab,writeUi} from './ui-state';
import {SignalEventsPanel} from '../signal-events/SignalEventsPanel';
import type {SmartId,SmartFrame} from '../smart-filters';
import {TurnBoard} from './TurnBoard';
import {useEffect,useState} from 'react';
import type {ReactNode} from 'react';
import type {Analysis,Feed,Settings} from '../model';
import {parseWatchlist} from '../model';
import type {LedgerRun} from '../desk/engine';
import {MarketHealthPanel} from '../desk/MarketHealthPanel';
import {RegimeSummary} from '../desk/RegimeSummary';
import {ActivityBoard} from '../desk/ActivityBoard';
import {ChangesPanel} from './ChangesPanel';
import {SessionBrief} from './SessionBrief';
const tabs=[['summary','Kết luận & phiên tới'],['plans','Kế hoạch đã lưu'],['list','Bảng Scanner'],['confluence','Chủ đạo & hợp lưu'],['signals','Kích hoạt kỹ thuật'],['health','Market Health'],['changes','Biến động mã'],['activity','Giá & volume'],['turns','Đỉnh / đáy mới']];
const initial=()=>typeof location==='undefined'?savedScannerTab():scannerTabFromHash(location.hash)??savedScannerTab();
export function ScanWorkspace({analyses,feeds,settings,scope,runs,ledgerStatus,mode,working,onOpen,onBacktest,children}:{analyses:Analysis[];feeds:Record<string,Feed>;settings:Settings;scope:string[];runs:LedgerRun[];ledgerStatus?:string;mode:string;working:boolean;onOpen:(s:string)=>void;onBacktest?:(id:SmartId,frame:SmartFrame,symbol:string)=>void;children:ReactNode}){
 const [activity,setActivity]=useState({symbol:'',id:0});
 const [tab,setTab]=useState(initial),[message,setMessage]=useState('');
 useEffect(()=>{const change=()=>{const next=scannerTabFromHash(location.hash);if(next)setTab(next);};window.addEventListener('hashchange',change);return()=>window.removeEventListener('hashchange',change);},[]);
 useEffect(()=>writeUi('scannerTab',tab),[tab]);
 const navigate=(id:string)=>{writeUi('scannerTab',id);setTab(id);location.hash='scanner-'+id;};
 const watch=(symbols:string[])=>{try{const raw=localStorage.getItem('tplus.desk.watch')??'',old=raw.trim()?parseWatchlist(raw):[],next=[...new Set([...old,...symbols])].slice(0,20),added=next.filter(s=>!old.includes(s)).length;localStorage.setItem('tplus.desk.watch',next.join(', '));window.dispatchEvent(new Event('tplus-watchlist-change'));setMessage(`Đã thêm ${added} mã; danh sách theo dõi có ${next.length}/20 mã. Mở Bàn giao dịch → Theo dõi trong phiên để cập nhật giá. Không đặt lệnh.`);}catch(e){setMessage('Không lưu được danh sách: '+String(e));}};
 return <div className="scan-workspace desk">{tab!=='summary'&&analyses.length>0&&!working&&<div className="notice" role="status"><span>Đã phân tích {analyses.length}/{scope.length} mã. {analyses.filter(a=>a.decision==='BUY_NOW').length} có thể mua · {analyses.filter(a=>a.decision==='PROBE').length} thăm dò.</span><button className="button subtle" onClick={()=>navigate('summary')}>Đọc kết luận & danh sách phiên tới</button></div>}<p className="notice">Họ chủ đạo: <b>{profileLabel(settings)}</b> · chỉ định hướng lựa chọn kế hoạch/ưu tiên; mọi họ vẫn được tính. Sức mạnh CP là thang chung.</p><nav className="workspace-tabs" aria-label="Công cụ T+ Scanner">{tabs.map(([id,name])=><button key={id} aria-current={tab===id?'page':undefined} className={tab===id?'active':''} onClick={()=>navigate(id)}>{name}</button>)}</nav>{message&&<p className="notice" role="status">{message}</p>}<WorkspaceSlot name="scanner-summary" active={tab==='summary'}><SessionBrief analyses={analyses} feeds={feeds} settings={settings} scope={scope} working={working} onOpen={onOpen} onWatch={watch} onTab={navigate}/></WorkspaceSlot><WorkspaceSlot name="scanner-plans" active={tab==='plans'}><SavedPlanWorkspace runs={runs} feeds={feeds} mode={mode} status={ledgerStatus} onOpen={onOpen}/></WorkspaceSlot><WorkspaceSlot name="scanner-list"  active={tab==='list'}>{children}</WorkspaceSlot><WorkspaceSlot name="scanner-confluence" active={tab==='confluence'}><ConfluenceBoard onActivity={symbol=>{setActivity(old=>({symbol,id:old.id+1}));navigate('activity');}} analyses={analyses} settings={settings} working={working} onOpen={onOpen} onWatch={watch} onBacktest={onBacktest}/></WorkspaceSlot><WorkspaceSlot name="scanner-signals" active={tab==='signals'}><SignalEventsPanel analyses={analyses} feeds={feeds} settings={settings} scope={scope} mode={mode} working={working} onOpen={onOpen} onWatch={watch} onBacktest={onBacktest}/></WorkspaceSlot>{tab==='turns'&&(working?<p>Đợi lượt phân tích hoàn tất để xem xác nhận đỉnh/đáy.</p>:<TurnBoard smcSwingPct={settings.smcSwingPct} analyses={analyses} onOpen={onOpen} onWatch={watch}/>)}{tab==='health'&&working&&<section className="panel workspace-panel"><p>Đang hoàn tất lượt quét. Market Health sẽ cập nhật trên toàn bộ dữ liệu đã tải.</p></section>}{tab==='health'&&!working&&<><MarketHealthPanel feeds={feeds} settings={settings} runs={runs} mode={mode}/><RegimeSummary mode={mode}/></>}<WorkspaceSlot name="scanner-changes" active={tab==='changes'}><ChangesPanel feeds={feeds} settings={settings} scope={scope} runs={runs} mode={mode} working={working} onOpen={onOpen}/></WorkspaceSlot> {tab==='activity'&&working&&<p>Đợi lượt quét hoàn tất để lọc giá và volume.</p>}<WorkspaceSlot name="scanner-activity" active={tab==='activity'}><ActivityBoard active={!working&&tab==='activity'} key={activity.id} initialSymbol={activity.symbol} feeds={feeds} analyses={analyses} settings={settings} onOpen={onOpen} onWatch={watch}/></WorkspaceSlot></div>;
}
