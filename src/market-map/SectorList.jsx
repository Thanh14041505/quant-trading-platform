import {sectorConclusion} from './engine.mjs';
import {useId} from 'react';
import {ArrowRight,ChevronDown} from 'lucide-react';
import {Spark} from '../Spark';
import {GROUPS} from './presets.mjs';
import {readGroupMember} from './group-read.mjs';
import {RESEARCH_FILTERS,matchesResearchFilter,readResearchMember} from './research-filters.mjs';

const num=(value,digits=2)=>Number.isFinite(value)?value.toLocaleString('vi-VN',{maximumFractionDigits:digits}):'—';

function MemberList({id,sector,map,horizon,group,visited,stocksBySymbol,pending,onApply,onOpen,onMemberButton}){
 const filter=RESEARCH_FILTERS[group],name=filter?.name??GROUPS[group];
 const members=new Set(sector.members);
 const available=map.stocks.filter(stock=>members.has(stock.symbol)&&(filter?matchesResearchFilter(stock,group):stock.preset.current.group===group));
 const missing=group==='UNKNOWN'?sector.members.filter(symbol=>!stocksBySymbol.has(symbol)).sort():[];
 const rows=[...available.map(stock=>[stock.symbol,stock]),...missing.map(symbol=>[symbol,undefined])];

 return <section className="mm-members" id={id} aria-label={`${sector.name} · ${name}`}>
  <header className="mm-members-heading">
   <h4>{name} · {rows.length} mã</h4>
   <span>Phiên {map.asOf??'chưa có'} · RS{horizon}{map.previousAsOf&&` · So với ${map.previousAsOf}`}</span>
  </header>
  {pending&&<div className="mm-update" role="status">
   <div><b>{pending.computing?'Đang tính lượt quét mới':'Có kết quả Market Map mới'}{pending.asOf&&` · ${pending.asOf}`}</b>
    <p>{pending.moved?`${pending.moved.symbol} ở lượt mới thuộc nhóm ${pending.moved.groupName}. `:pending.researchChange} Danh sách này đang giữ theo lượt bạn mở.</p></div>
   <button type="button" className="button subtle" disabled={pending.computing} onClick={onApply}>Xem kết quả mới</button>
  </div>}
  {!rows.length?<p>Nhóm này hiện không có mã trong mẫu ngành.</p>:<ul className="mm-member-list">
   {rows.map(([symbol,stock])=>{
    const evidence=filter?readResearchMember(stock,group,horizon):readGroupMember(stock,horizon,map.previousAsOf,map.missing?.[symbol]);
    return <li key={symbol} className={symbol===visited?'mm-member mm-visited':'mm-member'}>
     <div className="mm-member-symbol">
      <button type="button" className="ticker" ref={symbol===visited?onMemberButton:undefined} onClick={()=>onOpen(symbol,evidence,stock)}>{symbol}<ArrowRight size={14} aria-hidden="true"/></button>
      {Number.isFinite(stock?.price)&&<span>{num(stock.price/1000)} nghìn ₫</span>}
      {symbol===visited&&<span className="mm-visited-label">Vừa xem</span>}
      {stock?.provisional&&<span className="amber-text">Nến D tạm tính</span>}
     </div>
     <div className="mm-member-basis"><span>{filter?`Vì sao đạt ${name}`:'Vì sao ở nhóm'}</span><p>{evidence.reason}</p></div>
     <div className="mm-member-change"><span>{evidence.previousAsOf?`So với ${evidence.previousAsOf}`:'Phiên trước'}</span><p>{evidence.change}</p></div>
    </li>;
   })}
  </ul>}
 </section>;
}

