import {useMemo,useState} from 'react';
import {ChevronRight} from 'lucide-react';
import {fmt,price,type Analysis} from './model';
import {smcSwingPercent} from './quant/smc-config';
import type {Family} from './research';
import {quietCompare} from './scanner-sort';
import {SCANNER_METHODS,isLegacySupportView,scannerChartViews,scannerMethodName,type ScannerMethod} from './scanner-methods';
import {methodsForSmart} from './signal-events/methods';
import {BASE_FAMILIES,SMART_CONTEXT,SMART_PRESETS,SMART_WATCH,smartMatches,smartRead,supportsSmartFrame} from './smart-filters';
import type {SmartFrame,SmartId,SmartTiming} from './smart-filters';
import type {SmartReadResult} from './strategy-lab/rules';
import {VSA_BEAR_RISK_ID} from './strategy-lab/vsa-bear-risk';
import {profileLabel} from './strategy-profile';
import {viewTone} from './ui-semantics';
import {matchesView} from './views';

interface Props {
  rows:Analysis[];
  value:SmartId|'';
  frame:SmartFrame;
  timing:SmartTiming;
  view?:string;
  strategyLeads?:string;
  smcSwingPct?:number;
  onFrame:(frame:SmartFrame)=>void;
  onTiming:(timing:SmartTiming)=>void;
  onChange:(id:SmartId|'')=>void;
  onViewChange?:(id:string)=>void;
  onOpen:(symbol:string)=>void;
  onBacktest?:(id:SmartId,frame:SmartFrame,symbol?:string)=>void;
  onFamilyBacktest?:(symbol:string,family:Family,frame:SmartFrame)=>void;
}

type SmartPreset=typeof SMART_PRESETS[number];
type Mode='rules'|'context';
type RuleKind='all'|'watch'|'trigger';

// Hàng lọc nhanh luôn hiển thị (ngoài accordion) — chip nhãn ngắn + số mã khớp.
type QuickChip={id:SmartId;label:string};
const QUICK_GROUPS:{label:string;chips:QuickChip[]}[]=[
  {label:'Lọc nhanh · Động lượng sớm',chips:[
    {id:'BASE_RSI',label:'PK RSI'},
    {id:'BASE_MACD',label:'PK MACD'},
    {id:'BASE_MFI',label:'PK MFI'},
    {id:'BASE_CMF',label:'PK CMF'},
    {id:'DIV_WATCH',label:'PK giảm chậm'},
  ]},
  {label:'Tích lũy / Nền giá',chips:[
    {id:'QUIET_RANGE',label:'Wyckoff RVOL'},
    {id:'QUIET_FIB',label:'SMC/Fib RVOL'},
    {id:'ACCUM_FVG_OB',label:'FVG/OB tích lũy'},
    {id:'VCP_TIGHTEN',label:'VCP co thắt'},
    {id:'WYCKOFF_DRYUP',label:'Wyckoff nền'},
    {id:'BASE_SMC',label:'SMC test'},
    {id:'BASE_WYCKOFF',label:'Wyckoff SOS'},
  ]},
  {label:'Đảo chiều từ đáy',chips:[
    {id:'BOTTOM_REVERSAL',label:'Đáy · lực giảm yếu'},
    {id:'DIV_WATCH',label:'PK giảm chậm'},
    {id:'DIV_RECLAIM',label:'PK lấy lại đáy'},
  ]},
];
const allChartViews=scannerChartViews('all');
const prefers=(id:SmartId,method:ScannerMethod)=>method==='all'||method!=='PLAN'&&methodsForSmart(id).includes(method);
const choiceText=(id:SmartId)=>id===VSA_BEAR_RISK_ID?'Cảnh báo rủi ro':SMART_CONTEXT.has(id)?'Bối cảnh':SMART_WATCH.has(id)?'Chuẩn bị / kích hoạt':'Kích hoạt';
const searchable=(text:string)=>text.toLocaleLowerCase('vi-VN').normalize('NFD').replace(/\p{Diacritic}/gu,'').replaceAll('đ','d');

