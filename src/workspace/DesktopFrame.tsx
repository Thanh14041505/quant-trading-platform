import { Fragment, lazy, useEffect, useState, type ReactNode } from 'react';
import {
  Activity, BarChart3, Boxes, ChevronRight, Database, FlaskConical, LayoutDashboard,
  PanelsTopLeft, PanelLeft, List, Rows3, Search, Settings2, ShieldCheck, Sparkles, Waves,
} from 'lucide-react';
import { readUi, writeUi } from './ui-state';
import { ScreenBoundary } from './WorkspaceSlot';

const Jump = lazy(() => import('./Jump'));
const trade = 'Phiên & T+', market = 'Thị trường', research = 'Nghiên cứu & tích sản';
export const destinations = [
  { id:'overview', group:trade, label:'Tổng quan', Icon:PanelsTopLeft },
  { id:'recommend', group:trade, label:'Khuyến nghị tổng hợp', Icon:Sparkles },
  { id:'scanner', group:trade, label:'T+ Scanner', Icon:LayoutDashboard },
  { id:'structure', group:trade, label:'Hộp · Kênh · Mẫu hình', Icon:Boxes },
  { id:'desk', group:'Danh mục', label:'Bàn giao dịch', Icon:ShieldCheck },
  { id:'institutional', group:market, label:'Ngoại & tự doanh', Icon:Activity },
  { id:'flow', group:market, label:'Money Flow', Icon:Waves },
  { id:'map', group:market, label:'T+ Market Map', Icon:BarChart3 },
  { id:'backtest', group:research, label:'Backtest Lab', Icon:FlaskConical },
  { id:'hold', group:research, label:'Fundamental & Hold', Icon:Database },
  { id:'settings', group:'Hệ thống', label:'Cài đặt & danh sách', Icon:Settings2 },
];

function usePreference(key:string) {
  const [value,set] = useState(() => readUi<boolean>(key,false,(v):v is boolean => typeof v === 'boolean'));
  return [value, () => { writeUi(key,!value); set(!value); }] as const;
}
export type Actions = {
  navigate: (id:string) => void;
  openStock: (symbol:string) => void;
  charts: Set<string>;
};
type Props = Actions & {
  screen:string; symbol?:string; total:number; demo:boolean; busy:boolean; modal:boolean; children:ReactNode;
};

export function DesktopFrame({screen,symbol,total,demo,busy,modal,children,...actions}:Props) {
  const [rail,toggleRail] = usePreference('rail');
  const [dense,toggleDensity] = usePreference('dense');
  const [jump,setJump] = useState<number|null>(null);
  const page = destinations.find(d => d.id === screen) ?? destinations[0];
  const count = actions.charts.size;
  useEffect(() => {
    function key(e:KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'k' || e.altKey || e.shiftKey) return;
      if (modal || (jump===null && document.querySelector('dialog[open], [aria-modal="true"]:not([hidden])'))) return;
      e.preventDefault();
      if (!e.repeat) setJump(jump===null ? 0 : null);
    }
    window.addEventListener('keydown',key);
    return () => window.removeEventListener('keydown',key);
  }, [modal,jump]);

  return <div className="app" data-screen={screen} data-rail={rail} data-dense={dense}>
    <aside className="sidebar">
      <a className="brand" href="#overview" aria-label="QuantLens · Tổng quan" onClick={() => actions.navigate('overview')}>
        <span className="brand-mark"><Activity size={23}/></span>
        <span>Quant<b>Lens</b><small>VIETNAM TRADING DESK</small></span>
      </a>
      {destinations.map(({id,group,label,Icon},i) => <Fragment key={id}>
        {destinations[i-1]?.group !== group && <div className="nav-label">{group}</div>}
        <button className={screen === id ? 'nav active' : 'nav'} aria-label={label} title={label}
          aria-current={screen === id ? 'page' : undefined} onClick={() => actions.navigate(id)}>
          <Icon size={17}/><span>{label}</span>
          {id === 'scanner' && <span className="nav-count">{total}</span>}
        </button>
      </Fragment>)}
      <div className="scan-progress">
        <div><span>{busy ? 'Đang xử lý' : 'Có biểu đồ'}</span><b>{count} / {total}</b></div>
        <progress aria-label="Mã có biểu đồ" value={count} max={total || 1}/>
      </div>
    </aside>
    <main>
      <header className="topbar">
        <div className="breadcrumb">
          <button className="icon-button" aria-label="Thu gọn thanh bên" aria-pressed={rail}
            title={rail ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'} onClick={toggleRail}><PanelLeft size={18}/></button>
          {page.group}<ChevronRight size={13}/><strong>{symbol || page.label}</strong>
        </div>
        <div className="top-actions">
          <button className="jump-open" onClick={() => setJump(0)} aria-haspopup="dialog">
            <Search size={15}/> Tìm mã, trang, mục<kbd>Ctrl K</kbd>
          </button>
          <span className="source-tag" data-demo={demo}>{demo ? 'Demo' : busy ? 'Đang xử lý' : count ? 'Có dữ liệu' : 'Chưa phân tích'}</span>
          <button className="icon-button" title="Mục lục trang" aria-label="Mục lục trang" aria-haspopup="dialog" onClick={() => setJump(3)}><List size={18}/></button>
          <button className="icon-button" title="Bảng gọn" aria-label="Bảng gọn" aria-pressed={dense} onClick={toggleDensity}><Rows3 size={18}/></button>
          <button className="icon-button" title="Mở cài đặt" aria-label="Mở cài đặt" onClick={() => actions.navigate('settings')}><Settings2 size={18}/></button>
        </div>
      </header>
      {children}
    </main>
    {jump!==null && <ScreenBoundary><Jump {...actions} initialScope={jump} destinations={destinations} close={() => setJump(null)}/></ScreenBoundary>}
  </div>;
}