export function SectorRow({data,map,view,activeGroup,visited,stocksBySymbol,pending,onSelect,onGroup,onApply,onOpen,onMemberButton,DirectionBadge,disabled,researchFilter='all',waveLabel}){
 const detailsId=useId();
 const breadth=data.presetBreadth;
 const research=RESEARCH_FILTERS[researchFilter];
 const filteredBreadth=research?data.researchBreadth[researchFilter]:null;
 const groups=research?[[researchFilter,research.name,filteredBreadth.matched]]:Object.entries(GROUPS).map(([key,label])=>[key,label,breadth.counts[key]]);
 return <li className="mm-sector-row">
  <div className="mm-sector-top">
   <div className="mm-sector-name">
    <button className="ticker" type="button" onClick={()=>onSelect(data)}>{data.name}</button>
    <span>{research?`Đủ dữ liệu ${research.name}`:'Đủ dữ liệu phân nhóm'} <b>{filteredBreadth?.eligible??data.presetN}/{data.members.length} mã</b></span>
    {!research&&data.ready&&data.n!==data.presetN&&<span>Đủ dữ liệu RS {data.n}/{data.members.length} mã</span>}
    {waveLabel&&<span className="mm-sector-wave" data-phase={waveLabel.phase} title={waveLabel.reason}>Sóng 5 phiên · {waveLabel.label}</span>}
   </div>
   {data.ready&&<div className="mm-sector-metrics">
    <div className="mm-sector-spark" aria-label="Diễn biến 20 phiên"><Spark values={data.spark}/></div>
    <div><span>RS{map.horizon} · #{data.rank}</span><b>{num(data.rs)}%</b></div>
    <div><span>ΔRS5</span><b>{num(data.momentum)} điểm %</b></div>
    <div><span>CMF20 · {data.flowN}/{data.n} mã</span><b>{num(data.flow,3)}</b></div>
    <div><span>GTGD20</span><b>{num(data.avgValue/1e9)} tỷ</b></div>
    <div><span>Trên MA20 · {data.breadth[20].n} mã</span><b>{num(data.breadth[20].value,0)}%</b></div>
    <div><span>Nền kỹ thuật</span><b>{data.accumulation}/{data.n} mã</b></div>
   </div>}
  </div>
  {data.ready? <div className="mm-sector-summary">
   <span>{breadth.comparable} mã so được · Leader vào {breadth.incoming}, rời {breadth.outgoing} · Áp lực rút vào {breadth.newExit}, rời {breadth.leftExit}{breadth.provisional>0&&` · ${breadth.provisional} mã tạm tính`}</span>
   <span>Kết luận RS{map.horizon} · {data.n}/{data.members.length} mã · {sectorConclusion(data).note}</span>
   {data.leaders.length>0&&<span>RS cao nhất {data.leaders.map(symbol=><button className="ticker" key={symbol} onClick={()=>onSelect(data,symbol)}>{symbol}</button>)}</span>}
   {view==='supply'&&data.supplyState==='TRANSITION'&&<DirectionBadge point={data}/>}
  </div>:<p className="mm-sector-summary">{data.reason}</p>}
  {filteredBreadth&&<p className="mm-research-breadth">Vào bộ lọc {filteredBreadth.incoming} · Rời bộ lọc {filteredBreadth.outgoing} · {filteredBreadth.comparable} mã so được hai phiên</p>}
  <div className="mm-group-buttons" aria-label={`Nhóm dòng tiền ngành ${data.name}`}>
   {groups.filter(([key,,count])=>count>0||activeGroup===key).map(([key,label,count])=><button type="button" key={key} className="mm-group-button" data-group={key} disabled={disabled} aria-expanded={activeGroup===key} aria-controls={activeGroup===key?detailsId:undefined} onClick={()=>onGroup(data.id,key)}>{label} · {count} mã<ChevronDown size={14} aria-hidden="true"/></button>)}
  </div>
  {activeGroup&&<MemberList id={detailsId} sector={data} map={map} horizon={map.horizon} group={activeGroup} visited={visited} stocksBySymbol={stocksBySymbol} pending={pending} onApply={onApply} onOpen={onOpen} onMemberButton={onMemberButton}/>}
 </li>;
}