function RuleEvidence({preset,frame,matches,ready,total,onOpen,onBacktest,onFamilyBacktest}: {
  preset:SmartPreset;
  frame:SmartFrame;
  matches:Analysis[];
  ready:number;
  total:number;
  onOpen:Props['onOpen'];
  onBacktest:Props['onBacktest'];
  onFamilyBacktest:Props['onFamilyBacktest'];
}) {
  const {id}=preset,context=SMART_CONTEXT.has(id);
  const shown=[...matches].sort((a,b)=>id==='QUIET_RANGE'||id==='QUIET_FIB'?quietCompare(a,b,id):a.row.symbol.localeCompare(b.row.symbol)).slice(0,12);
  const family=BASE_FAMILIES[id as keyof typeof BASE_FAMILIES];
  return <section className="scanner-rule-selection" aria-label="Điều kiện đang áp dụng">
    <div className="scanner-rule-selection-head">
      <div><h3>{preset.name}</h3><span className="scanner-rule-muted">{choiceText(id)} · {frame} · {ready}/{total} mã đủ dữ liệu · {matches.length} mã khớp trước lọc bổ sung</span></div>
      {!context&&onBacktest&&<button type="button" className="button subtle" onClick={()=>onBacktest(id,frame)}>Kiểm định đúng rule trong Strategy Lab</button>}
    </div>
    <p>{preset.note}</p>
    {shown.length>0&&<details className="scanner-rule-evidence">
      <summary>Lý do từng mã · {shown.length}/{matches.length} mã</summary>
      <div className="scanner-rule-evidence-list">{shown.map(a=>{
        const symbol=a.row.symbol,r=smartRead(a,id,frame),q=(r as Partial<SmartReadResult>).quiet,t=(r as Partial<SmartReadResult>).timing;
        return <article key={symbol} className="scanner-rule-code">
          <button type="button" className="ticker" onClick={()=>onOpen(symbol)}>{symbol}</button>
          <div>
            <b>{r.stage==='RISK'?'Cảnh báo rủi ro':context?'Bối cảnh đang khớp':r.stage==='TRIGGER'?'Đã kích hoạt':'Đang chuẩn bị'}</b>
            <p>{r.reason}</p>
            {r.anchor!=null&&<p>Mốc giá {price(r.anchor)}{r.stop!=null?` · mốc làm mất hiệu lực ${price(r.stop)}`:''} nghìn VNĐ.</p>}
            {q&&<p>{q.lowRun}{q.runCapped?'+':''} phiên RVOL≤0.8 · RVOL {fmt(q.rvol,2)}× / median {fmt(q.medianRvol,2)}× · vùng {price(q.floor)}–{price(q.zoneHigh)} · cách đáy {fmt(q.location*100,1)}% chiều cao vùng.</p>}
            {t?.signalDate&&<p>Signal {t.signalDate} · close {price(t.signalClose)} · giá snapshot {price(a.row.price)} ({fmt(t.changePct,2)}%) · chuỗi hiện tại từ {t.episodeDate}{t.episodeTruncated?' (ít nhất)':''}.</p>}
          </div>
          <div>
            <b>Điều kiện tiếp theo</b>
            <p>{r.next}</p>
            <span className="scanner-rule-muted">Ticket · {a.action}</span>
            {!context&&onBacktest&&<button type="button" className="button ghost" onClick={()=>onBacktest(id,frame,symbol)}>Test đúng rule · {symbol}</button>}
            {family&&onFamilyBacktest&&<button type="button" className="button ghost" onClick={()=>onFamilyBacktest(symbol,family,frame)}>Backtest Lab · {family}</button>}
          </div>
        </article>;
      })}</div>
    </details>}
  </section>;
}

