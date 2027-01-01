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
import {Activity,ChartNoAxesCombined,ClipboardList,Layers,LayoutDashboard,ScanLine,TrendingUpDown,Radio,History} from 'lucide-react';

const groups=[
  ['Phiên giao dịch',[
    ['summary','Kết luận & phiên tới',LayoutDashboard],
    ['plans','Kế hoạch đã lưu',ClipboardList],
    ['list','Bảng Scanner',ScanLine],
  ]],
  ['Tín hiệu',[
    ['confluence','Chủ đạo & hợp lưu',Layers],
    ['signals','Kích hoạt kỹ thuật',Radio],
    ['turns','Đỉnh / đáy mới',TrendingUpDown],
  ]],
  ['Diễn biến',[
    ['health','Market Health',Activity],
    ['changes','Biến động mã',History],
    ['activity','Giá & volume',ChartNoAxesCombined],
  ]],
] as const;
const initial=()=>typeof location==='undefined'?savedScannerTab():scannerTabFromHash(location.hash)??savedScannerTab();
export function ScanWorkspace({membership={},analyses,feeds,settings,scope,runs,ledgerStatus,mode,working,onOpen,onBacktest,children}:{membership?:import('./industries').TradingMembership;analyses:Analysis[];feeds:Record<string,Feed>;settings:Settings;scope:string[];runs:LedgerRun[];ledgerStatus?:string;mode:string;working:boolean;onOpen:(s:string)=>void;onBacktest?:(id:SmartId,frame:SmartFrame,symbol:string)=>void;children:ReactNode}){
 const [activity,setActivity]=useState({symbol:'',id:0});
 const [tab,setTab]=useState(initial),[message,setMessage]=useState('');
 useEffect(()=>{const change=()=>{const next=scannerTabFromHash(location.hash);if(next)setTab(next);};window.addEventListener('hashchange',change);return()=>window.removeEventListener('hashchange',change);},[]);
 useEffect(()=>writeUi('scannerTab',tab),[tab]);
 const navigate=(id:string)=>{writeUi('scannerTab',id);setTab(id);location.hash='scanner-'+id;};
 const watch=(symbols:string[])=>{try{const raw=localStorage.getItem('tplus.desk.watch')??'',old=raw.trim()?parseWatchlist(raw):[],next=[...new Set([...old,...symbols])].slice(0,20),added=next.filter(s=>!old.includes(s)).length;localStorage.setItem('tplus.desk.watch',next.join(', '));window.dispatchEvent(new Event('tplus-watchlist-change'));setMessage(`Đã thêm ${added} mã; danh sách theo dõi có ${next.length}/20 mã. Mở Bàn giao dịch → Theo dõi trong phiên để cập nhật giá. Không đặt lệnh.`);}catch(e){setMessage('Không lưu được danh sách: '+String(e));}};
 const ready=analyses.length>0&&!working;
 return <div className="scan-workspace desk">
   <div className="scan-console">
     <div className="scan-metrics" role="status">
       {ready?<><span>Đã phân tích <b>{analyses.length}/{scope.length} mã</b></span>
         <span>Có thể mua <b className="positive">{analyses.filter(a=>a.decision==='BUY_NOW').length}</b></span>
         <span>Thăm dò <b className="amber-text">{analyses.filter(a=>a.decision==='PROBE').length}</b></span>
         {tab!=='summary'&&<button onClick={()=>navigate('summary')}>Đọc kết luận & danh sách phiên tới</button>}
       </>:<span>{working?'Đang phân tích…':'Chưa có kết quả phân tích'}</span>}
     </div>
     <nav className="workspace-tabs" aria-label="Công cụ T+ Scanner">
       {groups.map(([label,tabs])=><div key={label} role="group" aria-label={label}>
         <small>{label}</small>
         {tabs.map(([id,name,Icon])=><button key={id} aria-current={tab===id?'page':undefined}
           className={tab===id?'active':''} onClick={()=>navigate(id)}>
           <Icon size={16} aria-hidden="true"/>{name}
         </button>)}
       </div>)}
     </nav>
     <div className="scan-profile"><a href="#opportunities">Cơ hội mọi pha · xem cả tín hiệu chưa có vé ↗</a> · Họ chủ đạo · <b>{profileLabel(settings)}</b> chỉ định hướng ưu tiên kế hoạch. Mọi họ vẫn được tính trên thang sức mạnh CP chung.</div>
   </div>
   {message&&<p className="notice" role="status">{message}</p>}<WorkspaceSlot name="scanner-summary" active={tab==='summary'}><SessionBrief analyses={analyses} feeds={feeds} settings={settings} scope={scope} working={working} onOpen={onOpen} onWatch={watch} onTab={navigate}/></WorkspaceSlot><WorkspaceSlot name="scanner-plans" active={tab==='plans'}><SavedPlanWorkspace runs={runs} feeds={feeds} mode={mode} status={ledgerStatus} onOpen={onOpen}/></WorkspaceSlot><WorkspaceSlot name="scanner-list"  active={tab==='list'}>{children}</WorkspaceSlot><WorkspaceSlot name="scanner-confluence" active={tab==='confluence'}><ConfluenceBoard onActivity={symbol=>{setActivity(old=>({symbol,id:old.id+1}));navigate('activity');}} analyses={analyses} settings={settings} working={working} onOpen={onOpen} onWatch={watch} onBacktest={onBacktest}/></WorkspaceSlot><WorkspaceSlot name="scanner-signals" active={tab==='signals'}><SignalEventsPanel analyses={analyses} feeds={feeds} settings={settings} scope={scope} mode={mode} working={working} onOpen={onOpen} onWatch={watch} onBacktest={onBacktest}/></WorkspaceSlot>{tab==='turns'&&(working?<p>Đợi lượt phân tích hoàn tất để xem xác nhận đỉnh/đáy.</p>:<TurnBoard smcSwingPct={settings.smcSwingPct} analyses={analyses} onOpen={onOpen} onWatch={watch}/>)}{tab==='health'&&working&&<section className="panel workspace-panel"><p>Đang hoàn tất lượt quét. Market Health sẽ cập nhật trên toàn bộ dữ liệu đã tải.</p></section>}{tab==='health'&&!working&&<><MarketHealthPanel membership={membership} feeds={feeds} settings={settings} runs={runs} mode={mode}/><RegimeSummary mode={mode}/></>}<WorkspaceSlot name="scanner-changes" active={tab==='changes'}><ChangesPanel feeds={feeds} settings={settings} scope={scope} runs={runs} mode={mode} working={working} onOpen={onOpen}/></WorkspaceSlot> {tab==='activity'&&working&&<p>Đợi lượt quét hoàn tất để lọc giá và volume.</p>}<WorkspaceSlot name="scanner-activity" active={tab==='activity'}><ActivityBoard active={!working&&tab==='activity'} key={activity.id} initialSymbol={activity.symbol} feeds={feeds} analyses={analyses} settings={settings} onOpen={onOpen} onWatch={watch}/></WorkspaceSlot></div>;
}