export function SmartFilters({rows,value,view,frame,timing,strategyLeads,smcSwingPct,onFrame,onTiming,onChange,onViewChange,onOpen,onBacktest,onFamilyBacktest}:Props) {
  const [open,setOpen]=useState(false),[method,setMethod]=useState<ScannerMethod>('VSA');
  const [mode,setMode]=useState<Mode>('rules'),[query,setQuery]=useState(''),[hideZero,setHideZero]=useState(false);
  const [showLegacy,setShowLegacy]=useState(false);
  const [ruleKind,setRuleKind]=useState<RuleKind>('all');
  const chartViewsEnabled=Boolean(onViewChange);
  const selected=SMART_PRESETS.find(p=>p.id===value);
  const selectedView=allChartViews.find(p=>p.id===view);
  const activeName=selected?.name??selectedView?.label;
  const text=searchable(query.trim());
  const includes=(name:string)=>searchable(name).includes(text);
  const options=useMemo(()=>{
    if(!open)return {rules:[],views:[]};
    return {
      rules:SMART_PRESETS.filter(p=>prefers(p.id,method)&&supportsSmartFrame(p.id,frame)).map(p=>({p,matches:rows.filter(a=>smartMatches(a,p.id,frame,timing))})),
      views:chartViewsEnabled?scannerChartViews(method).map(p=>({p,count:rows.filter(a=>matchesView(a,p.id)).length})):[],
    };
  },[open,method,frame,rows,timing,chartViewsEnabled]);
  const rules=options.rules.filter(({p})=>SMART_CONTEXT.has(p.id)===(mode==='context'));
  const views=mode==='context'?options.views.filter(({p})=>showLegacy||!isLegacySupportView(p.id)||p.id===view):[];
  const visibleRules=rules.filter(({p,matches})=>
    (mode==='context'||ruleKind==='all'||SMART_WATCH.has(p.id)===(ruleKind==='watch'))
    &&includes(p.name)&&(!hideZero||matches.length||p.id===value));
  const visibleViews=views.filter(({p,count})=>includes(p.label)&&(!hideZero||count||p.id===view));
  const matches=selected&&open?(options.rules.find(o=>o.p.id===selected.id)?.matches??rows.filter(a=>smartMatches(a,selected.id,frame,timing))):[];
  const ready=useMemo(()=>selected&&open?rows.filter(a=>smartRead(a,selected.id,frame).ready).length:0,[selected,open,rows,frame]);

  function changeMethod(next:ScannerMethod) {
    setMethod(next);
    setQuery('');
    setRuleKind('all');
    if(next==='PLAN'||next==='CANDLE')setMode('context');
    else if(method==='PLAN'||method==='CANDLE')setMode('rules');
    if(selected&&!prefers(selected.id,next))onChange('');
    if(selectedView&&!scannerChartViews(next).some(p=>p.id===selectedView.id))onViewChange?.('all');
  }

  function changeFrame(next:SmartFrame) {
    onFrame(next);
    if(selected&&!supportsSmartFrame(selected.id,next))onChange('');
  }

  function changeMode(next:Mode) {
    setMode(next);
    setQuery('');
  }

  const quickGroups=useMemo(()=>QUICK_GROUPS.map(g=>({
    label:g.label,
    chips:g.chips.map(c=>({...c,count:rows.filter(a=>smartMatches(a,c.id,frame,timing)).length})),
  })),[rows,frame,timing]);

  return <>
    <div className="smart-quick-row" role="group" aria-label="Lọc nhanh động lượng và nền giá">
      {quickGroups.map(g=><div className="smart-quick-group" key={g.label}>
        <span className="smart-quick-label">{g.label}</span>
        {g.chips.map(c=><button type="button" key={c.id} className={`smart-quick-chip${value===c.id?' active':''}`}
          aria-pressed={value===c.id} onClick={()=>onChange(value===c.id?'':c.id)}>{c.label} <b>{c.count}</b></button>)}
        {onViewChange&&g===quickGroups[0]&&<button type="button" className={`smart-quick-chip${view==='divEarlyD'?' active':''}`}
          aria-pressed={view==='divEarlyD'} onClick={()=>onViewChange(view==='divEarlyD'?'all':'divEarlyD')}>
          Phân kỳ sớm D <b>{rows.filter(a=>matchesView(a,'divEarlyD')).length}</b>
        </button>}
      </div>)}
    </div>
    <details className="advanced-filters scanner-rule-pane" onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary><span className="scanner-rule-summary"><ChevronRight size={15} aria-hidden="true"/>Bộ lọc tự động và nâng cao</span>{activeName&&<small className="scanner-rule-active">{activeName}</small>}</summary>
    {open&&<div className="scanner-rule-content">
      <div className="scanner-rule-controls">
        <label>Phương pháp<select value={method} aria-label="Phương pháp lọc Scanner" onChange={e=>changeMethod(e.target.value as ScannerMethod)}>
          <option value="all">{scannerMethodName('all')}</option>
          {SCANNER_METHODS.map(key=><option key={key} value={key}>{scannerMethodName(key)}</option>)}
        </select></label>
        <label>Khung xét<select value={frame} onChange={e=>changeFrame(e.target.value as SmartFrame)}>
          <option value="D">Ngày D đã chốt</option><option value="W">Tuần W đã đóng</option>
        </select></label>
        {mode==='rules'&&<label>Độ mới kích hoạt<select value={timing} onChange={e=>onTiming(e.target.value as SmartTiming)}>
          <option value="new">Mới trong phiên scan</option><option value="recent">Trong 3 phiên gần nhất</option><option value="all">Mọi điều kiện còn khớp</option>
        </select></label>}
        <label>Tìm bộ lọc<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tên hoặc chỉ báo" /></label>
      </div>
      <div className="scanner-rule-toolbar">
        <div className="scanner-rule-modes" role="group" aria-label="Loại điều kiện">
          <button type="button" aria-pressed={mode==='rules'} onClick={()=>changeMode('rules')}>Quy tắc & tín hiệu</button>
          <button type="button" aria-pressed={mode==='context'} onClick={()=>changeMode('context')}>Bối cảnh</button>
        </div>
        <div className="scanner-rule-options">
          {mode==='rules'&&rules.some(({p})=>SMART_WATCH.has(p.id))&&rules.some(({p})=>!SMART_WATCH.has(p.id))&&<select
            className="scanner-rule-kind" aria-label="Giai đoạn của quy tắc" value={ruleKind} onChange={e=>setRuleKind(e.target.value as RuleKind)}>
            <option value="all">Mọi loại quy tắc</option><option value="watch">Có giai đoạn chuẩn bị</option><option value="trigger">Chỉ kích hoạt</option>
          </select>}
          {mode==='context'&&(method==='all'||method==='ICHIMOKU')&&<label><input type="checkbox" checked={showLegacy} onChange={e=>setShowLegacy(e.target.checked)} /> Hiện test Tenkan/Kijun, DG cũ</label>}
          <label><input type="checkbox" checked={hideZero} onChange={e=>setHideZero(e.target.checked)} /> Chỉ bộ lọc có mã</label>
          {activeName&&<button type="button" className="button ghost" onClick={()=>value?onChange(''):onViewChange?.('all')}>Bỏ điều kiện đang chọn</button>}
        </div>
      </div>
      <div className="scanner-rule-grid" role="group" aria-label={mode==='rules'?'Quy tắc đúng phương pháp':'Bộ lọc bối cảnh'}>
        {visibleRules.map(({p,matches:found})=><button type="button" aria-pressed={value===p.id} key={p.id} title={p.note}
          data-tone={p.id===VSA_BEAR_RISK_ID?'risk':SMART_CONTEXT.has(p.id)?'context':SMART_WATCH.has(p.id)?'watch':'trigger'} onClick={()=>onChange(value===p.id?'':p.id)}>
          <span>{p.name}<small>{choiceText(p.id)}</small></span><b>{found.length}</b>
        </button>)}
        {visibleViews.map(({p,count})=><button type="button" aria-pressed={view===p.id} key={p.id} title={p.description} data-tone={viewTone(p.id)==='risk'?'risk':'context'}
          onClick={()=>onViewChange?.(view===p.id?'all':p.id)}><span>{p.label}<small>{viewTone(p.id)==='risk'?'Cảnh báo':'Bối cảnh'}</small></span><b>{count}</b></button>)}
      </div>
      {!visibleRules.length&&!visibleViews.length&&<p className="scanner-rule-empty">Chưa có điều kiện khớp phương pháp, khung và bộ lọc đang chọn.</p>}
      {selected&&<RuleEvidence preset={selected} frame={frame} matches={matches} ready={ready} total={rows.length} onOpen={onOpen} onBacktest={onBacktest} onFamilyBacktest={onFamilyBacktest}/>}
      {selectedView&&<section className="scanner-rule-selection" aria-label="Bối cảnh đang áp dụng"><h3>{selectedView.label}</h3><p>{selectedView.description}</p></section>}
      <details className="scanner-rule-help"><summary>Cách đọc kết quả</summary>
        <p><b>Bối cảnh</b> mô tả vị trí giá hoặc cấu trúc. <b>Chuẩn bị</b> có mốc để theo dõi. <b>Kích hoạt</b> là điều kiện kỹ thuật đã đạt. Quyền mua còn phụ thuộc vùng giá, thanh khoản và R:R ròng của ticket.</p>
        <p>Độ mới tính ở lần bắt đầu kích hoạt. Các điều kiện chuẩn bị hiển thị theo phiên đánh giá. Khung D/W dùng nến đã đóng tại lúc tải. Bộ lọc có ghi D/W/M trong tên dùng khung của chính điều kiện.</p>
        <p>Họ chủ đạo · {profileLabel({strategyLeads})}. Ngưỡng swing SMC dùng chung · {smcSwingPercent({smcSwingPct})}%. <button type="button" className="button ghost" onClick={()=>{location.hash='scanner-confluence';}}>Xem chủ đạo & hợp lưu</button></p>
      </details>
    </div>}
  </details>
  </>;
}
